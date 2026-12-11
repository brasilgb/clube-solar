import notifee from '@notifee/react-native';
import { getApps } from '@react-native-firebase/app';
import { getMessaging, setBackgroundMessageHandler } from '@react-native-firebase/messaging';

import { displayNotification, handleBackgroundEvent, parseRemoteMessage } from '@/features/notifications/notifications';

// Push com o app em segundo plano ou fechado: registrado no index.js, fora do React.
if (getApps().length > 0) {
  setBackgroundMessageHandler(getMessaging(), async (message) => {
    console.log('[push] Recebido em segundo plano:', JSON.stringify({ id: message.messageId, notification: message.notification, data: message.data }));
    // Com `notification`, o próprio sistema já mostrou; só as mensagens de `data` são mostradas aqui.
    if (message.notification) return;
    await displayNotification(parseRemoteMessage(message));
  });
}
notifee.onBackgroundEvent(handleBackgroundEvent);
