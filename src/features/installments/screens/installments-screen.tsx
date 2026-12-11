import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, Text, View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';

import { DateRangePicker, startOfDay } from '@/components/date-range-picker';
import { DrawerHeader } from '@/components/drawer-header';
import { StatusMessage, TextAction } from '@/components/form';
import { Icon } from '@/components/icon';
import { palette } from '@/constants/palette';
import { useAuth } from '@/features/auth/auth-context';
import { formatBRL } from '@/utils/format';
import { monthsAgo } from '@/utils/date';

import {
  encodeSelection,
  fetchOpenInstallments,
  fetchPaidInstallments,
  type OpenInstallment,
  type PaidInstallment,
} from '@/features/installments/api';
import { sendPendingReceipt } from '@/features/payment/pending-receipt';

type Tab = 'open' | 'paid';

/** Carnê digital: parcelas em aberto (para escolher e pagar) e parcelas pagas. */
export function InstallmentsScreen() {
  const [tab, setTab] = useState<Tab>('open');

  return (
    <SafeAreaView className="flex-1 bg-solar-background" edges={['bottom']}>
      <DrawerHeader />
      <View className="mx-auto w-full max-w-xl gap-4 px-4 pt-5">
        <View className="gap-1">
          <Text className="text-xs font-bold uppercase tracking-wider text-solar-orange">Crediário</Text>
          <Text className="text-2xl font-extrabold text-solar-navy">Carnê digital</Text>
        </View>
        <View className="flex-row rounded-xl bg-solar-pale p-1">
          {(
            [
              ['open', 'Em aberto'],
              ['paid', 'Pagas'],
            ] as const
          ).map(([value, label]) => {
            const active = tab === value;
            return (
              <Pressable
                key={value}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                onPress={() => setTab(value)}
                className={`h-10 flex-1 items-center justify-center rounded-lg ${active ? 'bg-white' : ''}`}>
                <Text className={`text-sm font-bold ${active ? 'text-solar-blue' : 'text-solar-muted'}`}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
      {tab === 'open' ? <OpenList /> : <PaidList />}
    </SafeAreaView>
  );
}

function Loading({ label }: { label: string }) {
  return (
    <View className="items-center gap-3 py-16">
      <ActivityIndicator size="large" color={palette.blue} />
      <Text className="text-sm text-solar-muted">{label}</Text>
    </View>
  );
}

function Empty({ title, message }: { title: string; message: string }) {
  return (
    <View className="items-center gap-2 py-12">
      <View className="h-16 w-16 items-center justify-center rounded-full bg-solar-pale">
        <Icon name="check" size={32} color={palette.blue} />
      </View>
      <Text className="text-base font-bold text-solar-navy">{title}</Text>
      <Text className="text-center text-sm text-solar-muted">{message}</Text>
    </View>
  );
}

function OpenList() {
  const { signOut, session } = useAuth();
  const cpfcnpj = session?.cpfcnpj ?? '';
  const [items, setItems] = useState<OpenInstallment[] | null>(null);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const load = useCallback(async () => {
    // Um pagamento no cartão que ficou sem registro (o app fechou no meio) é registrado antes de
    // listar, para as parcelas dele não aparecerem como abertas.
    if (cpfcnpj) await sendPendingReceipt(cpfcnpj);
    const result = await fetchOpenInstallments();
    setRefreshing(false);
    if (!result.ok) {
      if (result.expired) signOut({ expired: true });
      else setError(result.message);
      return;
    }
    setError('');
    setItems(result.data);
    // Mantém só a escolha de parcelas que continuam disponíveis.
    const available = new Set(result.data.filter((item) => !item.processing).map((item) => item.id));
    setSelected((current) => new Set([...current].filter((id) => available.has(id))));
  }, [signOut, cpfcnpj]);

  // Recarrega ao voltar para a tela: um pagamento pode ter mudado a situação das parcelas.
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const payable = useMemo(() => (items ?? []).filter((item) => !item.processing), [items]);
  const summary = useMemo(() => {
    const list = items ?? [];
    return {
      totalCents: list.reduce((sum, item) => sum + item.totalCents, 0),
      late: list.filter((item) => item.daysLate > 0).length,
      next: list.find((item) => item.daysLate === 0),
    };
  }, [items]);
  const selectedItems = payable.filter((item) => selected.has(item.id));
  const selectedCents = selectedItems.reduce((sum, item) => sum + item.totalCents, 0);
  const allSelected = payable.length > 0 && selectedItems.length === payable.length;

  // Referência estável: tocar numa parcela só redesenha os cartões que mudaram.
  const toggle = useCallback((id: string) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  function toggleAll() {
    setSelected(allSelected ? new Set() : new Set(payable.map((item) => item.id)));
  }

  function retry() {
    setError('');
    setItems(null);
    load();
  }

  return (
    <>
      <FlashList
        data={items ?? []}
        // A seleção muda o desenho dos cartões sem mudar a lista.
        extraData={selected}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <View className="mx-auto w-full max-w-xl px-4 pb-4">
            <InstallmentCard item={item} selected={selected.has(item.id)} onToggle={toggle} />
          </View>
        )}
        contentContainerStyle={{ paddingBottom: 16 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              load();
            }}
            colors={[palette.blue]}
          />
        }
        ListHeaderComponent={
          <View className="mx-auto w-full max-w-xl gap-4 px-4 pb-4 pt-4">
          {!items && !error ? <Loading label="Carregando suas parcelas…" /> : null}
          {error ? (
            <View className="gap-2">
              <StatusMessage message={error} error />
              <TextAction label="Tentar de novo" onPress={retry} />
            </View>
          ) : null}

          {items && items.length === 0 ? (
            <Empty title="Tudo em dia" message="Você não tem parcelas em aberto no crediário." />
          ) : null}

          {items && items.length > 0 ? (
            <>
              <View className="gap-3 rounded-2xl bg-solar-blue p-4">
                <View className="flex-row items-end justify-between">
                  <View>
                    <Text className="text-xs text-white/75">Total em aberto</Text>
                    <Text className="text-2xl font-extrabold text-white">{formatBRL(summary.totalCents)}</Text>
                  </View>
                  <Text className="text-sm text-white/80">
                    {items.length} {items.length === 1 ? 'parcela' : 'parcelas'}
                  </Text>
                </View>
                {summary.late > 0 ? (
                  <View className="self-start rounded-full bg-red-500 px-3 py-1">
                    <Text className="text-xs font-bold text-white">
                      {summary.late} {summary.late === 1 ? 'parcela atrasada' : 'parcelas atrasadas'}
                    </Text>
                  </View>
                ) : summary.next ? (
                  <Text className="text-sm text-white/85">Próximo vencimento: {summary.next.dueDate}</Text>
                ) : null}
              </View>

              {payable.length > 0 ? (
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: allSelected }}
                  onPress={toggleAll}
                  className="flex-row items-center gap-3 rounded-xl bg-solar-pale px-4 py-3 active:opacity-80">
                  <Check checked={allSelected} />
                  <Text className="flex-1 text-sm font-semibold text-solar-navy">Selecionar todas</Text>
                  {selectedItems.length > 0 ? (
                    <Text className="text-sm font-semibold text-solar-blue">
                      {selectedItems.length} {selectedItems.length === 1 ? 'escolhida' : 'escolhidas'}
                    </Text>
                  ) : null}
                </Pressable>
              ) : null}
            </>
          ) : null}
          </View>
        }
      />

      {selectedItems.length > 0 ? (
        <View className="border-t border-solar-line bg-solar-surface px-4 py-3">
          <View className="mx-auto w-full max-w-xl flex-row items-center gap-4">
            <View className="flex-1">
              <Text className="text-xs text-solar-muted">
                {selectedItems.length} {selectedItems.length === 1 ? 'parcela' : 'parcelas'}
              </Text>
              <Text className="text-xl font-extrabold text-solar-navy" numberOfLines={1} adjustsFontSizeToFit>
                {formatBRL(selectedCents)}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                router.navigate({ pathname: '/pagamento', params: { parcelas: encodeSelection(selectedItems) } })
              }
              className="h-12 flex-row items-center gap-2 rounded-xl bg-solar-orange px-6 active:opacity-80">
              <Text className="text-base font-bold text-white">Pagar</Text>
              <Text className="text-xl font-bold text-white">→</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </>
  );
}

function Check({ checked }: { checked: boolean }) {
  return (
    <View
      className={`h-6 w-6 items-center justify-center rounded-full border-2 ${
        checked ? 'border-solar-orange bg-solar-orange' : 'border-slate-400'
      }`}>
      {checked ? <Text className="text-xs font-bold text-white">✓</Text> : null}
    </View>
  );
}

const InstallmentCard = memo(function InstallmentCard({
  item,
  selected,
  onToggle,
}: {
  item: OpenInstallment;
  selected: boolean;
  onToggle: (id: string) => void;
}) {
  const late = item.daysLate > 0;
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected, disabled: item.processing }}
      accessibilityLabel={`Parcela ${item.label} do carnê ${item.carne}, ${formatBRL(item.totalCents)}`}
      disabled={item.processing}
      onPress={() => onToggle(item.id)}
      className={`flex-row gap-3 rounded-2xl border p-4 active:opacity-80 ${
        selected ? 'border-solar-orange bg-orange-50' : 'border-solar-line bg-solar-surface'
      }`}>
      <View className="pt-0.5">{item.processing ? <Icon name="history" size={22} color={palette.blue} /> : <Check checked={selected} />}</View>
      <View className="flex-1 gap-1">
        <View className="flex-row items-center justify-between gap-2">
          <Text className="text-base font-bold text-solar-navy">Parcela {item.label}</Text>
          {item.processing ? (
            <Badge text="Pagamento em análise" className="bg-solar-pale" textClassName="text-solar-blue" />
          ) : late ? (
            <Badge text={`${item.daysLate} ${item.daysLate === 1 ? 'dia' : 'dias'} de atraso`} className="bg-red-50" textClassName="text-solar-red" />
          ) : null}
        </View>
        <Text className="text-sm text-solar-muted">Carnê {item.carne}</Text>
        <View className="flex-row items-end justify-between">
          <View>
            <Text className={`text-sm ${late ? 'font-semibold text-solar-red' : 'text-solar-muted'}`}>Vence em {item.dueDate}</Text>
            {item.feesCents > 0 ? <Text className="text-xs text-solar-red">+ {formatBRL(item.feesCents)} de juros e multa</Text> : null}
          </View>
          <Text className="text-lg font-extrabold text-solar-navy">{formatBRL(item.totalCents)}</Text>
        </View>
      </View>
    </Pressable>
  );
});

