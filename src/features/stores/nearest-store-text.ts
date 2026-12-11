import { formatDistance } from '@/features/stores/stores';
import type { NearestStore } from '@/features/stores/use-nearest-store';

/** Título do cartão "Loja mais próxima" conforme o estado da localização. */
export function nearestTitle({ store, status }: NearestStore): string {
  if (store) return store.city;
  if (status === 'loading') return 'Localizando…';
  return status === 'denied' ? 'Localização desativada' : 'Não identificada';
}

/** Linha de apoio do cartão: distância, ou o que falta para descobrir a loja. */
export function nearestHint({ store, status }: NearestStore): string {
  if (store) {
    const distance = formatDistance(store);
    return distance ? `${distance} de você • Venha nos visitar` : 'Venha nos visitar';
  }
  if (status === 'loading') return 'Buscando a loja mais perto de você';
  return status === 'denied' ? 'Permita o acesso à localização para encontrar sua loja' : 'Não conseguimos obter sua localização';
}
