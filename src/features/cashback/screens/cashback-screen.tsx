import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';

import { DateRangePicker, startOfDay } from '@/components/date-range-picker';
import { DrawerHeader } from '@/components/drawer-header';
import { ScreenShell, StatusMessage, TextAction } from '@/components/form';
import { Icon } from '@/components/icon';
import { palette } from '@/constants/palette';
import { useAuth } from '@/features/auth/auth-context';
import { formatBRL } from '@/utils/format';
import { monthsAgo } from '@/utils/date';

import { type CashbackEntry, type CashbackSummary, fetchCashback, fetchCashbackInvoice, type InvoiceItem } from '@/features/cashback/api';

/** Clube Solar Cashback: saldo, como funciona e extrato por nota fiscal. */
export function CashbackScreen() {
  const { signOut } = useAuth();
  const [today] = useState(() => startOfDay(new Date()));
  const [from, setFrom] = useState(() => monthsAgo(today, 6));
  const [to, setTo] = useState<Date>(today);
  const [summary, setSummary] = useState<CashbackSummary | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  // Recarrega ao voltar para a tela: o saldo muda depois de usar ou estornar cashback.
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      fetchCashback(from, to).then((result) => {
        if (cancelled) return;
        if (!result.ok) {
          if (result.expired) signOut({ expired: true });
          else setError(result.message);
          return;
        }
        setSummary(result.data);
      });
      return () => {
        cancelled = true;
      };
      // `attempt` não é lido: muda a cada "Tentar de novo" só para refazer a carga.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [from, to, attempt, signOut]),
  );

  function chooseFrom(date: Date) {
    setSummary(null);
    setError('');
    setFrom(date);
    // Ao mover o início depois do fim, o fim acompanha o novo início.
    if (date > to) setTo(date);
  }

  function chooseTo(date: Date) {
    setSummary(null);
    setError('');
    setTo(date);
  }

  function retry() {
    setError('');
    setAttempt((value) => value + 1);
  }

  const credits = (summary?.entries ?? []).filter((entry) => entry.kind === 'credit').reduce((sum, entry) => sum + entry.amountCents, 0);
  const debits = (summary?.entries ?? []).filter((entry) => entry.kind === 'debit').reduce((sum, entry) => sum + entry.amountCents, 0);

  return (
    <ScreenShell header={<DrawerHeader />}>
      <View className="gap-1">
        <Text className="text-xs font-bold uppercase tracking-wider text-solar-orange">Benefícios</Text>
        <Text className="text-2xl font-extrabold text-solar-navy">Clube Solar Cashback</Text>
      </View>

      <View className="gap-2 rounded-3xl bg-solar-blue p-5">
        <Text className="text-xs font-semibold uppercase tracking-wider text-white/80">Saldo disponível</Text>
        {summary ? (
          <Text className="text-3xl font-extrabold text-white">{formatBRL(summary.balanceCents)}</Text>
        ) : (
          <ActivityIndicator color={palette.white} className="self-start py-2" />
        )}
        <Text className="text-xs leading-5 text-white/80">Use o saldo como desconto nas suas compras em qualquer Loja Solar.</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.navigate('/usar-cashback')}
          className="mt-2 h-12 flex-row items-center justify-center gap-2 rounded-xl bg-solar-orange active:opacity-80">
          <Icon name="cash" size={18} color={palette.white} />
          <Text className="text-sm font-bold text-white">Usar cashback em um pedido</Text>
        </Pressable>
      </View>

      {summary && summary.percent > 0 ? (
        <View className="flex-row items-center gap-3 rounded-2xl bg-solar-pale p-4">
          <View className="h-12 w-12 items-center justify-center rounded-full bg-white">
            <Icon name="star" size={24} color={palette.orange} />
          </View>
          <Text className="flex-1 text-sm leading-5 text-solar-navy">
            Suas compras geram cashback, e você pode usar até{' '}
            <Text className="font-bold">{summary.percent.toLocaleString('pt-BR')}%</Text> do valor da compra com o seu saldo.
          </Text>
        </View>
      ) : null}

      <View className="gap-3">
        <Text className="text-lg font-bold text-solar-navy">Extrato</Text>
        <DateRangePicker from={from} to={to} maxDate={today} onFromChange={chooseFrom} onToChange={chooseTo} />
      </View>

      {!summary && !error ? (
        <View className="items-center gap-3 py-10">
          <ActivityIndicator size="large" color={palette.blue} />
          <Text className="text-sm text-solar-muted">Carregando seu extrato…</Text>
        </View>
      ) : null}

      {error ? (
        <View className="gap-2">
          <StatusMessage message={error} error />
          <TextAction label="Tentar de novo" onPress={retry} />
        </View>
      ) : null}

      {summary && summary.entries.length === 0 ? (
        <Text className="py-8 text-center text-sm text-solar-muted">Nenhuma movimentação de cashback nesse período.</Text>
      ) : null}

      {summary && summary.entries.length > 0 ? (
        <>
          <View className="flex-row gap-3">
            <Total label="Ganho no período" cents={credits} tone="credit" />
            <Total label="Usado no período" cents={debits} tone="debit" />
          </View>
          <View className="overflow-hidden rounded-2xl border border-solar-line bg-solar-surface">
            {summary.entries.map((entry, index) => (
              <EntryRow key={entry.id} entry={entry} first={index === 0} />
            ))}
          </View>
        </>
      ) : null}
    </ScreenShell>
  );
}

