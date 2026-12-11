import { Linking, Platform } from 'react-native';
import notifee, { AndroidImportance, AndroidStyle, AndroidVisibility, EventType, type Event } from '@notifee/react-native';
import type { onMessage } from '@react-native-firebase/messaging';
import { File, Paths } from 'expo-file-system';
import { router } from 'expo-router';

export type RemoteMessage = Parameters<Parameters<typeof onMessage>[1]>[0];

/** Conteúdo da notificação, venha ela em `notification` (FCM) ou só em `data`. */
export type NotificationPayload = {
  id: string;
  title: string;
  subtitle?: string;
  body: string;
  imageUrl?: string;
  /** Tela do app ("/ofertas") ou endereço da web aberto ao tocar na notificação. */
  url?: string;
};

const CHANNEL_ID = 'default';

function text(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

export function parseRemoteMessage(message: RemoteMessage): NotificationPayload {
  const data = message.data ?? {};
  const notification = message.notification ?? {};
  return {
    id: text(message.messageId) ?? text(data.messageId) ?? `local-${Date.now()}`,
    title: text(notification.title) ?? text(data.title) ?? 'Clube Solar',
    subtitle: text(data.subtitle),
    body: text(notification.body) ?? text(data.body) ?? '',
    imageUrl: text(data.imageUrl) ?? text(data.image),
    url: text(data.url),
  };
}

/** Canal do Android (obrigatório a partir do Android 8); criar de novo não tem efeito. */
export async function setupNotificationChannel() {
  await notifee.createChannel({
    id: CHANNEL_ID,
    name: 'Avisos e ofertas',
    importance: AndroidImportance.HIGH,
    visibility: AndroidVisibility.PUBLIC,
  });
}

/**
 * Mostra a notificação na bandeja. O sistema só faz isso sozinho com o app fechado e quando a
 * mensagem traz `notification`; com o app aberto, ou com mensagens só de `data`, quem mostra é o app.
 */
export async function displayNotification(payload: NotificationPayload) {
  try {
    await setupNotificationChannel();
    const iosImage = Platform.OS === 'ios' && payload.imageUrl ? await downloadImage(payload.imageUrl, payload.id) : undefined;
    await notifee.displayNotification({
      id: payload.id,
      title: payload.title,
      subtitle: payload.subtitle,
      body: payload.body,
      data: { url: payload.url ?? '' },
      android: {
        channelId: CHANNEL_ID,
        importance: AndroidImportance.HIGH,
        pressAction: { id: 'default', launchActivity: 'default' },
        style: payload.imageUrl
          ? { type: AndroidStyle.BIGPICTURE, picture: payload.imageUrl }
          : { type: AndroidStyle.BIGTEXT, text: payload.body },
      },
      ios: {
        attachments: iosImage ? [{ url: iosImage }] : [],
        foregroundPresentationOptions: { badge: true, sound: true, banner: true, list: true },
      },
    });
  } catch (error) {
    console.log('Erro ao exibir a notificação:', error);
  }
}

/** No iOS a imagem do anexo precisa ser um arquivo local. */
async function downloadImage(url: string, id: string): Promise<string | undefined> {
  if (!/^https?:\/\//i.test(url)) return undefined;
  try {
    const extension = url.split('?')[0].split('.').pop()?.replace(/[^a-z0-9]/gi, '') || 'jpg';
    const file = new File(Paths.cache, `notificacao-${id.replace(/[^\w-]/g, '')}.${extension}`);
    const downloaded = await File.downloadFileAsync(url, file, { idempotent: true });
    return downloaded.uri;
  } catch (error) {
    console.log('Erro ao baixar a imagem da notificação:', error);
    return undefined;
  }
}

/** Abre o destino da notificação: tela do app ("/ofertas") ou link externo. */
export function openNotificationUrl(url?: string) {
  const target = url?.trim();
  if (!target) return;
  if (target.startsWith('/')) {
    // O tipo das rotas é gerado em tempo de build; o destino vem do servidor.
    router.push(target as Parameters<typeof router.push>[0]);
    return;
  }
  const normalized = /^[a-z][\w+.-]*:/i.test(target) ? target : `https://${target.replace(/^\/\//, '')}`;
  Linking.openURL(normalized.replace(/\s/g, '%20')).catch((error) => console.log('Erro ao abrir o link da notificação:', error));
}

/** Toque numa notificação mostrada pelo Notifee com o app em segundo plano (registrado no index.js). */
export async function handleBackgroundEvent({ type, detail }: Event) {
  if (type === EventType.PRESS) openNotificationUrl(text(detail.notification?.data?.url));
}
