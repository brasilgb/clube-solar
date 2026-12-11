import type { ReactNode } from 'react';
import { Image, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icon';
import { palette } from '@/constants/palette';

const headerLogo = require('@/assets/images/header_lojas_solar.png');
// Proporção original da imagem: 2980 x 539
const LOGO_HEIGHT = 30;
const LOGO_WIDTH = (LOGO_HEIGHT * 2980) / 539;

/** Logo "Lojas Solar Clube Solar" em branco, para fundos azuis. */
export function HeaderLogo() {
  return (
    <Image
      accessibilityRole="image"
      accessibilityLabel="Lojas Solar Clube Solar"
      source={headerLogo}
      style={{ width: LOGO_WIDTH, height: LOGO_HEIGHT }}
      resizeMode="contain"
    />
  );
}

/** Botão redondo de ícone branco, no padrão do header azul. */
export function HeaderIconButton({
  icon,
  label,
  onPress,
  children,
}: {
  icon: IconName;
  label: string;
  onPress?: () => void;
  children?: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="h-11 w-11 items-center justify-center rounded-full active:bg-white/10">
      <Icon name={icon} color={palette.white} />
      {children}
    </Pressable>
  );
}

type AppHeaderProps = {
  /** Ação à esquerda do logo (menu ou voltar). */
  left?: ReactNode;
  /** Ações à direita. */
  right?: ReactNode;
  /** Desconta a área segura do topo (status bar). Desligue quando o pai já faz isso. */
  safeTop?: boolean;
};

/** Header azul padrão do app, com o logo Lojas Solar. */
export function AppHeader({ left, right, safeTop = true }: AppHeaderProps) {
  const insets = useSafeAreaInsets();
  return (
    <View className="bg-solar-sky px-4 pb-3" style={{ paddingTop: (safeTop ? insets.top : 0) + 12 }}>
      <View className="mx-auto min-h-11 w-full max-w-xl flex-row items-center justify-between gap-2">
        <View className="flex-shrink flex-row items-center gap-2">
          {left}
          <HeaderLogo />
        </View>
        {right && <View className="flex-row items-center gap-1">{right}</View>}
      </View>
    </View>
  );
}
