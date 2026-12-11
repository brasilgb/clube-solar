import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, AppState, Pressable, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';

import { DrawerHeader } from '@/components/drawer-header';
import { ScreenShell, StatusMessage, TextAction } from '@/components/form';
import { Icon } from '@/components/icon';
import { palette } from '@/constants/palette';
import { useAuth } from '@/features/auth/auth-context';

import { fetchPendingSignatures, type PendingSignature } from '@/features/signatures/api';

/** Assinar documentos: lista os documentos pendentes e abre a página de assinatura de cada um. */
export function SignaturesScreen() {
  const { session, signOut } = useAuth();
  const clientCode = session?.clientCode ?? '';
  const [documents, setDocuments] = useState<PendingSignature[] | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  const reload = useCallback(() => {
    setError('');
    setAttempt((value) => value + 1);
  }, []);

  // Recarrega ao abrir a tela e ao voltar da página de assinatura: o que foi assinado sai da lista.
  // A volta do app ao primeiro plano só interessa com esta tela à vista (ela continua montada no menu).
  useFocusEffect(
    useCallback(() => {
      reload();
      const subscription = AppState.addEventListener('change', (state) => {
        if (state === 'active') reload();
      });
      return () => subscription.remove();
    }, [reload]),
  );

  useEffect(() => {
    if (!clientCode || attempt === 0) return;
    let cancelled = false;
    fetchPendingSignatures(clientCode).then((result) => {
      if (cancelled) return;
      if (!result.ok) {
        if (result.expired) signOut({ expired: true });
        else setError(result.message);
        return;
      }
      setDocuments(result.data);
    });
    return () => {
      cancelled = true;
    };
  }, [clientCode, attempt, signOut]);

  async function sign(document: PendingSignature) {
    await WebBrowser.openBrowserAsync(document.link);
    reload();
  }

  return (
    <ScreenShell header={<DrawerHeader />}>
      <View className="gap-1">
        <Text className="text-xs font-bold uppercase tracking-wider text-solar-orange">Serviços</Text>
        <Text className="text-2xl font-extrabold text-solar-navy">Assinar Documentos</Text>
        <Text className="text-sm leading-5 text-solar-muted">Confira abaixo os documentos disponíveis para assinatura.</Text>
      </View>

      {!documents && !error ? (
        <View className="items-center gap-3 py-10">
          <ActivityIndicator size="large" color={palette.blue} />
          <Text className="text-sm text-solar-muted">Buscando seus documentos…</Text>
        </View>
      ) : null}

      {error ? (
        <View className="gap-2">
          <StatusMessage message={error} error />
          <TextAction label="Tentar de novo" onPress={reload} />
        </View>
      ) : null}

      {documents && documents.length === 0 && !error ? (
        <View className="items-center gap-3 rounded-2xl bg-solar-pale p-6">
          <View className="h-14 w-14 items-center justify-center rounded-full bg-white">
            <Icon name="check" size={28} color={palette.green} />
          </View>
          <Text className="text-base font-bold text-solar-navy">Nenhum documento pendente</Text>
          <Text className="text-center text-sm leading-5 text-solar-muted">Não há documentos para assinatura no momento.</Text>
        </View>
      ) : null}

      {documents?.map((document) => (
        <View key={document.id} className="gap-3 rounded-2xl border border-solar-line bg-solar-surface p-4">
          <View className="flex-row items-center gap-3">
            <View className="h-11 w-11 items-center justify-center rounded-full bg-solar-pale">
              <Icon name="doc" size={22} color={palette.blue} />
            </View>
            <View className="flex-1">
              <Text className="text-base font-bold text-solar-navy">
                Nota {document.series ? `${document.series}-` : ''}
                {document.invoice}
              </Text>
              <Text className="text-xs text-solar-muted">
                {[document.date, document.store ? `Loja ${document.store}` : ''].filter(Boolean).join(' • ')}
              </Text>
            </View>
            <View className="rounded-full bg-amber-100 px-2.5 py-1">
              <Text className="text-xs font-bold text-amber-800">Pendente</Text>
            </View>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Assinar documento da nota ${document.invoice}`}
            onPress={() => sign(document)}
            className="h-12 flex-row items-center justify-center gap-2 rounded-xl bg-solar-orange active:opacity-80">
            <Icon name="sign" size={20} color={palette.white} />
            <Text className="text-base font-bold text-white">Assinar</Text>
          </Pressable>
        </View>
      ))}
    </ScreenShell>
  );
}
