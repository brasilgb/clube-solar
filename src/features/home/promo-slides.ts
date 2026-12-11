import appservice from '@/services/appservice';

// Slides promocionais da home (mesmo conteúdo do solar-app).
// A sessão com o servidor é aberta pelo `appservice` quando a primeira chamada falha.

export type PromoSlide = {
  title: string;
  imageUrl: string;
  link: string;
};

type CarouselResponse = {
  resposta?: {
    data?: {
      carrocel?: { carTitulo?: string; carLink?: string; carLinkImagem?: string; carTipo?: string }[];
    };
  };
};

export async function fetchPromoSlides(): Promise<PromoSlide[]> {
  const { data } = await appservice.get<CarouselResponse>('(GRP_CARROCEL_PROMOCAO)');
  return (data?.resposta?.data?.carrocel ?? [])
    .filter((item) => item.carTipo === 'imagem' && item.carLinkImagem)
    .map((item) => ({
      title: item.carTitulo ?? '',
      imageUrl: item.carLinkImagem!,
      link: item.carLink ?? '',
    }));
}

/** Aceita links http(s) ou que começam com "//"; o resto é ignorado. */
export function normalizeSlideLink(link: string): string | undefined {
  const trimmed = link.trim().replace(/\s/g, '%20');
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('//')) return `https:${trimmed}`;
  return undefined;
}
