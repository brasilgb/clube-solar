/**
 * Token de push (FCM) desta execução do app. É preenchido pelo `usePushNotifications` e enviado ao
 * servidor junto com o aparelho (GRP_GRAVA_DEVICE), inclusive no vínculo feito após o login.
 */
let pushToken = '';

export function setPushToken(token: string) {
  pushToken = token;
}

export function getPushToken(): string {
  return pushToken;
}
