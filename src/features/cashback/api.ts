import appservice from '@/services/appservice';

import { call, failure, type Result } from '@/features/auth/api';
import { toCents } from '@/features/installments/api';

// Chamadas com login: o appservice manda a chave do cliente no header `user-key`.

const text = (value: unknown) => (value == null ? '' : String(value).trim());

export type CashbackEntry = {
  id: string;
  /** Loja (filial) da nota. */
  store: number;
  series: string;
  invoice: string;
  amountCents: number;
  /** Crédito (ganho na compra) ou débito (usado). */
  kind: 'credit' | 'debit';
};

export type CashbackSummary = {
  balanceCents: number;
  /** Percentual de cashback, ex.: 20. */
  percent: number;
  entries: CashbackEntry[];
};

/** "aaaammdd" de uma data local. */
function compactDate(date: Date): number {
  return date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
}

/** Saldo e extrato do período, somado por nota (GRP_CONSULTA_CASHBACK). */
export async function fetchCashback(from: Date, to: Date): Promise<Result<CashbackSummary>> {
  const body = await call(() =>
    appservice.post('(GRP_CONSULTA_CASHBACK)', { dataInicial: compactDate(from), dataFinal: compactDate(to) }),
  );
  if (!body.ok) return failure(body);
  const list = Array.isArray(body.data) ? (body.data as Record<string, unknown>[]) : [];
  const entries = list
    .filter((item) => text(item.numnf) && Number(text(item.numnf)) > 0)
    .map((item, index) => ({
      id: `${text(item.orige)}-${text(item.serie)}-${text(item.numnf)}-${text(item.debcre)}-${index}`,
      store: Number(text(item.orige)) || 0,
      series: text(item.serie),
      invoice: text(item.numnf),
      amountCents: toCents(item.valor),
      kind: text(item.debcre).toUpperCase() === 'D' ? ('debit' as const) : ('credit' as const),
    }));
  return {
    ok: true,
    message: body.text,
    data: { balanceCents: toCents(body.credTotal), percent: toCents(body.porcent) / 100, entries },
  };
}

export type InvoiceItem = { code: string; description: string; amountCents: number };

/** Produtos da nota que geraram o cashback (GRP_CONSULTA_NF_CASHBACK). */
export async function fetchCashbackInvoice(entry: Pick<CashbackEntry, 'store' | 'series' | 'invoice'>): Promise<Result<InvoiceItem[]>> {
  const body = await call(() =>
    appservice.post('(GRP_CONSULTA_NF_CASHBACK)', {
      orige: entry.store,
      serie: entry.series,
      numnf: Number(entry.invoice),
    }),
  );
  if (!body.ok) return failure(body);
  const list = Array.isArray(body.data) ? (body.data as Record<string, unknown>[]) : [];
  return {
    ok: true,
    message: body.text,
    data: list
      .filter((item) => text(item.desite))
      .map((item) => ({ code: text(item.item), description: text(item.desite), amountCents: toCents(item.valor) })),
  };
}

/** Pedido em loja (ainda sem nota fiscal) em que o cliente pode usar o saldo de cashback. */
export type CashbackOrder = {
  id: string;
  /** Data do pedido, "aaaammdd". */
  date: number;
  store: number;
  number: number;
  totalCents: number;
  /** O pedido já tem cashback reservado; só pode ser estornado. */
  applied: boolean;
};

/** Pedidos do mês que aceitam cashback (GRP_LISTA_PDV_CASHBACK). */
export async function fetchCashbackOrders(month: Date): Promise<Result<CashbackOrder[]>> {
  const body = await call(() =>
    appservice.post('(GRP_LISTA_PDV_CASHBACK)', { meschave: month.getMonth() + 1, anochave: month.getFullYear() }),
  );
  if (!body.ok) return failure(body);
  const raw = (body as Record<string, unknown>).dados ?? body.data;
  const list = (Array.isArray(raw) ? raw : raw ? [raw] : []) as Record<string, unknown>[];
  return {
    ok: true,
    message: body.text,
    data: list
      .filter((item) => Number(text(item.numpedido)) > 0)
      .map((item) => ({
        id: `${text(item.filial)}-${text(item.numpedido)}-${text(item.dtpedido)}`,
        date: Number(text(item.dtpedido)) || 0,
        store: Number(text(item.filial)) || 0,
        number: Number(text(item.numpedido)),
        totalCents: toCents(item.total),
        applied: item.pixgerado === true || Number(text(item.pixgerado)) === 1,
      })),
  };
}

const orderKey = (order: CashbackOrder) => ({ datped: order.date, filped: order.store, numped: order.number });

/** Reserva o valor do saldo como desconto no pedido (GRP_GRAVA_CASHBACK). Regravar o mesmo valor não muda o saldo. */
export async function requestCashback(order: CashbackOrder, amountCents: number): Promise<Result> {
  const body = await call(() => appservice.post('(GRP_GRAVA_CASHBACK)', { ...orderKey(order), vlrcash: amountCents / 100 }));
  return body.ok ? { ok: true, data: undefined, message: body.text } : failure(body);
}

/** Devolve ao saldo o cashback reservado no pedido, se ele ainda não tiver nota (GRP_ESTORNA_CASHBACK). */
export async function reverseCashback(order: CashbackOrder): Promise<Result> {
  const body = await call(() => appservice.post('(GRP_ESTORNA_CASHBACK)', orderKey(order)));
  return body.ok ? { ok: true, data: undefined, message: body.text } : failure(body);
}
