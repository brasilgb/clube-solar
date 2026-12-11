import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';

let tail: Promise<unknown> = Promise.resolve();

/**
 * Os pedidos de permissão do app passam um de cada vez por aqui.
 *
 * No Android, a Activity atende só um pedido por vez, e o React Native guarda só um callback.
 * Na abertura, a localização (Expo) e as notificações (Notifee) pediam juntas: o callback do Expo
 * se perdia e a fila de permissões dele travava. Daí em diante, todo pedido do Expo (a câmera da
 * selfie, por exemplo) ficava esperando para sempre, com o loading na tela.
 */
export function queuePermissionRequest<T>(request: () => Promise<T>): Promise<T> {
  const run = tail.then(request, request);
  tail = run.catch(() => undefined);
  return run;
}

/** Câmera: só abre o pedido do sistema quando ainda não está concedida. */
export async function requestCameraPermission(): Promise<ImagePicker.PermissionResponse> {
  const current = await ImagePicker.getCameraPermissionsAsync();
  if (current.granted) return current;
  return queuePermissionRequest(() => ImagePicker.requestCameraPermissionsAsync());
}

/** Localização em primeiro plano: só abre o pedido do sistema quando ainda não está concedida. */
export async function requestLocationPermission(): Promise<Location.LocationPermissionResponse> {
  const current = await Location.getForegroundPermissionsAsync();
  if (current.granted) return current;
  return queuePermissionRequest(() => Location.requestForegroundPermissionsAsync());
}
