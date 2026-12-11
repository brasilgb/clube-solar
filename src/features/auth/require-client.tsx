import type { ReactNode } from 'react';
import { Redirect } from 'expo-router';

import { useAuth } from '@/features/auth/auth-context';

/**
 * Libera a tela só para cliente logado; sem login (ou com a sessão expirada) leva ao login.
 * Fica na tela, e não no navegador (`Drawer.Protected`), porque trocar a lista de telas do
 * navegador no momento do login reconstruía a navegação e deixava a tela em branco.
 */
export function RequireClient({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  if (status !== 'signedIn') return <Redirect href="/login" />;
  return children;
}
