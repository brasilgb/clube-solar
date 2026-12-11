import { Platform } from 'react-native';
import notifee, { EventType } from '@notifee/react-native';
import { getApps } from '@react-native-firebase/app';
import {
  AuthorizationStatus,
  getAPNSToken,
  getInitialNotification,
  getMessaging,
  getToken,
  onMessage,
  onNotificationOpenedApp,
  onTokenRefresh,
  requestPermission,
} from '@react-native-firebase/messaging';

import { registerDevice } from '@/features/auth/api';
import { getDeviceId } from '@/services/device';
import { queuePermissionRequest } from '@/utils/permissions';

import { displayNotification, openNotificationUrl, parseRemoteMessage, setupNotificationChannel } from '@/features/notifications/notifications';
import { setPushToken } from '@/features/notifications/push-token';

// Com o app abrindo pela notificação, espera o router montar antes de navegar.
const COLD_START_DELAY_MS = 800;

/** Envia o aparelho com o token ao servidor (GRP_GRAVA_DEVICE); com login, vai junto o cliente. */
async function syncDevice(token: string) {
  setPushToken(token);
  const result = await registerDevice(await getDeviceId());
  if (!result.ok) console.log('[push] Servidor recusou o token:', result.message);
  else console.log('[push] Token gravado no servidor:', `${token.slice(0, 12)}…`);
}

/** No iOS o token FCM depende do token da Apple (APNs), que pode demorar alguns segundos. */
async function fetchToken(messaging: ReturnType<typeof getMessaging>): Promise<string | undefined> {
  const attempts = Platform.OS === 'ios' ? 5 : 1;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      if (Platform.OS !== 'ios' || (await getAPNSToken(messaging))) {
        const token = await getToken(messaging);
        if (token) return token;
      }
    } catch (error) {
      if (attempt === attempts) console.log('Erro ao gerar o token de push:', error);
    }
    if (attempt < attempts) await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  return undefined;
}

/**
 * Push do app (Firebase Messaging + Notifee): pede a permissão, registra o token no servidor,
 * mostra as notificações com o app aberto e abre o destino de quem toca nelas. Devolve a limpeza.
 * Só pode ser carregado com os módulos nativos no build (veja `native.ts`).
 */
export function startPushNotifications(): () => void {
  // Sem os arquivos do Firebase no build (google-services.json / GoogleService-Info.plist).
  if (getApps().length === 0) {
    console.log('Firebase não configurado: notificações desativadas.');
    return () => {};
  }
  const messaging = getMessaging();
  let cancelled = false;
  // A notificação de abertura pode vir pelas duas bibliotecas: abre uma vez só.
  let openedAtStart = '';

  function open(url: unknown, delay = 0) {
    if (typeof url !== 'string' || !url) return;
    if (delay > 0) {
      if (url === openedAtStart) return;
      openedAtStart = url;
    }
    setTimeout(() => openNotificationUrl(url), delay);
  }

  // App aberto pelo toque numa notificação: do sistema (FCM) ou mostrada pelo Notifee.
  notifee
    .getInitialNotification()
    .then((initial) => {
      if (initial) console.log('[push] App aberto pelo toque (Notifee):', JSON.stringify(initial.notification.data ?? {}));
      open(initial?.notification.data?.url, COLD_START_DELAY_MS);
    })
    .catch((error) => console.log('Erro ao ler a notificação de abertura:', error));
  getInitialNotification(messaging)
    .then((initial) => {
      if (initial) console.log('[push] App aberto pelo toque (FCM):', JSON.stringify(initial.data ?? {}));
      open(initial?.data?.url, COLD_START_DELAY_MS);
    })
    .catch((error) => console.log('Erro ao ler a notificação de abertura:', error));

  (async () => {
    try {
      // Na fila de permissões: pedida junto com a localização, travava a câmera (ver permissions.ts).
      const allowed = await queuePermissionRequest(async () => {
        const status = await requestPermission(messaging, { alert: true, badge: true, sound: true });
        if (status !== AuthorizationStatus.AUTHORIZED && status !== AuthorizationStatus.PROVISIONAL) return false;
        // No Android 13+ a permissão é do sistema (POST_NOTIFICATIONS), pedida pelo Notifee.
        await notifee.requestPermission();
        return true;
      });
      if (!allowed) {
        console.log('[push] Permissão de notificações negada.');
        return;
      }
      await setupNotificationChannel();
      const token = await fetchToken(messaging);
      if (!token) console.log('[push] Firebase não gerou o token.');
      else if (!cancelled) await syncDevice(token);
    } catch (error) {
      console.log('Erro ao iniciar as notificações:', error);
    }
  })();

  const unsubscribers = [
    onTokenRefresh(messaging, (token) => {
      syncDevice(token).catch((error) => console.log('Erro ao atualizar o token de push:', error));
    }),
    onMessage(messaging, async (message) => {
      console.log('[push] Recebido com o app aberto:', JSON.stringify({ id: message.messageId, notification: message.notification, data: message.data }));
      await displayNotification(parseRemoteMessage(message));
    }),
    onNotificationOpenedApp(messaging, (message) => {
      console.log('[push] Tocado (app em segundo plano):', JSON.stringify(message.data ?? {}));
      open(message.data?.url);
    }),
    notifee.onForegroundEvent(({ type, detail }) => {
      if (type === EventType.PRESS) open(detail.notification?.data?.url);
    }),
  ];

  return () => {
    cancelled = true;
    unsubscribers.forEach((unsubscribe) => unsubscribe());
  };
}
