import { useEffect, useState } from 'react';

import { fetchNearbyStores, type Store } from '@/features/stores/stores';
import { type LocationStatus, useDeviceLocation } from '@/features/stores/use-device-location';

export type NearestStore = {
  /** Loja mais próxima do aparelho; null enquanto não há resposta ou se não foi possível descobrir. */
  store: Store | null;
  /** `loading` até a loja chegar; `denied`/`unavailable` quando não há localização ou a busca falha. */
  status: LocationStatus;
  /** Pede a localização de novo. */
  refresh: () => void;
};

/** Loja mais próxima, sempre a partir da localização do aparelho. */
export function useNearestStore(): NearestStore {
  const location = useDeviceLocation();
  const [found, setFound] = useState<{ key: string; store: Store | null } | null>(null);

  // Arredonda a posição (~100 m) para não refazer a busca a cada pequena variação do GPS.
  const key = location.coords ? `${location.coords.latitude.toFixed(3)},${location.coords.longitude.toFixed(3)}` : null;

  useEffect(() => {
    if (!key || !location.coords) return;
    let cancelled = false;
    fetchNearbyStores(location.coords)
      .then(({ stores }) => !cancelled && setFound({ key, store: stores[0] ?? null }))
      .catch((error) => {
        console.log('Erro ao buscar a loja mais próxima:', error);
        if (!cancelled) setFound({ key, store: null });
      });
    return () => {
      cancelled = true;
    };
    // `key` resume a posição; evita refazer a busca a cada nova referência do objeto.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  if (location.status !== 'ready') return { store: null, status: location.status, refresh: location.refresh };
  if (!found || found.key !== key) return { store: found?.store ?? null, status: 'loading', refresh: location.refresh };
  return { store: found.store, status: found.store ? 'ready' : 'unavailable', refresh: location.refresh };
}