function Total({ label, cents, tone }: { label: string; cents: number; tone: 'credit' | 'debit' }) {
  return (
    <View className="flex-1 gap-1 rounded-2xl border border-solar-line bg-solar-surface p-3">
      <Text className="text-xs text-solar-muted">{label}</Text>
      <Text className={`text-base font-extrabold ${tone === 'credit' ? 'text-green-700' : 'text-solar-red'}`}>
        {tone === 'credit' ? '+' : '−'} {formatBRL(cents)}
      </Text>
    </View>
  );
}

/** Uma nota do extrato; ao tocar, mostra os produtos da nota. */
function EntryRow({ entry, first }: { entry: CashbackEntry; first: boolean }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<InvoiceItem[] | null>(null);
  const [error, setError] = useState('');
  const credit = entry.kind === 'credit';

  function toggle() {
    const next = !open;
    setOpen(next);
    if (next && !items) {
      setError('');
      fetchCashbackInvoice(entry).then((result) => {
        if (result.ok) setItems(result.data);
        else setError(result.message);
      });
    }
  }

  return (
    <View className={first ? '' : 'border-t border-solar-line'}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`Nota ${entry.invoice}, ${credit ? 'ganho' : 'uso'} de ${formatBRL(entry.amountCents)}`}
        onPress={toggle}
        className="flex-row items-center gap-3 px-4 py-3 active:bg-solar-pale">
        <View className={`h-10 w-10 items-center justify-center rounded-full ${credit ? 'bg-green-50' : 'bg-red-50'}`}>
          <Icon name={credit ? 'cash' : 'cart'} size={20} color={credit ? palette.green : palette.red} />
        </View>
        <View className="flex-1">
          <Text className="text-sm font-bold text-solar-navy">{credit ? 'Cashback da compra' : 'Cashback usado'}</Text>
          <Text className="text-xs text-solar-muted">
            Nota {entry.series ? `${entry.series}-` : ''}
            {entry.invoice} • Loja {entry.store}
          </Text>
        </View>
        <Text className={`text-base font-bold ${credit ? 'text-green-700' : 'text-solar-red'}`}>
          {credit ? '+' : '−'} {formatBRL(entry.amountCents)}
        </Text>
      </Pressable>
      {open ? (
        <View className="gap-2 bg-solar-pale/50 px-4 pb-3 pt-1">
          {!items && !error ? <ActivityIndicator color={palette.blue} className="self-start" /> : null}
          {error ? <Text className="text-xs text-solar-red">{error}</Text> : null}
          {items && items.length === 0 ? <Text className="text-xs text-solar-muted">Sem produtos para mostrar.</Text> : null}
          {items?.map((item) => (
            <View key={`${item.code}-${item.description}`} className="flex-row justify-between gap-3">
              <Text className="flex-1 text-xs text-solar-navy" numberOfLines={2}>
                {item.description}
              </Text>
              <Text className="text-xs font-semibold text-solar-navy">{formatBRL(item.amountCents)}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}
