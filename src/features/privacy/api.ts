import appservice from '@/services/appservice';

import { call, failure, type Result } from '@/features/auth/api';

// Chamadas com login: o appservice manda a chave do cliente no header `user-key`.

/** Termo de autorização (LGPD) e a resposta atual do cliente. */
export type ConsentTerm = {
  /** Posição do termo (1 a 5): corresponde a `resposta<N>` na gravação. */
  position: number;
  text: string;
  granted: boolean;
};

/** Até 5 termos, cada um na posição da sua sequência (GRP_AUTORIZA_CLIENTE). */
export async function fetchConsentTerms(): Promise<Result<ConsentTerm[]>> {
  const body = await call(() => appservice.post('(GRP_AUTORIZA_CLIENTE)', {}));
  if (!body.ok) return failure(body);
  const data = (body.data ?? {}) as { pergunta?: unknown };
  const list = Array.isArray(data.pergunta) ? (data.pergunta as Record<string, unknown>[]) : [];
  return {
    ok: true,
    message: body.text,
    data: list
      .slice(0, 5)
      .map((item, index) => ({
        position: index + 1,
        text: String(item.texto ?? '').trim(),
        granted: String(item.resposta ?? '').trim().toUpperCase() !== 'N',
      }))
      // Posição vazia no cadastro: não há termo para mostrar, mas a numeração das outras se mantém.
      .filter((term) => term.text),
  };
}

/** Grava as respostas em todos os aparelhos do cliente (GRP_RESPOSTA_AUTORIZA). */
export async function saveConsentAnswers(terms: Pick<ConsentTerm, 'position' | 'granted'>[]): Promise<Result> {
  const answers = Object.fromEntries(terms.map((term) => [`resposta${term.position}`, term.granted ? 'S' : 'N']));
  const body = await call(() => appservice.post('(GRP_RESPOSTA_AUTORIZA)', answers));
  if (!body.ok) return failure(body);
  return { ok: true, data: undefined, message: body.text };
}
