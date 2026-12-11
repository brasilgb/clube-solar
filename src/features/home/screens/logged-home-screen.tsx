import { useCallback, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useFocusEffect, useNavigation } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';

import { fetchCashback } from '@/features/cashback/api';
import { fetchOpenInstallments, type OpenInstallment } from '@/features/installments/api';
import type { DrawerNavigationProp } from 'expo-router/drawer';

import { AppHeader, HeaderIconButton } from '@/components/app-header';
import { useAuth } from '@/features/auth/auth-context';
import { formatPersonName } from '@/utils/document';

import { BottomNav, type BottomNavItem } from '@/features/home/components/bottom-nav';
import { OffersPreview } from '@/features/offers/components/offers-preview';
import { nearestHint, nearestTitle } from '@/features/stores/nearest-store-text';
import { storeLinks } from '@/features/stores/stores';
import { useNearestStore } from '@/features/stores/use-nearest-store';
import { formatBRL, greetingFor } from '@/utils/format';
import { monthsAgo } from '@/utils/date';
import { Icon, type IconName } from '@/components/icon';
import { WhatsAppIcon } from '@/components/whatsapp-icon';
import { palette } from '@/constants/palette';

const BOTTOM_NAV: BottomNavItem[] = [
  { label: 'Início', icon: 'home', active: true },
  { label: 'Ofertas', icon: 'tag', onPress: () => router.push('/ofertas') },
  { label: 'Conta', icon: 'personCircle', onPress: () => router.navigate('/conta') },
];

const STORE_URL = 'https://www.lojasolar.com.br/';

type QuickAccess = {
  label: string;
  icon: IconName;
  href?: '/carne' | '/lojas' | '/cashback' | '/pedidos?aba=assistencia' | '/assinar-documentos';
  /** Página da web aberta no navegador do app. */
  url?: string;
};

const QUICK_ACCESS: QuickAccess[] = [
  { label: 'Comprar & Catálogo', icon: 'store', url: STORE_URL },
  { label: 'Carnê & Faturas', icon: 'receipt', href: '/carne' },
  { label: 'Cashback Solar', icon: 'cash', href: '/cashback' },
  { label: 'Assinar Contratos', icon: 'pencil', href: '/assinar-documentos' },
  { label: 'Garantia & Reparos', icon: 'wrench', href: '/pedidos?aba=assistencia' },
  { label: 'Nossas Filiais', icon: 'pin', href: '/lojas' },
];

/** `failed`: a consulta não respondeu; o card não pode afirmar que não há parcelas. */
type InstallmentsSummary = { count: number; late: number; next: OpenInstallment | undefined; failed: boolean };

/** Resumo das parcelas em aberto para o card do carnê; recarrega sempre que a home volta à tela. */
function useOpenInstallmentsSummary(): InstallmentsSummary | null {
  const { signOut } = useAuth();
  const [summary, setSummary] = useState<InstallmentsSummary | null>(null);
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      fetchOpenInstallments().then((result) => {
        if (cancelled) return;
        if (!result.ok && result.expired) {
          signOut({ expired: true });
          return;
        }
        const list = result.ok ? result.data : [];
        setSummary({
          count: list.length,
          late: list.filter((item) => item.daysLate > 0).length,
          next: list.find((item) => !item.processing),
          failed: !result.ok,
        });
      });
      return () => {
        cancelled = true;
      };
    }, [signOut]),
  );
  return summary;
}

/** Saldo de cashback para o card da home: undefined enquanto carrega, null se falhar. */
function useCashbackBalance(): number | null | undefined {
  const [balance, setBalance] = useState<number | null | undefined>(undefined);
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      const today = new Date();
      // O saldo não depende do período; um mês mantém o extrato da resposta pequeno.
      fetchCashback(monthsAgo(today, 1), today).then((result) => {
        if (!cancelled) setBalance(result.ok ? result.data.balanceCents : null);
      });
      return () => {
        cancelled = true;
      };
    }, []),
  );
  return balance;
}

function openLink(url: string) {
  Linking.openURL(url).catch((error) => console.log('Erro ao abrir link:', error));
}

function openQuickAccess(item: QuickAccess) {
  if (item.href) router.navigate(item.href);
  else if (item.url) WebBrowser.openBrowserAsync(item.url).catch((error) => console.log('Erro ao abrir a loja:', error));
}

