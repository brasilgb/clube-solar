import appservice from '@/services/appservice';

import { call, failure, type Result } from '@/features/auth/api';
import { asList } from '@/utils/list';

export type Offer = {
  /** Código do produto. */
  id: string;
  name: string;
  /** Preço normal, em centavos. */
  priceCents: number;
  /** Preço da oferta, em centavos. */
  offerPriceCents: number;
  imageUrl: string;
};

type RawOffer = {
  item?: number | string;
  descricao?: string;
  preco?: number | string;
  precoPromocao?: number | string;
  linkImagem?: string;
};

/** Valor em reais (29.9 ou "29,90") em centavos; 0 quando não há valor. */
function cents(value: unknown): number {
  const number = Number(typeof value === 'string' ? value.trim().replace(',', '.') : value);
  return Number.isFinite(number) ? Math.round(number * 100) : 0;
}

/**
 * Ofertas vigentes hoje do departamento 1 (GRP_LISTA_PROMOCOES). Sem datas no corpo, o servidor
 * devolve as promoções válidas na data de hoje; sem filial, as que valem para todas as lojas.
 */
export async function fetchOffers(): Promise<Result<Offer[]>> {
  const body = await call(() => appservice.post('(GRP_LISTA_PROMOCOES)', { depto: 1 }));
  if (!body.ok) return failure(body);
  const offers = asList<RawOffer>(body.data)
    .map((raw) => ({
      id: String(raw.item ?? '').trim(),
      name: String(raw.descricao ?? '').trim(),
      priceCents: cents(raw.preco),
      offerPriceCents: cents(raw.precoPromocao),
      imageUrl: String(raw.linkImagem ?? '').trim(),
    }))
    // Produto sem valor de promoção não aparece na grade.
    .filter((offer) => offer.id && offer.name && offer.offerPriceCents > 0);
  return { ok: true, message: body.text, data: offers };
}
