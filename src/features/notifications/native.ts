import { NativeModules } from 'react-native';

/**
 * Os módulos nativos do push (Notifee e Firebase) estão neste build? Num build feito antes de
 * instalá-los, ou no Expo Go, importar o Notifee já derruba o app ("Notifee native module not
 * found"): o código de push só é carregado quando isto é verdadeiro.
 */
export const pushNativeAvailable = NativeModules.NotifeeApiModule != null;

if (!pushNativeAvailable) {
  console.log('Push desativado: este build não tem os módulos nativos (gere um build novo).');
}
