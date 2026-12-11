import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';

import { AppHeader, HeaderIconButton } from '@/components/app-header';
import { PrimaryButton, ScreenShell, StatusMessage, TextAction } from '@/components/form';
import { Icon } from '@/components/icon';
import { palette } from '@/constants/palette';
import { SERVER_ERROR } from '@/features/auth/api';
import { useAuth } from '@/features/auth/auth-context';
import { formatBRL } from '@/utils/format';
import { monthsAgo } from '@/utils/date';

import {
  type CashbackOrder,
  fetchCashback,
  fetchCashbackOrders,
  requestCashback,
  reverseCashback,
} from '@/features/cashback/api';

type Loaded = { balanceCents: number; percent: number; orders: CashbackOrder[] };

const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

const firstDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), 1);

/** 20261105 → "05/11/2026". */
function formatOrderDate(value: number): string {
  const digits = String(value).padStart(8, '0');
  return `${digits.slice(6, 8)}/${digits.slice(4, 6)}/${digits.slice(0, 4)}`;
}

/** Quanto do saldo cabe no pedido: o limite é o percentual do valor da compra. */
function usableCents(order: CashbackOrder, loaded: Loaded): number {
  return Math.min(loaded.balanceCents, Math.floor((order.totalCents * loaded.percent) / 100));
}

/** Usar cashback: o cliente reserva o saldo como desconto num pedido da loja, ou estorna a reserva. */
export function UseCashbackScreen() {
  const { signOut } = useAuth();
  const [month, setMonth] = useState(() => firstDay(new Date()));
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [selected, setSelected] = useState<CashbackOrder | null>(null);
  const [working, setWorking] = useState(false);
  const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(null);
  // Pedidos que o servidor recusou estornar (ex.: já têm nota fiscal).
  const [blocked, setBlocked] = useState<string[]>([]);

  // Carrega a cada entrada na tela (ela continua montada no menu lateral): o saldo e os pedidos
  // mudam quando o cliente compra na loja ou usa o cashback por outro caminho.
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      const today = new Date();
      // O saldo não depende do período; um mês mantém o extrato da resposta pequeno.
      Promise.all([
        fetchCashback(monthsAgo(today, 1), today),
        fetchCashbackOrders(month),
      ]).then(([summary, orders]) => {
        if (cancelled) return;
        const failed = !summary.ok ? summary : !orders.ok ? orders : null;
        if (failed) {
          if (failed.expired) signOut({ expired: true });
          else setError(failed.message);
          return;
        }
        if (summary.ok && orders.ok) {
          setLoaded({ balanceCents: summary.data.balanceCents, percent: summary.data.percent, orders: orders.data });
        }
      });
      return () => {
        cancelled = true;
      };
      // `attempt` não é lido: muda a cada recarga só para refazer a busca.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [month, attempt, signOut]),
  );

  // A tela continua montada no menu lateral: ao sair, a escolha e os avisos são descartados.
  useFocusEffect(
    useCallback(
      () => () => {
        setSelected(null);
        setNotice(null);
      },
      [],
    ),
  );

  function reload() {
    setLoaded(null);
    setError('');
    setSelected(null);
    setBlocked([]);
    setAttempt((value) => value + 1);
  }

  function changeMonth(step: number) {
    const next = new Date(month.getFullYear(), month.getMonth() + step, 1);
    if (next > firstDay(new Date())) return;
    setLoaded(null);
    setError('');
    setSelected(null);
    setNotice(null);
    setBlocked([]);
    setMonth(next);
  }

  async function confirm() {
    if (!selected || !loaded || working) return;
    const order = selected;
    setWorking(true);
    setNotice(null);
    const result = order.applied ? await reverseCashback(order) : await requestCashback(order, usableCents(order, loaded));
    setWorking(false);
    if (!result.ok) {
      if (result.expired) {
        signOut({ expired: true });
        return;
      }
      // Sem resposta do servidor não dá para saber se o estorno aconteceu: recarrega a lista.
      // Só a recusa do próprio servidor (ex.: pedido já com nota fiscal) bloqueia o pedido.
      if (result.message === SERVER_ERROR) reload();
      else if (order.applied) {
        setBlocked((current) => [...current, order.id]);
        setSelected(null);
      }
      setNotice({ text: result.message, error: true });
      return;
    }
    setNotice({
      text: order.applied
        ? `Cashback do pedido ${order.number} estornado. O valor voltou para o seu saldo.`
        : `Cashback solicitado para o pedido ${order.number}. O desconto será aplicado na loja.`,
      error: false,
    });
    reload();
  }

  const available = (loaded?.orders ?? []).filter((order) => !order.applied);
  const applied = (loaded?.orders ?? []).filter((order) => order.applied);
  const isCurrentMonth = month.getTime() === firstDay(new Date()).getTime();
  const amountCents = selected && loaded && !selected.applied ? usableCents(selected, loaded) : 0;

  return (
    <ScreenShell header={<AppHeader left={<HeaderIconButton icon="back" label="Voltar" onPress={() => router.navigate('/cashback')} />} />}>
      <View className="gap-1">
        <Text className="text-xs font-bold uppercase tracking-wider text-solar-orange">Clube Solar Cashback</Text>
        <Text className="text-2xl font-extrabold text-solar-navy">Usar cashback</Text>
        <Text className="text-sm leading-5 text-solar-muted">
          Escolha um pedido feito na loja para usar o seu saldo como desconto.
        </Text>
      </View>

      <View className="gap-1 rounded-3xl bg-solar-blue p-5">
        <Text className="text-xs font-semibold uppercase tracking-wider text-white/80">
          {selected && !selected.applied ? 'Desconto neste pedido' : 'Saldo disponível'}
        </Text>
        {loaded ? (
          <Text className="text-3xl font-extrabold text-white">
            {formatBRL(selected && !selected.applied ? amountCents : loaded.balanceCents)}
          </Text>
        ) : (
          <ActivityIndicator color={palette.white} className="self-start py-2" />
        )}
        {loaded && loaded.percent > 0 ? (
          <Text className="text-xs leading-5 text-white/80">
            O desconto pode chegar a {loaded.percent.toLocaleString('pt-BR')}% do valor do pedido.
          </Text>
        ) : null}
      </View>

      <View className="flex-row items-center justify-between rounded-2xl border border-solar-line bg-solar-surface px-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Mês anterior"
          onPress={() => changeMonth(-1)}
          className="h-12 w-12 items-center justify-center active:opacity-60">
          <Icon name="back" size={20} color={palette.blue} />
        </Pressable>
        <Text className="text-base font-bold text-solar-navy">
          {MONTHS[month.getMonth()]} de {month.getFullYear()}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Próximo mês"
          accessibilityState={{ disabled: isCurrentMonth }}
          disabled={isCurrentMonth}
          onPress={() => changeMonth(1)}
          className={`h-12 w-12 items-center justify-center active:opacity-60 ${isCurrentMonth ? 'opacity-30' : ''}`}>
          <Icon name="chevron" size={20} color={palette.blue} />
        </Pressable>
      </View>

      {notice ? <StatusMessage message={notice.text} error={notice.error} /> : null}

      {!loaded && !error ? (
        <View className="items-center gap-3 py-10">
          <ActivityIndicator size="large" color={palette.blue} />
          <Text className="text-sm text-solar-muted">Carregando seus pedidos…</Text>
        </View>
      ) : null}

      {error ? (
        <View className="gap-2">
          <StatusMessage message={error} error />
          <TextAction label="Tentar de novo" onPress={reload} />
        </View>
      ) : null}

      {loaded ? (
        <>
          <Section
            title="Solicitar cashback"
            empty={
              loaded.balanceCents <= 0
                ? 'Você ainda não tem saldo de cashback para usar.'
                : 'Nenhum pedido disponível para usar cashback neste mês.'
            }
            orders={loaded.balanceCents > 0 ? available : []}
            badge="Disponível"
            selected={selected}
            onSelect={setSelected}
            disabled={working}
          />
          {selected && !selected.applied ? (
            <PrimaryButton label={`Usar ${formatBRL(amountCents)} neste pedido`} disabled={amountCents <= 0} loading={working} onPress={confirm} />
          ) : null}

          <Section
            title="Estornar cashback"
            empty="Nenhum pedido com cashback aplicado neste mês."
            orders={applied}
            badge="Cashback aplicado"
            blocked={blocked}
            selected={selected}
            onSelect={setSelected}
            disabled={working}
          />
          {selected?.applied ? <PrimaryButton label="Estornar cashback deste pedido" loading={working} onPress={confirm} /> : null}
        </>
      ) : null}
    </ScreenShell>
  );
}

