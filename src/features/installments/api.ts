import appservice from '@/services/appservice';

import { call, failure, type Result } from '@/features/auth/api';
import { asList } from '@/utils/list';

// Chamadas com login: o appservice manda a chave do cliente no header `user-key`.

const text = (value: unknown) => (value == null ? '' : String(value).trim());

/** "1.234,56", "1234.56" ou 1234.56 -> 123456 centavos. */
export function toCents(value: unknown): number {
  let raw = text(value);
  if (raw.includes(',')) raw = raw.replace(/\./g, '').replace(',', '.');
  const number = Number.parseFloat(raw);
  return Number.isFinite(number) ? Math.round(number * 100) : 0;
}

/** "dd/mm/aaaa" -> número comparável (aaaammdd); data inválida vira 0. */
export function dateKey(value: string): number {
  const [day, month, year] = value.split('/');
  const key = Number(`${year}${month}${day}`);
  return Number.isFinite(key) ? key : 0;
}

export type OpenInstallment = {
  /** Chave única na lista: carnê + parcela. */
  id: string;
  carne: string;
  filial: number;
  /** Número da parcela (o que vai para a ordem de pagamento). */
  number: number;
  /** "3/10". */
  label: string;
  /** "dd/mm/aaaa". */
  dueDate: string;
  daysLate: number;
  amountCents: number;
  feesCents: number;
  totalCents: number;
  /** Já tem pagamento em andamento: não pode ser escolhida de novo. */
  processing: boolean;
};

type RawOpen = Record<string, unknown>;

/** Parcelas em aberto do cliente, com juros e multa calculados pelo servidor (GRP_CREDIARIO_ABERTO). */
export async function fetchOpenInstallments(): Promise<Result<OpenInstallment[]>> {
  const body = await call(() => appservice.get('(GRP_CREDIARIO_ABERTO)'));
  if (!body.ok) return failure(body);
  const list = asList<RawOpen>((body.data as { aberto?: unknown } | undefined)?.aberto).filter((item) => text(item.numeroCarne));
  const installments = list.map((item) => {
    const label = text(item.parcela);
    const carne = text(item.numeroCarne);
    return {
      id: `${carne}-${label}`,
      carne,
      filial: Number(text(item.filial)) || 0,
      number: Number(label.split('/')[0]) || 0,
      label,
      dueDate: text(item.vencimento),
      daysLate: Number(text(item.atraso)) || 0,
      amountCents: toCents(item.vlprest),
      feesCents: toCents(item.acrescimo),
      totalCents: toCents(item.total),
      processing: text(item.status).toUpperCase() === 'P',
    };
  });
  installments.sort((a, b) => dateKey(a.dueDate) - dateKey(b.dueDate));
  return { ok: true, message: body.text, data: installments };
}

/** `tipoPagamento` do GRP_ORDEM_PAGAMENTO (1 boleto e 3 débito não são usados pelo app). */
export const PAYMENT_TYPE = { creditCard: 2, pix: 4 } as const;
export type PaymentMethod = keyof typeof PAYMENT_TYPE;

/** Parcelas escolhidas no carnê, levadas para a tela de pagamento. */
export type SelectedInstallment = Pick<OpenInstallment, 'carne' | 'filial' | 'number' | 'label' | 'dueDate' | 'totalCents'>;

export function encodeSelection(items: OpenInstallment[]): string {
  const selection: SelectedInstallment[] = items.map(({ carne, filial, number, label, dueDate, totalCents }) => ({
    carne,
    filial,
    number,
    label,
    dueDate,
    totalCents,
  }));
  return JSON.stringify(selection);
}

/** Só aceita parcelas completas: o parâmetro da rota pode vir de fora do app (link) ou incompleto. */
function isSelected(item: unknown): item is SelectedInstallment {
  if (!item || typeof item !== 'object') return false;
  const { carne, filial, number, label, dueDate, totalCents } = item as Record<string, unknown>;
  return (
    typeof carne === 'string' &&
    carne.length > 0 &&
    typeof label === 'string' &&
    label.length > 0 &&
    typeof dueDate === 'string' &&
    Number.isInteger(filial) &&
    Number.isInteger(number) &&
    Number.isInteger(totalCents) &&
    (totalCents as number) > 0
  );
}

export function decodeSelection(value: string | undefined): SelectedInstallment[] {
  if (!value) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) && parsed.every(isSelected) ? parsed : [];
  } catch {
    return [];
  }
}

export type PaidInstallment = {
  id: string;
  carne: string;
  number: string;
  dueDate: string;
  paidAt: string;
  paidCents: number;
};

/** "aaaammdd" de uma data local. */
function compactDate(date: Date): number {
  return date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
}

/** Parcelas pagas entre as duas datas (GRP_CREDIARIO_HISTORICO). */
export async function fetchPaidInstallments(from: Date, to: Date): Promise<Result<PaidInstallment[]>> {
  const body = await call(() =>
    appservice.post('(GRP_CREDIARIO_HISTORICO)', { dataInicial: compactDate(from), dataFinal: compactDate(to) }),
  );
  if (!body.ok) return failure(body);
  const list = asList<RawOpen>((body.data as { historico?: unknown } | undefined)?.historico).filter((item) => text(item.numeroCarne));
  const paid = list.map((item, index) => ({
    id: `${text(item.numeroCarne)}-${text(item.parcela)}-${index}`,
    carne: text(item.numeroCarne),
    number: text(item.parcela),
    dueDate: text(item.vencimento),
    paidAt: text(item.pagamento),
    paidCents: toCents(item.vPago),
  }));
  // Mais recentes primeiro.
  paid.sort((a, b) => dateKey(b.paidAt) - dateKey(a.paidAt));
  return { ok: true, message: body.text, data: paid };
}
