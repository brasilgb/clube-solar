import { useState } from 'react';
import { Linking, Platform, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import DeviceInfo from 'react-native-device-info';

import { PrimaryButton, TextAction } from '@/components/form';
import { Icon } from '@/components/icon';
import { palette } from '@/constants/palette';

import type { AvailableUpdate } from '@/features/version/version';

// A confirmar: é a página do app Loja Solar na App Store, a mesma usada pelo solar-app.
const APP_STORE_URL = 'https://apps.apple.com/br/app/loja-solar/id6468680373';

function openStore() {
  const url = Platform.OS === 'ios' ? APP_STORE_URL : `https://play.google.com/store/apps/details?id=${DeviceInfo.getBundleId()}`;
  Linking.openURL(url).catch(() => {});
}

/**
 * Android: pede ao Google Play para baixar e instalar a versão nova sem sair do app
 * (atualização imediata). Só existe para app instalado pela Play Store; em qualquer outro
 * caso (build de desenvolvimento, Play sem a versão, erro) devolve false.
 */
async function startInAppUpdate(): Promise<boolean> {
  if (Platform.OS !== 'android') return false;
  try {
    // Carregado só aqui: um build sem o módulo nativo não pode quebrar a abertura do app.
    const InAppUpdates = await import('expo-in-app-updates');
    return await InAppUpdates.checkAndStartUpdate(true);
  } catch (error) {
    console.log('Atualização dentro do app indisponível:', error);
    return false;
  }
}

/** Há uma versão mais nova publicada: o app pede a atualização antes de continuar. */
export function UpdateRequiredScreen({ update, onSkip }: { update: AvailableUpdate; onSkip?: () => void }) {
  const insets = useSafeAreaInsets();
  const [starting, setStarting] = useState(false);

  // Tenta instalar por dentro do app; se não der, abre a página da loja.
  async function startUpdate() {
    if (starting) return;
    setStarting(true);
    const started = await startInAppUpdate();
    setStarting(false);
    if (!started) openStore();
  }

  return (
    <View className="flex-1 justify-between bg-solar-background px-6" style={{ paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }}>
      {/* Fundo claro: os ícones da barra de status precisam ser escuros nesta tela. */}
      <StatusBar style="dark" />
      <View className="flex-1 items-center justify-center gap-4">
        <View className="h-24 w-24 items-center justify-center rounded-full bg-solar-pale">
          <Icon name="download" size={44} color={palette.blue} />
        </View>
        <Text className="text-center text-2xl font-extrabold text-solar-navy">Nova versão disponível</Text>
        <Text className="text-center text-base leading-6 text-solar-muted">
          Atualize o aplicativo para continuar usando todos os recursos com segurança.
        </Text>
        <View className="w-full gap-1 rounded-2xl border border-solar-line bg-solar-surface p-4">
          <Text className="text-center text-sm text-solar-muted">
            Versão instalada: <Text className="font-bold text-solar-navy">{update.current}</Text>
          </Text>
          <Text className="text-center text-sm text-solar-muted">
            Nova versão: <Text className="font-bold text-solar-navy">{update.latest}</Text>
          </Text>
        </View>
      </View>
      <View className="gap-2">
        <PrimaryButton label="Atualizar aplicativo" loading={starting} onPress={startUpdate} />
        {onSkip ? <TextAction label="Continuar sem atualizar (desenvolvimento)" onPress={onSkip} className="items-center" /> : null}
      </View>
    </View>
  );
}