function Section({
  title,
  empty,
  orders,
  badge,
  blocked = [],
  selected,
  onSelect,
  disabled,
}: {
  title: string;
  empty: string;
  orders: CashbackOrder[];
  badge: string;
  blocked?: string[];
  selected: CashbackOrder | null;
  onSelect: (order: CashbackOrder | null) => void;
  disabled: boolean;
}) {
  return (
    <View className="gap-3">
      <Text className="text-lg font-bold text-solar-navy">{title}</Text>
      {orders.length === 0 ? (
        <Text className="text-sm text-solar-muted">{empty}</Text>
      ) : (
        orders.map((order) => {
          const isBlocked = blocked.includes(order.id);
          const active = selected?.id === order.id;
          return (
            <Pressable
              key={order.id}
              accessibilityRole="radio"
              accessibilityState={{ selected: active, disabled: disabled || isBlocked }}
              accessibilityLabel={`Pedido ${order.number}, ${formatBRL(order.totalCents)}`}
              disabled={disabled || isBlocked}
              onPress={() => onSelect(active ? null : order)}
              className={`gap-2 rounded-2xl border p-4 ${active ? 'border-solar-blue bg-solar-pale' : 'border-solar-line bg-solar-surface'} ${isBlocked ? 'opacity-50' : 'active:bg-solar-pale'}`}>
              <View className="flex-row items-center justify-between gap-3">
                <View className="flex-1">
                  <Text className="text-sm font-bold text-solar-navy">Pedido {order.number}</Text>
                  <Text className="text-xs text-solar-muted">
                    {formatOrderDate(order.date)} • Loja {order.store}
                  </Text>
                </View>
                <Text className="text-base font-extrabold text-solar-navy">{formatBRL(order.totalCents)}</Text>
              </View>
              <View className="flex-row items-center justify-between">
                <Text className="text-xs font-semibold text-solar-muted">{isBlocked ? 'Não é possível estornar' : badge}</Text>
                {active ? <Icon name="check" size={20} color={palette.blue} /> : null}
              </View>
            </Pressable>
          );
        })
      )}
    </View>
  );
}
