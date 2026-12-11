import { useCallback, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';

import { AppHeader, HeaderIconButton } from '@/components/app-header';
import { Card, PrimaryButton, ScreenShell, StatusMessage } from '@/components/form';
import { Icon, type IconName } from '@/components/icon';
import { palette } from '@/constants/palette';
import { formatBRL } from '@/utils/format';

import { decodeSelection, type PaymentMethod } from '@/features/installments/api';

const METHODS: { value: PaymentMethod; title: string; description: string; icon: IconName }[] = [
  { value: 'creditCard', title: 'Cartão de crédito', description: 'Pague com seu cartão de crédito.', icon: 'wallet' },
  { value: 'pix', title: 'PIX', description: 'Pague pelo app do seu banco com o código PIX.', icon: 'qr' },
];

/** Escolha da forma de pagamento das parcelas escolhidas no carnê. */
export function PaymentMethodScreen() {
  const { parcelas } = useLocalSearchParams<{ parcelas?: string }>();
  const items = useMemo(() => decodeSelection(parcelas), [parcelas]);
  const totalCents = items.reduce((sum, item) => sum + item.totalCents, 0);
  const [method, setMethod] = useState<PaymentMethod | null>(null);
  const [notice, setNotice] = useState('');

  // A tela continua montada no menu lateral: cada visita começa sem forma escolhida.
  useFocusEffect(
    useCallback(
      () => () => {
        setMethod(null);
        setNotice('');
      },
      [],
    ),
  );

  function choose(value: PaymentMethod) {
    setMethod(value);
    setNotice('');
  }

  function next() {
    if (!method) return;
    router.navigate({ pathname: method === 'pix' ? '/pagamento-pix' : '/pagamento-cartao', params: { parcelas } });
  }

  return (
    <ScreenShell
      header={<AppHeader left={<HeaderIconButton icon="back" label="Voltar" onPress={() => router.navigate('/carne')} />} />}>
      <View className="gap-1">
        <Text className="text-xs font-bold uppercase tracking-wider text-solar-orange">Pagamento</Text>
        <Text className="text-2xl font-extrabold text-solar-navy">Como você quer pagar?</Text>
      </View>

      {items.length === 0 ? (
        <>
          <StatusMessage message="Nenhuma parcela escolhida. Volte ao carnê e escolha as parcelas que quer pagar." error />
          <PrimaryButton label="Ir para o carnê" onPress={() => router.navigate('/carne')} />
        </>
      ) : (
        <>
          <Card className="gap-3">
            <View className="flex-row items-end justify-between">
              <Text className="text-sm text-solar-muted">
                {items.length} {items.length === 1 ? 'parcela' : 'parcelas'}
              </Text>
              <Text className="text-2xl font-extrabold text-solar-navy">{formatBRL(totalCents)}</Text>
            </View>
            <View className="gap-2 border-t border-solar-line pt-3">
              {items.map((item) => (
                <View key={`${item.carne}-${item.label}`} className="flex-row justify-between gap-2">
                  <Text className="flex-1 text-sm text-solar-navy">
                    Carnê {item.carne} • Parcela {item.label}
                    <Text className="text-solar-muted"> • vence {item.dueDate}</Text>
                  </Text>
                  <Text className="text-sm font-semibold text-solar-navy">{formatBRL(item.totalCents)}</Text>
                </View>
              ))}
            </View>
          </Card>

          <View accessibilityRole="radiogroup" className="gap-3">
            {METHODS.map((option) => {
              const active = method === option.value;
              return (
                <Pressable
                  key={option.value}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active }}
                  accessibilityLabel={option.title}
                  onPress={() => choose(option.value)}
                  className={`flex-row items-center gap-4 rounded-2xl border-2 p-4 active:opacity-80 ${
                    active ? 'border-solar-orange bg-orange-50' : 'border-solar-line bg-solar-surface'
                  }`}>
                  <View className="h-12 w-12 items-center justify-center rounded-xl bg-solar-pale">
                    <Icon name={option.icon} size={26} color={palette.blue} />
                  </View>
                  <View className="flex-1">
                    <Text className="text-base font-bold text-solar-navy">{option.title}</Text>
                    <Text className="text-xs text-solar-muted">{option.description}</Text>
                  </View>
                  <View
                    className={`h-6 w-6 items-center justify-center rounded-full border-2 ${
                      active ? 'border-solar-orange' : 'border-slate-400'
                    }`}>
                    {active ? <View className="h-3 w-3 rounded-full bg-solar-orange" /> : null}
                  </View>
                </Pressable>
              );
            })}
          </View>

          {notice ? <StatusMessage message={notice} /> : null}

          <PrimaryButton label="Continuar" disabled={!method} onPress={next} />
        </>
      )}
    </ScreenShell>
  );
}