export function LoggedHomeScreen() {
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const clientName = formatPersonName(session?.clientName ?? '');
  const navigation = useNavigation<DrawerNavigationProp<Record<string, object | undefined>>>();
  const installments = useOpenInstallmentsSummary();
  const cashbackCents = useCashbackBalance();
  const nearest = useNearestStore();

  return (
    <View className="flex-1 bg-solar-background">
      <AppHeader
        left={<HeaderIconButton icon="menu" label="Abrir menu" onPress={() => navigation.openDrawer()} />}
      />

      <ScrollView contentContainerStyle={{ paddingBottom: 110 + insets.bottom }} showsVerticalScrollIndicator={false}>
        <View className="mx-auto w-full max-w-xl gap-5 px-4 pt-5">
          <View>
            <Text className="text-sm text-solar-muted">{greetingFor(new Date())}, seja bem-vindo de volta</Text>
            <Text className="text-2xl font-extrabold tracking-tight text-solar-navy" numberOfLines={2}>
              {clientName}
            </Text>
          </View>

          <View className="rounded-3xl bg-solar-blue p-5">
            <View className="flex-row items-start justify-between">
              <Pressable accessibilityRole="button" accessibilityLabel="Ver cashback" onPress={() => router.navigate('/cashback')}>
                <Text className="text-xs font-semibold uppercase tracking-wider text-white/80">Saldo Cashback Solar</Text>
                {cashbackCents === undefined ? (
                  <ActivityIndicator color={palette.white} className="self-start py-2" />
                ) : (
                  <Text className="text-3xl font-extrabold text-white">{cashbackCents === null ? '—' : formatBRL(cashbackCents)}</Text>
                )}
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.navigate('/usar-cashback')}
                className="flex-row items-center gap-1.5 rounded-xl bg-solar-orange px-3 py-2.5 active:opacity-80">
                <Icon name="qr" size={18} color={palette.white} />
                <Text className="text-xs font-bold text-white">Usar no Caixa</Text>
              </Pressable>
            </View>

            <View className="mt-4 rounded-2xl bg-white/10 p-4">
              <View className="flex-row items-center justify-between gap-2">
                <View className="flex-row items-center gap-2">
                  <Icon name="doc" size={18} color={palette.white} />
                  <Text className="text-sm font-semibold text-white">Carnê & Crediário Digital</Text>
                </View>
                {installments && installments.count > 0 ? (
                  <View className={`rounded-full px-2.5 py-1 ${installments.late > 0 ? 'bg-red-500' : 'bg-solar-gold'}`}>
                    <Text className={`text-[11px] font-bold ${installments.late > 0 ? 'text-white' : 'text-solar-navy'}`}>
                      {installments.late > 0
                        ? `${installments.late} em atraso`
                        : `${installments.count} ${installments.count === 1 ? 'parcela' : 'parcelas'} em aberto`}
                    </Text>
                  </View>
                ) : null}
              </View>
              <View className="mt-3 flex-row items-end justify-between gap-2">
                <View className="flex-1">
                  {!installments ? (
                    <ActivityIndicator color={palette.white} className="self-start" />
                  ) : installments.next ? (
                    <>
                      <Text className="text-xs text-white/75">Próximo vencimento: {installments.next.dueDate}</Text>
                      <Text className="text-xl font-extrabold text-white">{formatBRL(installments.next.totalCents)}</Text>
                    </>
                  ) : (
                    <Text className="text-sm font-semibold text-white">
                      {installments.count === 0 && !installments.failed ? 'Nenhuma parcela em aberto' : 'Confira suas parcelas'}
                    </Text>
                  )}
                </View>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.navigate('/carne')}
                  className="flex-row items-center gap-1.5 rounded-xl bg-white px-3 py-2.5 active:opacity-80">
                  <Icon name="receipt" size={18} color={palette.blue} />
                  <Text className="text-xs font-bold text-solar-blue">Ver parcelas</Text>
                </Pressable>
              </View>
            </View>
          </View>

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
                  onPress={() => openLink(storeLinks.whatsapp(nearest.store!))}
                  className="h-12 flex-1 flex-row items-center justify-center gap-2 rounded-xl bg-green-50 px-3 active:opacity-80">
                  <WhatsAppIcon size={19} />
                  <Text className="text-sm font-bold text-solar-blue">Conversar</Text>
                </Pressable>
              ) : null}
              <Pressable
                accessibilityRole="button"
                onPress={() => router.navigate('/lojas')}
                className="h-12 flex-1 items-center justify-center rounded-xl bg-solar-pale px-4 active:opacity-80">
                <Text className="text-sm font-bold text-solar-blue">Ver lojas</Text>
              </Pressable>
            </View>
          </View>

          <View className="gap-3">
            <Text className="text-lg font-bold text-solar-navy">Acesso Rápido</Text>
            <View className="flex-row flex-wrap gap-3">
              {QUICK_ACCESS.map((item) => (
                <Pressable
                  key={item.label}
                  accessibilityRole="button"
                  accessibilityLabel={item.label}
                  onPress={() => openQuickAccess(item)}
                  className="w-[31%] items-center gap-2 rounded-2xl border border-solar-line bg-solar-surface p-3 active:bg-solar-pale">
                  <View className="h-12 w-12 items-center justify-center rounded-full bg-solar-pale">
                    <Icon name={item.icon} size={24} color={palette.blue} />
                  </View>
                  <Text className="text-center text-xs font-semibold text-solar-navy">{item.label}</Text>
                </Pressable>
              ))}
            </View>
          </View>

          <OffersPreview />

          <View className="flex-row items-center gap-3 rounded-2xl border border-solar-line bg-solar-surface p-4">
            <View className="h-12 w-12 items-center justify-center rounded-full bg-solar-pale">
              <Icon name="support" size={24} color={palette.blue} />
            </View>
            <View className="flex-1">
              <Text className="text-base font-bold text-solar-navy">Precisa de ajuda com seu carnê?</Text>
              <Text className="text-xs text-solar-muted">{nearest.store ? `Fale com a Loja Solar de ${nearest.store.city}` : 'Fale com o nosso atendimento'}</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              // WhatsApp da loja mais próxima; sem ele, os contatos do atendimento.
              onPress={() => (nearest.store?.whatsapp ? openLink(storeLinks.whatsapp(nearest.store)) : router.navigate('/contato'))}
              className="rounded-xl bg-solar-blue px-4 py-3 active:opacity-80">
              <Text className="text-sm font-bold text-white">Atendimento</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>

      <BottomNav items={BOTTOM_NAV} />
    </View>
  );
}
