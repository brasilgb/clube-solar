import appservice from '@/services/appservice';

import { call, failure, type Result } from '@/features/auth/api';
import { asList } from '@/utils/list';

export type FaqQuestion = { question: string; answer: string };
export type FaqCategory = { title: string; questions: FaqQuestion[] };

type RawCategory = { Categoria?: { xCategoria?: string; perguntas?: { pergunta?: string; resposta?: string }[] } };

/** Dúvidas frequentes por categoria (GRP_CARREGA_FAQ). Perguntas sem resposta ficam de fora. */
export async function fetchFaq(): Promise<Result<FaqCategory[]>> {
  const body = await call(() => appservice.get('(GRP_CARREGA_FAQ)'));
  if (!body.ok) return failure(body);
  const raw = asList<RawCategory>((body.data as { categorias?: unknown } | undefined)?.categorias);
  const categories = raw
    .map(({ Categoria }) => ({
      title: String(Categoria?.xCategoria ?? '').trim(),
      questions: asList<{ pergunta?: string; resposta?: string }>(Categoria?.perguntas)
        .map((item) => ({ question: String(item.pergunta ?? '').trim(), answer: String(item.resposta ?? '').trim() }))
        .filter((item) => item.question && item.answer),
    }))
    .filter((category) => category.title && category.questions.length > 0);
  return { ok: true, message: body.text, data: categories };
}
