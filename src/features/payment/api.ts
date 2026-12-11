import { isAxiosError } from 'axios';

import appservice from '@/services/appservice';
import servicecart from '@/services/servicecart';
import { onlyDigits } from '@/utils/masks';

import { call, failure, type Result } from '@/features/auth/api';
import { PAYMENT_TYPE, type SelectedInstallment, toCents } from '@/features/installments/api';
import { cardBrand, cieloExpiry } from '@/features/payment/card';

// Os dados do cartão nunca vão para log: os erros registram só a URL e a mensagem.

export type CardData = { number: string; holder: string; expiry: string; cvv: string };

export type PaymentOrder = {
  number: string;
  /** Valor calculado pelo servidor (parcelas com juros e multa do dia). */
  amountCents: number;
  customer: {
    cpfcnpj: string;
    name: string;
    street: string;
    houseNumber: string;
    district: string;
    zip: string;
    city: string;
    uf: string;
    email: string;
  };
};

const text = (value: unknown) => (value == null ? '' : String(value).trim());

/**
 * Cria a ordem de pagamento das parcelas (GRP_ORDEM_PAGAMENTO). Com cartão, o servidor confere
 * número, validade e CVV antes de criar a ordem.
 */
export function createCardOrder(items: SelectedInstallment[], card: CardData): Promise<Result<PaymentOrder>> {
  return createOrder(items, {
    tipoPagamento: PAYMENT_TYPE.creditCard,
    validaDados: 'S',
    dadosCartao: {
      numeroCartao: onlyDigits(card.number),
      nomeCartao: card.holder.trim().toUpperCase(),
      validadeCartao: card.expiry,
      cvvCartao: card.cvv,
    },
  });
}

export function createPixOrder(items: SelectedInstallment[]): Promise<Result<PaymentOrder>> {
  return createOrder(items, { tipoPagamento: PAYMENT_TYPE.pix, validaDados: 'N' });
}

async function createOrder(items: SelectedInstallment[], payment: Record<string, unknown>): Promise<Result<PaymentOrder>> {
  const body = await call(() =>
    appservice.post('(GRP_ORDEM_PAGAMENTO)', {
      parcela: items.map((item) => ({ numeroCarne: item.carne, filial: item.filial, parcela: item.number })),
      ...payment,
    }),
  );
  if (!body.ok) return failure(body);
  const data = (body.data ?? {}) as Record<string, unknown>;
  const number = text(data.numeroOrdem);
  const amountCents = toCents(data.valorOrdem);
  if (!number || amountCents <= 0) return { ok: false, message: 'Não foi possível criar a ordem de pagamento. Tente novamente.' };
  return {
    ok: true,
    message: body.text,
    data: {
      number,
      amountCents,
      customer: {
        cpfcnpj: onlyDigits(text(data.cpfcnpj)),
        name: text(data.nomeCliente),
        street: text(data.enderecoCliente),
        houseNumber: text(data.numeroCliente),
        district: text(data.bairroCliente),
        zip: onlyDigits(text(data.cepCliente)),
        city: text(data.cidadeCliente),
        uf: text(data.ufCliente),
        email: text(data.emailCliente),
      },
    },
  };
}

/** Códigos de retorno da Cielo que indicam cobrança autorizada. */
const APPROVED_CODES = ['00', '0', '6'];

export type ChargeResult =
  | { kind: 'approved'; paymentId: string; authorizationCode: string; receivedAt: string }
  | { kind: 'declined'; paymentId: string; message: string }
  /** Nada foi enviado à operadora: pode tentar de novo. */
  | { kind: 'notSent'; message: string }
  /** A cobrança pode ter acontecido: não tentar de novo sem conferir. */
  | { kind: 'unknown' };

/**
 * Cobra no cartão o valor da ordem (PAG_CARTAO_CREDITO, Cielo). Sem nova tentativa automática:
 * uma falha de conexão no meio pode ter cobrado o cartão.
 */
