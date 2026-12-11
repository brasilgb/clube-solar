import '../global.css';

import { useEffect, useState } from 'react';
import { Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';

import { navigationTheme, stackScreenOptions } from '@/constants/navigation';
import { palette } from '@/constants/palette';
import { AuthProvider, useAuth } from '@/features/auth/auth-context';
import { usePushNotifications } from '@/features/notifications/use-push-notifications';
import { UpdateRequiredScreen } from '@/features/version/update-required-screen';
import { type AvailableUpdate, checkForUpdate } from '@/features/version/version';
import { serasaIdfAvailable, setupSerasaIdf } from '../../modules/serasa-idf';

SplashScreen.setOptions({ fade: true, duration: 350 });
// Mantém a splash até saber se há um login salvo, para não piscar a home de visitante.
SplashScreen.preventAutoHideAsync().catch(() => {});

// A home (grupo do menu lateral) é sempre a base da pilha, qualquer que seja o link de abertura:
// sem isto, um link que não corresponde a nenhuma rota abria o app direto na tela de login.
export const unstable_settings = { anchor: '(drawer)' };

function RootNavigator() {
  const { status } = useAuth();
  const [update, setUpdate] = useState<AvailableUpdate | null>(null);
  usePushNotifications(status !== 'loading');

  // SDK da Serasa (rosto e documentos): a troca de chaves roda uma vez na abertura, antes de qualquer captura.
  useEffect(() => {
    if (!serasaIdfAvailable) return;
    setupSerasaIdf().catch((error: unknown) => console.log('[serasa] Setup falhou:', error));
  }, []);

  // Consulta a versão publicada na abertura, sem segurar a entrada no app.
  useEffect(() => {
    let cancelled = false;
    checkForUpdate().then((available) => {
      if (!cancelled) setUpdate(available);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (status !== 'loading') SplashScreen.hideAsync().catch(() => {});
  }, [status]);

  if (status === 'loading') return null;

  // Em desenvolvimento dá para seguir sem atualizar; no app publicado a atualização é obrigatória.
  if (update) return <UpdateRequiredScreen update={update} onSkip={__DEV__ ? () => setUpdate(null) : undefined} />;

  return (
    <Stack screenOptions={stackScreenOptions}>
      <Stack.Screen name="(drawer)" />
      {/* Telas de entrada. Sem Stack.Protected: tirar o grupo da pilha no login reconstruía a
          navegação inteira; a tela de login é quem fecha a pilha ao entrar (dismissTo). */}
      <Stack.Screen name="(auth)" />
      {/* Ofertas abre por cima da tela atual, como folha que se arrasta de baixo. */}
      <Stack.Screen
        name="ofertas"
        options={{
          presentation: 'formSheet',
          animation: 'default',
          sheetAllowedDetents: [0.75, 1],
          sheetInitialDetentIndex: 0,
          sheetCornerRadius: 24,
          sheetExpandsWhenScrolledToEdge: true,
          contentStyle: { backgroundColor: palette.background },
        }}
      />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <ThemeProvider value={navigationTheme}>
      <StatusBar style="light" />
      <AuthProvider>
        <RootNavigator />
      </AuthProvider>
    </ThemeProvider>
  );
}
