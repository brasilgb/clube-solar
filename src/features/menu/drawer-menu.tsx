import { Pressable, Text, View } from 'react-native';
import { DrawerContentScrollView, type DrawerContentComponentProps } from 'expo-router/drawer';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as WebBrowser from 'expo-web-browser';

import { Icon } from '@/components/icon';
import { palette } from '@/constants/palette';
import { APP_VERSION } from '@/constants/app';
import { MENU_SECTIONS, type MenuItem } from '@/features/menu/menu';
import { greetingFor } from '@/utils/format';
import { HeaderLogo } from '@/components/app-header';
import { useAuth } from '@/features/auth/auth-context';
import { formatPersonName, maskDocument } from '@/utils/document';

export type DrawerVariant = 'visitor' | 'client';

type Props = DrawerContentComponentProps & { variant: DrawerVariant; /** Rota do drawer aberta agora (index, lojas, contato…). */ route: string };

const PRIVACY_POLICY_URL = 'https://www.lojasolar.com.br/duvidas?page=politica-de-privacidade';
/** Central de dúvidas do site, onde ficam as regras de troca e devolução. */
const STORE_FAQ_URL = 'https://www.lojasolar.com.br/duvidas';

function openFooterLink(url: string) {
  WebBrowser.openBrowserAsync(url).catch((error) => console.log('Erro ao abrir o link:', error));
}

const BADGE_STYLES = {
  amber: 'bg-solar-gold/20 text-amber-800',
  green: 'bg-green-100 text-green-700',
} as const;

const DOT_STYLES = {
  red: 'bg-red-600',
  green: 'bg-green-600',
} as const;

