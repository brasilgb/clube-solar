import { call, failure, type Result } from '@/features/auth/api';
import { formatMoney } from '@/utils/masks';
import appservice from '@/services/appservice';

// Todas as chamadas daqui exigem login: o appservice manda a chave do cliente no header `user-key`.

/** Cadastro do cliente devolvido pelo GRP_CARREGA_CLIENTE (dados pessoais + crediário). */
export type ClientData = {
  nomeCliente: string;
  enderecoCliente: string;
  cepCliente: string;
  cidadeCliente: string;
  ufCliente: string;
  celularCliente: string;
  emailCliente: string;
  nascimentoCliente: string;
  nomeMae: string;
  sexo: string;
  escolaridade: string;
  localTrabalho: string;
  estadoCivil: string;
  nomeConjuge: string;
  cpfConjuge: string;
  profissao: string;
  /** "1.234,56". */
  renda: string;
};

const text = (value: unknown) => (value == null ? '' : String(value).trim());

/** Completa com zeros à esquerda um valor de 8 dígitos que veio como número ("1031990" → "01031990"). */
const padDigits = (value: string) => (/^\d{1,7}$/.test(value) ? value.padStart(8, '0') : value);

export async function fetchClient(): Promise<Result<ClientData>> {
  const body = await call(() => appservice.get('(GRP_CARREGA_CLIENTE)'));
  if (!body.ok) return failure(body);
  if (!body.data || typeof body.data !== 'object') {
    return { ok: false, message: 'O servidor não retornou os seus dados.' };
  }
  const data = body.data as Record<string, unknown>;
  return {
    ok: true,
    message: body.text,
    data: {
      nomeCliente: text(data.nomeCliente),
      enderecoCliente: text(data.enderecoCliente),
      // CEP e nascimento são numéricos no servidor: o zero à esquerda pode vir cortado.
      cepCliente: padDigits(text(data.cepCliente)),
      cidadeCliente: text(data.cidadeCliente),
      ufCliente: text(data.ufCliente),
      celularCliente: text(data.celularCliente),
      emailCliente: text(data.emailCliente),
      nascimentoCliente: padDigits(text(data.nascimentoCliente)),
      nomeMae: text(data.nomeMae),
      sexo: text(data.sexo),
      escolaridade: text(data.escolaridade),
      localTrabalho: text(data.localTrabalho),
      estadoCivil: text(data.estadoCivil),
      nomeConjuge: text(data.nomeConjuge),
      cpfConjuge: text(data.cpfConjuge),
      profissao: text(data.profissao),
      // "1234.5" (número, ou texto de número) está em reais; qualquer outro texto já vem com os centavos.
      renda: formatMoney(/^\d+(\.\d+)?$/.test(text(data.renda)) ? Number(data.renda) : text(data.renda)),
    },
  };
}

/** Corpo do GRP_ALTERA_CLIENTE, nos formatos da collection "App Lojas Solar". */
export type PersonalDataInput = {
  nomeCliente: string;
  enderecoCliente: string;
  /** Só dígitos. */
  cepCliente: number;
  cidadeCliente: string;
  ufCliente: string;
  /** "(51) 99999-9999". */
  celularCliente: string;
  emailCliente: string;
  /** DDMMAAAA. */
  nascimentoCliente: number;
};

/** Altera os dados pessoais. */
export async function updateClient(input: PersonalDataInput): Promise<Result> {
  const body = await call(() => appservice.post('(GRP_ALTERA_CLIENTE)', input));
  if (!body.ok) return failure(body);
  return { ok: true, message: body.text, data: undefined };
}
