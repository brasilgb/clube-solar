import { Platform } from 'react-native';

import { APP_VERSION } from '@/constants/app';
import appservice from '@/services/appservice';

import { call } from '@/features/auth/api';

/**
 * Partes numéricas da versão. O servidor manda a versão compacta ("163" = 1.6.3);
 * o app usa a pontuada ("1.6.3").
 */
export function versionParts(version: string): number[] {
  const value = version.trim();
  if (value.includes('.')) return value.split('.').map((part) => Number(part.replace(/\D/g, '')) || 0);
  const digits = value.replace(/\D/g, '');
  if (!digits) return [0];
  // Até 3 dígitos, um por parte; acima disso, o que sobra é a terceira parte ("1612" = 1.6.12).
  if (digits.length <= 3) return digits.split('').map(Number);
  return [Number(digits[0]), Number(digits[1]), Number(digits.slice(2))];
}

export function isNewer(remote: string, current: string): boolean {
  const a = versionParts(remote);
  const b = versionParts(current);
  for (let index = 0; index < Math.max(a.length, b.length); index += 1) {
    const difference = (a[index] ?? 0) - (b[index] ?? 0);
    if (difference !== 0) return difference > 0;
  }
  return false;
}

export type AvailableUpdate = { current: string; latest: string };

/**
 * Versão publicada para esta plataforma (GRP_VERSAO_APP), se for mais nova que a instalada.
 * Qualquer falha conta como "sem atualização": a verificação nunca impede o uso do app.
 */
export async function checkForUpdate(): Promise<AvailableUpdate | null> {
  if (!APP_VERSION) return null;
  const body = await call(() => appservice.get('(GRP_VERSAO_APP)'));
  if (!body.ok) return null;
  const versions = (body.data ?? {}) as Record<string, unknown>;
  const remote = String(versions[Platform.OS === 'ios' ? 'ios' : 'android'] ?? '').trim();
  if (!remote || !isNewer(remote, APP_VERSION)) return null;
  return { current: APP_VERSION, latest: versionParts(remote).join('.') };
}
