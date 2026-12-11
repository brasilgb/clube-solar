import { Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, router } from 'expo-router';
import type { DrawerNavigationProp } from 'expo-router/drawer';
import * as WebBrowser from 'expo-web-browser';

import { AppHeader, HeaderIconButton } from '@/components/app-header';

import { BottomNav, type BottomNavItem } from '@/features/home/components/bottom-nav';
import { Icon, type IconName } from '@/components/icon';
import { palette } from '@/constants/palette';
import { PromoCarousel } from '@/features/home/components/promo-carousel';
import { nearestHint, nearestTitle } from '@/features/stores/nearest-store-text';
import { useNearestStore } from '@/features/stores/use-nearest-store';
import { storeLinks } from '@/features/stores/stores';
import { WhatsAppIcon } from '@/components/whatsapp-icon';

const BOTTOM_NAV: BottomNavItem[] = [
  { label: 'Início', icon: 'home', active: true },
  { label: 'Ofertas', icon: 'tag', onPress: () => router.push('/ofertas') },
  { label: 'Lojas', icon: 'storeFront', onPress: () => router.navigate('/lojas') },
  { label: 'Entrar', icon: 'personCircle', onPress: () => router.push('/login') },
];

// Mesmos botões da home do solar-app. Os que exigem conta levam o visitante ao login.
type Service = { label: string; icon: IconName; onPress?: () => void };

const goToLogin = () => router.push('/login');
const goToSignUp = () => router.push('/cadastro');
const goToStores = () => router.navigate('/lojas');

const SERVICES: Service[] = [
  { label: 'Comprar', icon: 'bag', onPress: () => WebBrowser.openBrowserAsync('https://www.lojasolar.com.br/') },
  { label: 'Assinar Doc', icon: 'pencil', onPress: goToLogin },
  { label: 'Pagamentos', icon: 'wallet', onPress: goToLogin },
  { label: 'Cashback', icon: 'cash', onPress: goToLogin },
  { label: 'Lojas', icon: 'pin', onPress: goToStores },
  { label: 'Assistência', icon: 'wrench', onPress: goToLogin },
  { label: 'Contato', icon: 'phone', onPress: () => router.navigate('/contato') },
  { label: 'Histórico', icon: 'history', onPress: goToLogin },
];

export function VisitorHomeScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<DrawerNavigationProp<Record<string, object | undefined>>>();
  const nearest = useNearestStore();

  return (
    <View className="flex-1 bg-solar-background">
      <AppHeader
        left={<HeaderIconButton icon="menu" label="Abrir menu" onPress={() => navigation.openDrawer()} />}
        right={<HeaderIconButton icon="login" label="Entrar" onPress={() => router.push('/login')} />}
      />

      <ScrollView contentContainerStyle={{ paddingBottom: 110 + insets.bottom }} showsVerticalScrollIndicator={false}>
        <View className="mx-auto w-full max-w-xl gap-5 px-4 pt-4">
          <View className="gap-3 rounded-3xl bg-solar-blue p-5">
            <Text className="text-xl font-extrabold text-white">Olá, bem-vindo(a) à Lojas Solar!</Text>
            <Text className="text-sm leading-5 text-white/85">
              Acesse sua conta para consultar carnês, faturas, limites e saldo do seu cashback Solar com facilidade.
            </Text>
            <View className="flex-row gap-3 pt-1">
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push('/login')}
                className="h-12 flex-1 flex-row items-center justify-center gap-2 rounded-xl bg-solar-orange active:opacity-80">
                <Icon name="personCircle" size={18} color={palette.white} />
                <Text className="text-sm font-bold text-white">Acessar conta</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={goToSignUp}
                className="h-12 flex-1 flex-row items-center justify-center gap-2 rounded-xl border border-white/70 active:bg-white/10">
                <Icon name="person" size={18} color={palette.white} />
                <Text className="text-sm font-bold text-white">Criar cadastro</Text>
              </Pressable>
            </View>
          </View>

          <PromoCarousel />

          <View className="gap-3 rounded-2xl border border-solar-line bg-solar-surface p-4">
            <View className="flex-row items-center gap-3">
              <View className="h-12 w-12 items-center justify-center rounded-full bg-green-50">
                <Icon name="pin" size={22} color={palette.green} />
              </View>
              <View className="flex-1">
                <Text className="text-[11px] font-bold uppercase tracking-wider text-solar-muted">Loja mais próxima</Text>
                <Text className="text-base font-extrabold text-solar-navy">{nearestTitle(nearest)}</Text>
                <Text className="text-xs text-solar-muted">{nearestHint(nearest)}</Text>
              </View>
            </View>
            <View className="flex-row gap-2">
              {nearest.store?.whatsapp ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Conversar com a Loja Solar de ${nearest.store.city} pelo WhatsApp`}
                  onPress={() =>
                    Linking.openURL(storeLinks.whatsapp(nearest.store!)).catch((error) => console.log('Erro ao abrir o WhatsApp:', error))
                  }
                  className="h-12 flex-1 flex-row items-center justify-center gap-2 rounded-xl bg-green-50 px-3 active:opacity-80">
                  <WhatsAppIcon size={19} />
                  <Text className="text-sm font-bold text-solar-blue">Conversar</Text>
                </Pressable>
              ) : null}
              <Pressable accessibilityRole="button" onPress={goToStores} className="h-12 flex-1 items-center justify-center rounded-xl bg-solar-pale px-4 active:opacity-80">
                <Text className="text-sm font-bold text-solar-blue">Ver lojas</Text>
              </Pressable>
            </View>
          </View>

          <View className="gap-3">
            <Text className="text-xs font-bold uppercase tracking-wider text-solar-muted">Serviços rápidos</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 }}>
              {SERVICES.map((service) => (
                // O tamanho fica no View de fora: no Pressable o NativeWind descarta o `style`.
                <View key={service.label} style={{ width: '23%', aspectRatio: 1 }}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={service.label}
                    onPress={service.onPress}
                    className="flex-1 items-center justify-center gap-1.5 rounded-2xl bg-solar-sky px-1 active:opacity-80">
                    <View className="h-10 w-10 items-center justify-center rounded-full bg-white/20">
                      <Icon name={service.icon} size={22} color={palette.white} />
                    </View>
                    <Text className="text-center text-[11px] font-bold text-white" numberOfLines={1} adjustsFontSizeToFit>
                      {service.label}
                    </Text>
                  </Pressable>
                </View>
              ))}
            </View>
          </View>

          <View className="gap-3 rounded-3xl bg-[#002B5C] p-5">
            <View className="self-start rounded-md bg-solar-gold px-2 py-1">
              <Text className="text-[11px] font-extrabold uppercase text-solar-navy">Vantagem exclusiva</Text>
            </View>
            <Text className="text-xl font-extrabold text-white">Faça parte do Clube Solar</Text>
            <Text className="text-sm leading-5 text-white/85">
              Descontos especiais em mais de 70 lojas físicas no Rio Grande do Sul e ofertas online imbatíveis todo dia.
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={goToSignUp}
              className="flex-row items-center justify-center gap-1 rounded-xl bg-solar-gold py-3 active:opacity-80">
              <Text className="text-sm font-extrabold text-solar-navy">Cadastre-se já</Text>
              <Icon name="chevron" size={16} color={palette.navy} />
            </Pressable>
          </View>
        </View>
      </ScrollView>

      <BottomNav items={BOTTOM_NAV} />
    </View>
  );
}
