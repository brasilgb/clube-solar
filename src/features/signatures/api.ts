import { docscannerservice } from '@/services/appservice';

import { call, failure, type Result } from '@/features/auth/api';

const text = (value: unknown) => (value == null ? '' : String(value).trim());

/** Documento pendente de assinatura do cliente. */
export type PendingSignature = {
  id: string;
  /** Data de criação, como o servidor manda (dd/mm/aaaa). */
  date: string;
  /** Loja (filial) da nota. */
  store: string;
  invoice: string;
  series: string;
  /** Página onde o cliente assina. */
  link: string;
};

/**
 * Documentos pendentes de assinatura (WS_SIGNATURES_BY_CUSTOMER).
 * O servidor ainda não tem um GRP_ para isso: o serviço antigo identifica o cliente pelo
 * código no corpo, e não pela `user-key`. Quando o GRP_ existir, só esta função muda.
 */
export async function fetchPendingSignatures(clientCode: string): Promise<Result<PendingSignature[]>> {
  let raw: unknown;
  const body = await call(async () => {
    const response = await docscannerservice.post('(WS_SIGNATURES_BY_CUSTOMER)', { code: Number(clientCode) || clientCode });
    raw = response.data;
    return response;
  });
  // Sem resposta (rede, sessão) ou recusa explícita do servidor.
  if (raw === undefined || body.success === false) return failure(body);

  const envelope = (raw && typeof raw === 'object' ? raw : {}) as { response?: { signatures?: unknown }; signatures?: unknown };
  const signatures = envelope.response?.signatures ?? envelope.signatures;
  // Sem pendências o servidor não manda a lista.
  const list = Array.isArray(signatures) ? (signatures as Record<string, unknown>[]) : [];
  return {
    ok: true,
    message: body.text,
    data: list
      // Só páginas da web: o link é aberto no navegador.
      .filter((item) => /^https?:\/\//i.test(text(item.link)))
      .map((item, index) => ({
        id: `${text(item.origin)}-${text(item.serie)}-${text(item.number)}-${index}`,
        date: text(item.date),
        store: text(item.origin),
        invoice: text(item.number),
        series: text(item.serie),
        link: text(item.link),
      })),
  };
}
