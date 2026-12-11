import { type ReactNode, useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FlashList } from '@shopify/flash-list';
import { router, useLocalSearchParams } from 'expo-router';

import { DrawerHeader } from '@/components/drawer-header';
import { StatusMessage, TextAction } from '@/components/form';
import { Icon, type IconName } from '@/components/icon';
import { palette } from '@/constants/palette';
import { useAuth } from '@/features/auth/auth-context';
import { formatBRL } from '@/utils/format';
import { monthsAgo } from '@/utils/date';

import {
  fetchProtocolDetail,
  fetchProtocols,
  fetchPurchaseItems,
  fetchPurchases,
  type Protocol,
  type ProtocolDetail,
  type Purchase,
  type PurchaseItem,
} from '@/features/orders/api';

type Tab = 'compras' | 'assistencia';

const PERIODS = [
  { label: '6 meses', months: 6 },
  { label: '12 meses', months: 12 },
  { label: '24 meses', months: 24 },
] as const;

/** Histórico de compras e protocolos de assistência técnica. */
export function OrdersScreen() {
  const { aba } = useLocalSearchParams<{ aba?: string }>();
  const tab: Tab = aba === 'assistencia' ? 'assistencia' : 'compras';

  // Título e abas: vão no cabeçalho da lista de cada aba, para rolarem junto com ela.
  const top = (
    <>
      <View className="gap-1">
        <Text className="text-xs font-bold uppercase tracking-wider text-solar-orange">Minhas compras</Text>
        <Text className="text-2xl font-extrabold text-solar-navy">{tab === 'compras' ? 'Histórico de pedidos' : 'Garantia & Assistência'}</Text>
      </View>
      <View className="flex-row rounded-xl bg-solar-pale p-1">
        {(
          [
            ['compras', 'Compras'],
            ['assistencia', 'Assistência'],
          ] as const
        ).map(([value, label]) => {
          const active = tab === value;
          return (
            <Pressable
              key={value}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              onPress={() => router.setParams({ aba: value })}
              className={`h-10 flex-1 items-center justify-center rounded-lg ${active ? 'bg-white' : ''}`}>
              <Text className={`text-sm font-bold ${active ? 'text-solar-blue' : 'text-solar-muted'}`}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
    </>
  );

  return (
    <SafeAreaView className="flex-1 bg-solar-background" edges={['bottom']}>
      <DrawerHeader />
      {tab === 'compras' ? <Purchases top={top} /> : <Protocols top={top} />}
    </SafeAreaView>
  );
}

function Loading({ label }: { label: string }) {
  return (
    <View className="items-center gap-3 py-12">
      <ActivityIndicator size="large" color={palette.blue} />
      <Text className="text-sm text-solar-muted">{label}</Text>
    </View>
  );
}

function Empty({ icon, title, message }: { icon: IconName; title: string; message: string }) {
  return (
    <View className="items-center gap-2 py-10">
      <View className="h-16 w-16 items-center justify-center rounded-full bg-solar-pale">
        <Icon name={icon} size={30} color={palette.blue} />
      </View>
      <Text className="text-base font-bold text-solar-navy">{title}</Text>
      <Text className="text-center text-sm text-solar-muted">{message}</Text>
    </View>
  );
}

function Purchases({ top }: { top: ReactNode }) {
  const { signOut } = useAuth();
  const [months, setMonths] = useState<number>(12);
  const [items, setItems] = useState<Purchase[] | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const to = new Date();
    const from = monthsAgo(to, months);
    fetchPurchases(from, to).then((result) => {
      if (cancelled) return;
      if (!result.ok) {
        if (result.expired) signOut({ expired: true });
        else setError(result.message);
        return;
      }
      setItems(result.data);
    });
    return () => {
      cancelled = true;
    };
  }, [months, attempt, signOut]);

  function choose(value: number) {
    if (value === months) return;
    setItems(null);
    setError('');
    setMonths(value);
  }

  const totalCents = (items ?? []).reduce((sum, item) => sum + item.totalCents, 0);

  return (
    <FlashList
      data={items ?? []}
      keyExtractor={(item) => item.id}
      // `key`: o cartão guarda se está aberto e os produtos; reaproveitado para outra compra, viria com os dela.
      renderItem={({ item }) => (
        <View className="mx-auto w-full max-w-xl px-4 pb-5">
          <PurchaseCard key={item.id} purchase={item} />
        </View>
      )}
      contentContainerStyle={{ paddingBottom: 12 }}
      ListHeaderComponent={
    <View className="mx-auto w-full max-w-xl gap-5 px-4 pb-5 pt-5">
      {top}
      <View className="flex-row gap-2">
        {PERIODS.map((period) => {
          const active = period.months === months;
          return (
            <Pressable
              key={period.months}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => choose(period.months)}
              className={`h-9 justify-center rounded-full px-4 ${active ? 'bg-solar-blue' : 'border border-solar-line bg-solar-surface'}`}>
              <Text className={`text-sm font-semibold ${active ? 'text-white' : 'text-solar-navy'}`}>{period.label}</Text>
            </Pressable>
          );
        })}
      </View>

      {!items && !error ? <Loading label="Carregando suas compras…" /> : null}
      {error ? (
        <View className="gap-2">
          <StatusMessage message={error} error />
          <TextAction
            label="Tentar de novo"
            onPress={() => {
              setError('');
              setAttempt((value) => value + 1);
            }}
          />
        </View>
      ) : null}
      {items && items.length === 0 ? (
        <Empty icon="bag" title="Nenhuma compra" message="Não encontramos compras suas nesse período." />
      ) : null}

      {items && items.length > 0 ? (
          <View className="flex-row items-center justify-between rounded-2xl bg-solar-pale p-4">
            <Text className="text-sm text-solar-navy">
              {items.length} {items.length === 1 ? 'compra' : 'compras'} no período
            </Text>
            <Text className="text-lg font-extrabold text-solar-blue">{formatBRL(totalCents)}</Text>
          </View>
      ) : null}
    </View>
      }
    />
  );
}

function PurchaseCard({ purchase }: { purchase: Purchase }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<PurchaseItem[] | null>(null);
  const [error, setError] = useState('');

  function toggle() {
    const next = !open;
    setOpen(next);
    if (next && !items) {
      setError('');
      fetchPurchaseItems(purchase).then((result) => {
        if (result.ok) setItems(result.data);
        else setError(result.message);
      });
    }
  }

  return (
    <View className="overflow-hidden rounded-2xl border border-solar-line bg-solar-surface">
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`Compra de ${purchase.date}, ${formatBRL(purchase.totalCents)}`}
        onPress={toggle}
        className="flex-row items-center gap-3 p-4 active:bg-solar-pale">
        <View className="h-11 w-11 items-center justify-center rounded-xl bg-solar-pale">
          <Icon name="bag" size={22} color={palette.blue} />
        </View>
        <View className="flex-1">
          <Text className="text-sm font-bold text-solar-navy">Compra em {purchase.date}</Text>
          <Text className="text-xs text-solar-muted">
            Nota {purchase.series ? `${purchase.series}-` : ''}
            {purchase.invoice} • Loja {purchase.store}
          </Text>
        </View>
        <View className="items-end gap-1">
          <Text className="text-base font-extrabold text-solar-navy">{formatBRL(purchase.totalCents)}</Text>
          <View style={{ transform: [{ rotate: open ? '90deg' : '0deg' }] }}>
            <Icon name="chevron" size={18} color={palette.muted} />
          </View>
        </View>
      </Pressable>
      {open ? (
        <View className="gap-3 border-t border-solar-line px-4 py-3">
          {!items && !error ? <ActivityIndicator color={palette.blue} className="self-start" /> : null}
          {error ? <Text className="text-xs text-solar-red">{error}</Text> : null}
          {items && items.length === 0 ? <Text className="text-xs text-solar-muted">Sem produtos para mostrar.</Text> : null}
          {items?.map((item, index) => (
            <View key={`${item.code}-${index}`} className="flex-row items-center gap-3">
              {item.imageUrl ? (
                <Image source={{ uri: item.imageUrl }} className="h-12 w-12 rounded-lg bg-solar-pale" resizeMode="contain" />
              ) : (
                <View className="h-12 w-12 items-center justify-center rounded-lg bg-solar-pale">
                  <Icon name="box" size={22} color={palette.muted} />
                </View>
              )}
              <View className="flex-1">
                <Text className="text-sm text-solar-navy" numberOfLines={2}>
                  {item.description}
                </Text>
                <Text className="text-xs text-solar-muted">
                  {item.quantity.toLocaleString('pt-BR')} × {formatBRL(item.unitCents)}
                </Text>
              </View>
              <Text className="text-sm font-semibold text-solar-navy">{formatBRL(item.totalCents)}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function Protocols({ top }: { top: ReactNode }) {
  const { signOut } = useAuth();
  const [items, setItems] = useState<Protocol[] | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetchProtocols().then((result) => {
      if (cancelled) return;
      if (!result.ok) {
        if (result.expired) signOut({ expired: true });
        else setError(result.message);
        return;
      }
      setItems(result.data);
    });
    return () => {
      cancelled = true;
    };
  }, [attempt, signOut]);

  return (
    <FlashList
      data={items ?? []}
      keyExtractor={(item) => item.id}
      // `key`: o cartão guarda se está aberto e o andamento; reaproveitado para outro protocolo, viria com o dele.
      renderItem={({ item }) => (
        <View className="mx-auto w-full max-w-xl px-4 pb-5">
          <ProtocolCard key={item.id} protocol={item} />
        </View>
      )}
      contentContainerStyle={{ paddingBottom: 12 }}
      ListHeaderComponent={
    <View className="mx-auto w-full max-w-xl gap-5 px-4 pb-5 pt-5">
      {top}
      <View className="flex-row items-center gap-3 rounded-2xl bg-solar-pale p-4">
        <Icon name="wrench" size={24} color={palette.blue} />
        <Text className="flex-1 text-sm leading-5 text-solar-navy">
          Acompanhe aqui os produtos que você deixou numa Loja Solar para garantia ou conserto.
        </Text>
      </View>

      {!items && !error ? <Loading label="Carregando seus protocolos…" /> : null}
      {error ? (
        <View className="gap-2">
          <StatusMessage message={error} error />
          <TextAction
            label="Tentar de novo"
            onPress={() => {
              setError('');
              setAttempt((value) => value + 1);
            }}
          />
        </View>
      ) : null}
      {items && items.length === 0 ? (
        <Empty icon="wrench" title="Nenhum protocolo" message="Você não tem produtos em assistência técnica." />
      ) : null}
    </View>
      }
    />
  );
}

function ProtocolCard({ protocol }: { protocol: Protocol }) {
  const [open, setOpen] = useState(false);
  const [detail, setDetail] = useState<ProtocolDetail | null>(null);
  const [error, setError] = useState('');

  function toggle() {
    const next = !open;
    setOpen(next);
    if (next && !detail) {
      setError('');
      fetchProtocolDetail(protocol).then((result) => {
        if (result.ok) setDetail(result.data);
        else setError(result.message);
      });
    }
  }

  const closed = Boolean(detail?.closedAt);

  return (
    <View className="overflow-hidden rounded-2xl border border-solar-line bg-solar-surface">
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`Protocolo ${protocol.number}, ${protocol.product}`}
        onPress={toggle}
        className="flex-row items-center gap-3 p-4 active:bg-solar-pale">
        <View className="h-11 w-11 items-center justify-center rounded-xl bg-solar-pale">
          <Icon name="wrench" size={22} color={palette.blue} />
        </View>
        <View className="flex-1">
          <Text className="text-sm font-bold text-solar-navy" numberOfLines={2}>
            {protocol.product || 'Produto em assistência'}
          </Text>
          <Text className="text-xs text-solar-muted">
            Protocolo {protocol.number} • aberto em {protocol.openedAt}
          </Text>
        </View>
        <View style={{ transform: [{ rotate: open ? '90deg' : '0deg' }] }}>
          <Icon name="chevron" size={18} color={palette.muted} />
        </View>
      </Pressable>
      {open ? (
        <View className="gap-3 border-t border-solar-line px-4 py-3">
          {!detail && !error ? <ActivityIndicator color={palette.blue} className="self-start" /> : null}
          {error ? <Text className="text-xs text-solar-red">{error}</Text> : null}
          {detail ? (
            <>
              <View className="flex-row flex-wrap items-center gap-2">
                <View className={`rounded-full px-2.5 py-1 ${closed ? 'bg-green-50' : 'bg-solar-gold/20'}`}>
                  <Text className={`text-[11px] font-bold ${closed ? 'text-green-700' : 'text-amber-800'}`}>
                    {closed ? `Finalizado em ${detail.closedAt}` : 'Em andamento'}
                  </Text>
                </View>
                {detail.status ? <Text className="text-xs font-semibold text-solar-navy">{detail.status}</Text> : null}
              </View>
              {detail.defect ? (
                <View className="gap-0.5">
                  <Text className="text-xs font-bold uppercase text-solar-muted">Defeito informado</Text>
                  <Text className="text-sm text-solar-navy">{detail.defect}</Text>
                </View>
              ) : null}
              {detail.events.length > 0 ? (
                <View className="gap-2">
                  <Text className="text-xs font-bold uppercase text-solar-muted">Andamento</Text>
                  {detail.events.map((event, index) => (
                    <View key={`${index}-${event}`} className="flex-row gap-3">
                      <View className="items-center">
                        <View className={`h-2.5 w-2.5 rounded-full ${index === detail.events.length - 1 ? 'bg-solar-orange' : 'bg-solar-blue'}`} />
                        {index < detail.events.length - 1 ? <View className="w-px flex-1 bg-solar-line" /> : null}
                      </View>
                      <Text className="flex-1 pb-1 text-sm text-solar-navy">{event}</Text>
                    </View>
                  ))}
                </View>
              ) : null}
            </>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