function Badge({ text, className, textClassName }: { text: string; className: string; textClassName: string }) {
  return (
    <View className={`rounded-full px-2 py-0.5 ${className}`}>
      <Text className={`text-[11px] font-bold ${textClassName}`}>{text}</Text>
    </View>
  );
}

function PaidList() {
  const { signOut } = useAuth();
  const [today] = useState(() => startOfDay(new Date()));
  const [from, setFrom] = useState(() => monthsAgo(today, 6));
  const [to, setTo] = useState<Date>(today);
  const [items, setItems] = useState<PaidInstallment[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    fetchPaidInstallments(from, to).then((result) => {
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
  }, [from, signOut, to]);

  function chooseFrom(date: Date) {
    const selected = startOfDay(date);
    setItems(null);
    setError('');
    setFrom(selected);
    // Um intervalo nunca pode terminar antes de começar.
    if (selected > to) setTo(selected);
  }

  function chooseTo(date: Date) {
    setItems(null);
    setError('');
    setTo(startOfDay(date));
  }

  const totalCents = (items ?? []).reduce((sum, item) => sum + item.paidCents, 0);

  return (
    <FlashList
      data={items ?? []}
      keyExtractor={(item) => item.id}
      renderItem={({ item, index }) => (
        <View className="mx-auto w-full max-w-xl px-4">
          <View
            className={`flex-row items-center gap-3 border-x border-solar-line bg-solar-surface px-4 py-3 ${
              index === 0 ? 'rounded-t-2xl border-t' : 'border-t'
            } ${index === (items?.length ?? 0) - 1 ? 'rounded-b-2xl border-b' : ''}`}>
            <Icon name="check" size={22} color={palette.green} />
            <View className="flex-1">
              <Text className="text-sm font-bold text-solar-navy">
                Carnê {item.carne} • Parcela {item.number}
              </Text>
              <Text className="text-xs text-solar-muted">
                Pago em {item.paidAt}
                {item.dueDate ? ` • vencimento ${item.dueDate}` : ''}
              </Text>
            </View>
            <Text className="text-base font-bold text-solar-navy">{formatBRL(item.paidCents)}</Text>
          </View>
        </View>
      )}
      contentContainerStyle={{ paddingBottom: 32 }}
      ListHeaderComponent={
        <View className="mx-auto w-full max-w-xl gap-4 px-4 pb-4 pt-4">
        <DateRangePicker
          from={from}
          to={to}
          maxDate={today}
          onFromChange={chooseFrom}
          onToChange={chooseTo}
        />

        {!items && !error ? <Loading label="Carregando pagamentos…" /> : null}
        {error ? <StatusMessage message={error} error /> : null}

        {items && items.length === 0 ? (
          <Empty title="Nenhum pagamento" message="Não encontramos parcelas pagas nesse período." />
        ) : null}

        {items && items.length > 0 ? (
          <>
            <View className="flex-row items-center justify-between rounded-2xl bg-solar-pale p-4">
              <Text className="text-sm text-solar-navy">Total pago no período</Text>
              <Text className="text-lg font-extrabold text-solar-blue">{formatBRL(totalCents)}</Text>
            </View>
          </>
        ) : null}
        </View>
      }
    />
  );
}

