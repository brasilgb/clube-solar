import appservice from '@/services/appservice';

import { call, failure, type Result } from '@/features/auth/api';
import { dateKey, toCents } from '@/features/installments/api';
import { asList } from '@/utils/list';

// Chamadas com login: o appservice manda a chave do cliente no header `user-key`.

const text = (value: unknown) => (value == null ? '' : String(value).trim());
const list = (value: unknown) => asList(value);

/** "aaaammdd" de uma data local. */
function compactDate(date: Date): number {
  return date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
}

/** Uma compra (nota fiscal) do cliente. */
export type Purchase = {
  id: string;
  invoice: string;
  store: number;
  series: string;
  /** "dd/mm/aaaa". */
  date: string;
  totalCents: number;
};

/** Compras do período, mais recentes primeiro (GRP_HISTORICO_COMPRAS). */
export async function fetchPurchases(from: Date, to: Date): Promise<Result<Purchase[]>> {
  const body = await call(() =>
    appservice.post('(GRP_HISTORICO_COMPRAS)', { dataInicial: compactDate(from), dataFinal: compactDate(to) }),
  );
  if (!body.ok) return failure(body);
  const purchases = list(body.data)
    .filter((item) => Number(text(item.numero)) > 0)
    .map((item) => ({
      id: `${text(item.filial)}-${text(item.serie)}-${text(item.numero)}`,
      invoice: text(item.numero),
      store: Number(text(item.filial)) || 0,
      series: text(item.serie),
      date: text(item.data),
      totalCents: toCents(item.valor),
    }));
  purchases.sort((a, b) => dateKey(b.date) - dateKey(a.date));
  return { ok: true, message: body.text, data: purchases };
}

export type PurchaseItem = {
  code: string;
  description: string;
  quantity: number;
  unitCents: number;
  totalCents: number;
  imageUrl: string;
};

/** Produtos de uma compra (GRP_HISTORICO_ITENS). */
export async function fetchPurchaseItems(purchase: Pick<Purchase, 'invoice' | 'store' | 'series'>): Promise<Result<PurchaseItem[]>> {
  const body = await call(() =>
    appservice.post('(GRP_HISTORICO_ITENS)', {
      numero: Number(purchase.invoice),
      filial: purchase.store,
      serie: purchase.series,
    }),
  );
  if (!body.ok) return failure(body);
  return {
    ok: true,
    message: body.text,
    data: list(body.data)
      .filter((item) => text(item.descricao))
      .map((item) => ({
        code: text(item.codigo),
        description: text(item.descricao),
        quantity: Number(text(item.quantidade).replace(',', '.')) || 0,
        unitCents: toCents(item.unitario),
        totalCents: toCents(item.total),
        imageUrl: /^https?:\/\//i.test(text(item.linkImagem)) ? text(item.linkImagem) : '',
      })),
  };
}

/** Protocolo de assistência técnica (garantia, conserto). */
export type Protocol = {
  id: string;
  store: number;
  number: string;
  /** "dd/mm/aaaa". */
  openedAt: string;
  product: string;
};

/** Protocolos de assistência do cliente, mais recentes primeiro (GRP_PROTOCOLO_ASSISTENCIA). */
export async function fetchProtocols(): Promise<Result<Protocol[]>> {
  const body = await call(() => appservice.get('(GRP_PROTOCOLO_ASSISTENCIA)'));
  if (!body.ok) return failure(body);
  const protocols = list(body.data)
    .filter((item) => Number(text(item.nProtocolo)) > 0)
    .map((item) => ({
      id: `${text(item.filial)}-${text(item.nProtocolo)}`,
      store: Number(text(item.filial)) || 0,
      number: text(item.nProtocolo),
      openedAt: text(item.dtEmissao),
      product: text(item.produto),
    }));
  protocols.sort((a, b) => dateKey(b.openedAt) - dateKey(a.openedAt));
  return { ok: true, message: body.text, data: protocols };
}

export type ProtocolDetail = {
  openedAt: string;
  product: string;
  defect: string;
  status: string;
  /** Vazio enquanto o protocolo está aberto. */
  closedAt: string;
  events: string[];
};

/** Situação e andamento de um protocolo (GRP_PROTOCOLO_DETALHE). */
export async function fetchProtocolDetail(protocol: Pick<Protocol, 'store' | 'number'>): Promise<Result<ProtocolDetail>> {
  const body = await call(() =>
    appservice.post('(GRP_PROTOCOLO_DETALHE)', { filial: protocol.store, nProtocolo: Number(protocol.number) }),
  );
  if (!body.ok) return failure(body);
  const data = (body.data ?? {}) as Record<string, unknown>;
  const closedAt = text(data.fechada);
  return {
    ok: true,
    message: body.text,
    data: {
      openedAt: text(data.Abertura),
      product: text(data.produto),
      defect: text(data.defeito),
      status: text(data.status),
      // Data zerada ("00/00/0000") quando ainda não fechou.
      closedAt: /^0{2}\/0{2}\/0{4}$/.test(closedAt) ? '' : closedAt,
      events: list(data.eventos)
        .map((item) => text(item.xEventos))
        .filter(Boolean),
    },
  };
}
