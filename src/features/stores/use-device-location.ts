import { useCallback, useEffect, useState } from 'react';
import * as Location from 'expo-location';

import type { Coordinates } from '@/features/stores/stores';
import { requestLocationPermission } from '@/utils/permissions';

const CURRENT_POSITION_TIMEOUT_MS = 15000;

export type LocationStatus = 'loading' | 'ready' | 'denied' | 'unavailable';

/** Pede a localização ao abrir e expõe `refresh` para tentar de novo (ex.: botão "Localizar"). */
export function useDeviceLocation() {
  const [coords, setCoords] = useState<Coordinates | null>(null);
  const [status, setStatus] = useState<LocationStatus>('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const save = (position: Location.LocationObject) => {
      if (cancelled) return;
      setCoords({ latitude: position.coords.latitude, longitude: position.coords.longitude });
      setStatus('ready');
    };

    requestLocationPermission()
      .then(async (permission) => {
        if (!permission.granted) {
          if (!cancelled) setStatus('denied');
          return;
        }
        // A última posição conhecida chega na hora; a atual pode levar alguns segundos.
        const last = await Location.getLastKnownPositionAsync();
        if (last) save(last);
        // Sem sinal de GPS a leitura pode nunca terminar: depois do prazo, vale o que já houver.
        const current = await Promise.race([
          Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), CURRENT_POSITION_TIMEOUT_MS)),
        ]);
        if (current) save(current);
        else if (!cancelled) setStatus((status) => (status === 'ready' ? status : 'unavailable'));
      })
      .catch((error) => {
        console.log('Erro ao obter a localização:', error);
        if (!cancelled) setStatus((current) => (current === 'ready' ? current : 'unavailable'));
      });

    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const refresh = useCallback(() => {
    setStatus('loading');
    setAttempt((value) => value + 1);
  }, []);

  return { coords, status, refresh };
}