export async function chargeCard(order: PaymentOrder, card: CardData): Promise<ChargeResult> {
  const { customer } = order;
  let data: Record<string, unknown>;
  try {
    const response = await servicecart.post('(PAG_CARTAO_CREDITO)', {
      MerchantOrderId: order.number,
      Customer: {
        Name: customer.name,
        Identity: customer.cpfcnpj,
        IdentityType: customer.cpfcnpj.length > 11 ? 'CNPJ' : 'CPF',
        Email: customer.email,
        Address: {
          Street: customer.street,
          Number: customer.houseNumber,
          ZipCode: customer.zip,
          City: customer.city,
          State: customer.uf,
          Country: 'BRA',
        },
      },
      Payment: {
        Type: 'CreditCard',
        Amount: order.amountCents,
        Currency: 'BRL',
        Country: 'BRA',
        Provider: 'Cielo',
        ServiceTaxAmount: 0,
        Installments: 1,
        Interest: 'ByMerchant',
        Capture: true,
        Authenticate: false,
        Recurrent: false,
        SoftDescriptor: 'LOJASSOLAR',
        CreditCard: {
          CardNumber: onlyDigits(card.number),
          Holder: card.holder.trim().toUpperCase(),
          ExpirationDate: cieloExpiry(card.expiry),
          SecurityCode: card.cvv,
          Brand: cardBrand(card.number) ?? 'Visa',
        },
      },
    });
    data = ((response.data as { response?: Record<string, unknown> })?.response ?? {}) as Record<string, unknown>;
  } catch (error) {
    if (isAxiosError(error)) console.log('Erro na cobrança do cartão:', error.config?.url, error.message);
    if ((error as { isSessionPreflightError?: boolean })?.isSessionPreflightError) {
      return { kind: 'notSent', message: 'Não foi possível conectar ao serviço de pagamento. Verifique sua internet e tente novamente.' };
    }
    return { kind: 'unknown' };
  }

  const paymentId = text(data.PaymentId);
  const returnCode = text(data.ReturnCode);
  if (data.success === true && APPROVED_CODES.includes(returnCode) && paymentId) {
    return {
      kind: 'approved',
      paymentId,
      authorizationCode: text(data.AuthorizationCode),
      receivedAt: text(data.ReceivedDate),
    };
  }
  // Resposta sem nenhum sinal da operadora (corpo vazio ou em outro formato): não dá para afirmar
  // que foi negado, e marcar a ordem como negada liberaria as parcelas para uma segunda cobrança.
  if (typeof data.success !== 'boolean' && !returnCode) {
    console.log('Cobrança do cartão com resposta não reconhecida; campos:', Object.keys(data).join(','));
    return { kind: 'unknown' };
  }
  const reason = text(data.ReturnMessage) || text(data.message);
  return {
    kind: 'declined',
    paymentId,
    message: reason ? `Pagamento não autorizado: ${reason}. Confira os dados do cartão.` : 'Pagamento não autorizado pela operadora do cartão.',
  };
}

/** Status de pagamento gravado na ordem: 2 aprovado, 3 negado, 12 PIX gerado (aguardando o banco). */
const ORDER_STATUS = { approved: '2', declined: '3', pixIssued: '12' } as const;

/** Validade do código PIX, em segundos. */
export const PIX_LIFETIME_SECONDS = 3600;

export type PixCharge = { copyPaste: string; txid: string };

/**
 * Gera a cobrança PIX no valor da ordem (GRP_TRANSACAO_PIX; o valor vem da ordem, nunca do app) e
 * grava o txid na ordem, para o retorno do banco achar o pagamento.
 */
export async function issuePix(orderNumber: string): Promise<Result<PixCharge>> {
  const body = await call(() =>
    appservice.post('(GRP_TRANSACAO_PIX)', { numeroOrdem: Number(orderNumber), tempoPix: PIX_LIFETIME_SECONDS }),
  );
  if (!body.ok) return failure(body);
  const copyPaste = text(body.copiaColaPix);
  const txid = text(body.txid);
  if (!copyPaste) return { ok: false, message: 'O banco não devolveu o código PIX. Tente novamente.' };

  const recorded = await call(() =>
    appservice.post('(GRP_ATUALIZA_ORDEM)', {
      numeroOrdem: Number(orderNumber),
      statusOrdem: ORDER_STATUS.pixIssued,
      idTransacao: txid || EMPTY_TRANSACTION,
      urlBoleto: text(body.banco),
    }),
  );
  // O código já foi gerado: mesmo sem registrar o txid, o cliente pode pagar; fica no log.
  if (!recorded.ok) console.log('PIX gerado, mas a ordem não registrou o txid:', recorded.text);
  return { ok: true, message: body.text, data: { copyPaste, txid } };
}
const EMPTY_TRANSACTION = '00000000-0000-0000-0000-000000000000';

/** Grava na ordem o resultado do pagamento (GRP_ATUALIZA_ORDEM). */
export async function updateOrder(
  orderNumber: string,
  outcome: { approved: true; paymentId: string; authorizationCode: string } | { approved: false; paymentId: string },
): Promise<Result> {
  const body = await call(() =>
    appservice.post('(GRP_ATUALIZA_ORDEM)', {
      numeroOrdem: Number(orderNumber),
      statusOrdem: outcome.approved ? ORDER_STATUS.approved : ORDER_STATUS.declined,
      idTransacao: outcome.paymentId || EMPTY_TRANSACTION,
      urlBoleto: outcome.approved ? outcome.authorizationCode : '',
    }),
  );
  if (!body.ok) return failure(body);
  return { ok: true, message: body.text, data: undefined };
}