export function DrawerMenu({ navigation, variant, route }: Props) {
  const insets = useSafeAreaInsets();
  const isClient = variant === 'client';
  const { signOut } = useAuth();

  function handleItem(item: MenuItem) {
    if (item.home) {
      navigation.navigate('index');
      navigation.closeDrawer();
      return;
    }
    // Telas do cliente só existem para quem está logado; o visitante vai para o login.
    if (item.requiresLogin && !isClient) {
      navigation.closeDrawer();
      router.push('/login');
      return;
    }
    if (item.href) {
      navigation.closeDrawer();
      router.navigate(item.href);
    }
  }

  function handleFooterAction() {
    navigation.closeDrawer();
    if (isClient) {
      // Volta ao início antes de sair: lá a home do cliente vira a de visitante. Em uma tela do
      // cliente (conta, crediário), sair levaria ao login.
      navigation.navigate('index');
      signOut();
    } else {
      router.push('/login');
    }
  }

  return (
    <View className="flex-1 bg-solar-background">
      <View className="bg-solar-sky px-5 pb-5" style={{ paddingTop: insets.top + 16 }}>
        <View className="flex-row items-center justify-between border-b border-white/15 pb-4">
          <HeaderLogo />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Fechar menu"
            onPress={() => navigation.closeDrawer()}
            className="h-11 w-11 items-center justify-center rounded-full active:bg-white/10">
            <Icon name="close" color={palette.white} />
          </Pressable>
        </View>

        {isClient ? <ClientProfile /> : <VisitorIntro />}
      </View>

      <DrawerContentScrollView contentContainerStyle={{ paddingBottom: 16 }} className="flex-1">
        {MENU_SECTIONS.map((section) => (
          <View key={section.title} className="mt-4">
            <Text className="px-6 pb-1 text-[11px] font-bold uppercase tracking-wider text-solar-muted">
              {section.title}
            </Text>
            {section.items.map((item) => {
              const active = item.home ? route === 'index' : item.href === `/${route}`;
              const locked = item.requiresLogin === true && !isClient;
              const actionable = item.home === true || locked || item.href !== undefined;
              return (
                <Pressable
                  key={item.label}
                  accessibilityRole="menuitem"
                  accessibilityLabel={item.label}
                  accessibilityState={{ selected: active, disabled: !actionable }}
                  disabled={!actionable}
                  onPress={() => handleItem(item)}
                  className={`mx-3 min-h-12 flex-row items-center gap-3 rounded-xl px-3 active:bg-solar-pale ${
                    active ? 'bg-solar-blue' : ''
                  } ${locked ? 'opacity-70' : actionable ? '' : 'opacity-60'}`}>
                  <Icon name={item.icon} size={22} color={active ? palette.white : palette.muted} />
                  <Text
                    className={`flex-1 text-[15px] font-semibold ${active ? 'text-white' : 'text-solar-navy'}`}
                    numberOfLines={1}>
                    {item.label}
                  </Text>
                  {/* Dados do cliente (faturas, cashback…) só fazem sentido com alguém logado. */}
                  {!locked && item.badge && (
                    <View className={`rounded-full px-2 py-0.5 ${BADGE_STYLES[item.badge.tone]}`}>
                      <Text className="text-[11px] font-bold">{item.badge.text}</Text>
                    </View>
                  )}
                  {!locked && item.dot && <View className={`h-2 w-2 rounded-full ${DOT_STYLES[item.dot]}`} />}
                  {!locked && item.trailing && <Text className="text-xs text-solar-muted">{item.trailing}</Text>}
                  {locked && <Icon name="lock" size={16} color={palette.muted} />}
                  {!locked && item.chevron && <Icon name="chevron" size={18} color={palette.muted} />}
                </Pressable>
              );
            })}
          </View>
        ))}
      </DrawerContentScrollView>

      <View className="border-t border-solar-line bg-solar-surface px-4 pt-3" style={{ paddingBottom: insets.bottom + 12 }}>
        <View className="flex-row justify-between px-2 pb-3">
          <Pressable accessibilityRole="link" onPress={() => openFooterLink(PRIVACY_POLICY_URL)} className="min-h-11 justify-center">
            <Text className="text-xs font-semibold text-solar-blue">Política de Privacidade</Text>
          </Pressable>
          <Pressable accessibilityRole="link" onPress={() => openFooterLink(STORE_FAQ_URL)} className="min-h-11 justify-center">
            <Text className="text-xs font-semibold text-solar-blue">Trocas e dúvidas no site</Text>
          </Pressable>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={handleFooterAction}
          className={`h-12 flex-row items-center justify-center gap-2 rounded-xl active:opacity-80 ${
            isClient ? 'bg-red-50' : 'bg-solar-blue'
          }`}>
          <Icon name={isClient ? 'logout' : 'personCircle'} size={20} color={isClient ? palette.red : palette.white} />
          <Text className={`text-sm font-bold ${isClient ? 'text-solar-red' : 'text-white'}`}>
            {isClient ? 'Sair da Conta' : 'Entrar'}
          </Text>
        </Pressable>
        <Text className="pt-3 text-center text-[11px] text-solar-muted">
          Versão {APP_VERSION} • Solar Comércio e Agroindústria Ltda
        </Text>
      </View>
    </View>
  );
}

function VisitorIntro() {
  return (
    <View className="mt-4 flex-row items-center">
      <View className="h-14 w-14 items-center justify-center rounded-full border-2 border-solar-gold bg-white">
        <Icon name="person" size={30} color={palette.blue} />
      </View>
      <View className="ml-4 flex-1">
        <Text className="text-sm text-white/85">Faça login e aproveite as vantagens do</Text>
        <Text className="text-lg font-bold text-white">Aplicativo das Lojas Solar</Text>
      </View>
    </View>
  );
}

function ClientProfile() {
  const { session } = useAuth();
  const name = formatPersonName(session?.clientName ?? '');
  const initials = name
    .split(' ')
    .slice(0, 2)
    .map((part) => part[0])
    .join('');

  return (
    <View className="mt-4 flex-row items-center gap-3">
      <View className="h-14 w-14 items-center justify-center rounded-full border-2 border-solar-gold bg-white">
        <Text className="text-lg font-extrabold text-solar-blue">{initials}</Text>
      </View>
      <View className="flex-1">
        <Text className="text-sm text-white/80">{greetingFor(new Date())},</Text>
        <Text className="text-base font-bold text-white" numberOfLines={1}>
          {name}
        </Text>
        {session ? <Text className="font-mono text-xs text-white/70">{maskDocument(session.cpfcnpj)}</Text> : null}
      </View>
    </View>
  );
}
