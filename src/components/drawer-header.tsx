import { router, useNavigation } from 'expo-router';
import type { DrawerNavigationProp } from 'expo-router/drawer';

import { AppHeader, HeaderIconButton } from '@/components/app-header';

/** Header das telas do menu lateral: abre o menu à esquerda e volta ao Início à direita. */
export function DrawerHeader() {
  const navigation = useNavigation<DrawerNavigationProp<Record<string, object | undefined>>>();
  return (
    <AppHeader
      left={<HeaderIconButton icon="menu" label="Abrir menu" onPress={() => navigation.openDrawer()} />}
      right={<HeaderIconButton icon="home" label="Ir para o início" onPress={() => router.navigate('/')} />}
    />
  );
}
