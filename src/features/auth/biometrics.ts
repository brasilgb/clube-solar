import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';

// CPF/CNPJ do último cliente que entrou com senha neste aparelho; é dele o login por biometria.
const BIOMETRIC_DOCUMENT_KEY = 'clube-solar.biometric-document';

/** O aparelho tem leitor de digital ou de rosto? Sem leitor, o login nem oferece a biometria. */
export async function hasBiometricReader(): Promise<boolean> {
  try {
    return await LocalAuthentication.hasHardwareAsync();
  } catch {
    return false;
  }
}

/** O aparelho tem leitor biométrico e alguma digital ou rosto cadastrado? */
export async function biometricsAvailable(): Promise<boolean> {
  try {
    const [hardware, enrolled] = await Promise.all([LocalAuthentication.hasHardwareAsync(), LocalAuthentication.isEnrolledAsync()]);
    return hardware && enrolled;
  } catch {
    return false;
  }
}

/** Pede a digital ou o rosto ao dono do aparelho. */
export async function confirmBiometrics(): Promise<boolean> {
  try {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: 'Entrar no Clube Solar',
      cancelLabel: 'Cancelar',
      // Só biometria: a senha de bloqueio do aparelho não substitui a senha do app.
      disableDeviceFallback: true,
    });
    return result.success;
  } catch {
    return false;
  }
}

export async function savedBiometricDocument(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(BIOMETRIC_DOCUMENT_KEY);
  } catch {
    return null;
  }
}

export async function rememberBiometricDocument(cpfcnpj: string): Promise<void> {
  await SecureStore.setItemAsync(BIOMETRIC_DOCUMENT_KEY, cpfcnpj);
}
