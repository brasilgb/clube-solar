import { useEffect } from 'react';

import { pushNativeAvailable } from '@/features/notifications/native';

/**
 * Liga o push enquanto o app está aberto; sem os módulos nativos no build, não faz nada.
 * `ready`: só depois de restaurar o login. O servidor guarda uma sessão por vez, e a renovação da
 * chave (sessão loginUsuarios) feita na abertura derrubava a do serviceapp no meio do registro do
 * token (GRP_GRAVA_DEVICE respondia 404).
 */
export function usePushNotifications(ready: boolean) {
  useEffect(() => {
    if (!pushNativeAvailable || !ready) return;
    // Carregado só aqui: importar o Notifee sem o módulo nativo derruba o app.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { startPushNotifications } = require('@/features/notifications/push-setup') as typeof import('@/features/notifications/push-setup');
    return startPushNotifications();
  }, [ready]);
}
