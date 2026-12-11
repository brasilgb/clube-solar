import { type ComponentRef, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Keyboard, Text, TextInput, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';

import { AppHeader, HeaderIconButton } from '@/components/app-header';
import { Card, Field, PrimaryButton, ScreenShell, StatusMessage, SuccessCard } from '@/components/form';
import { Icon } from '@/components/icon';
import { palette } from '@/constants/palette';
import { useAuth } from '@/features/auth/auth-context';
import { formatBRL } from '@/utils/format';

import { decodeSelection } from '@/features/installments/api';
import { type CardData, chargeCard, createCardOrder, updateOrder } from '@/features/payment/api';
import { clearPendingReceipt, type PendingReceipt, readPendingReceipt, savePendingReceipt } from '@/features/payment/pending-receipt';
import {
  cardBrand,
  formatCardNumber,
  formatExpiry,
  isValidCardNumber,
  isValidCvv,
  isValidExpiry,
  lastDigits,
} from '@/features/payment/card';

type Step =
  | { name: 'form' }
  | { name: 'processing'; label: string }
  /** Cartão cobrado; falta gravar na ordem. */
  | { name: 'confirm'; receipt: PendingReceipt }
  /** Não se sabe se o cartão foi cobrado. */
  | { name: 'unknown' }
  | { name: 'paid'; amountCents: number; authorizationCode: string; paidAt: Date; last4: string };

const EMPTY_CARD: CardData = { number: '', holder: '', expiry: '', cvv: '' };

/** Pagamento das parcelas escolhidas com cartão de crédito. */
export function CardPaymentScreen() {
  const { signOut, session } = useAuth();
  const cpfcnpj = session?.cpfcnpj ?? '';
  const { parcelas } = useLocalSearchParams<{ parcelas?: string }>();
  const items = useMemo(() => decodeSelection(parcelas), [parcelas]);
  const estimatedCents = items.reduce((sum, item) => sum + item.totalCents, 0);

  const [card, setCard] = useState<CardData>(EMPTY_CARD);
  const [step, setStep] = useState<Step>({ name: 'form' });
  const [error, setError] = useState('');
  const holderRef = useRef<ComponentRef<typeof TextInput>>(null);
  const expiryRef = useRef<ComponentRef<typeof TextInput>>(null);
  const cvvRef = useRef<ComponentRef<typeof TextInput>>(null);

  // Passo atual para a saída da tela e trava contra dois pagamentos ao mesmo tempo (o toque no botão
  // e o "enviar" do teclado chegam antes de o estado desabilitar o formulário).
  const stepRef = useRef<Step>(step);
  const working = useRef(false);
  useEffect(() => {
    stepRef.current = step;
  }, [step]);

  // Ao sair da tela, os dados do cartão são apagados da memória. Com uma cobrança em andamento ou já
  // feita e ainda não gravada na ordem, o passo fica: voltar ao formulário perderia o comprovante e
  // deixaria pagar de novo as mesmas parcelas.
  // Ao entrar, um comprovante guardado no aparelho (o app fechou antes de registrar o pagamento)
  // leva direto à confirmação.
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      if (cpfcnpj) {
        readPendingReceipt(cpfcnpj).then((receipt) => {
          if (!cancelled && receipt && stepRef.current.name === 'form') setStep({ name: 'confirm', receipt });
        });
      }
      return () => {
        cancelled = true;
        const current = stepRef.current.name;
        if (current === 'processing' || current === 'confirm') return;
        setCard(EMPTY_CARD);
        setStep({ name: 'form' });
        setError('');
      };
    }, [cpfcnpj]),
  );

  const brand = cardBrand(card.number);
  const errors = {
    number: card.number.replace(/\D/g, '').length >= 16 && !isValidCardNumber(card.number) ? 'Confira o número do cartão.' : undefined,
    expiry: card.expiry.length === 5 && !isValidExpiry(card.expiry) ? 'Validade inválida ou vencida.' : undefined,
  };
  const canSubmit =
    items.length > 0 &&
    isValidCardNumber(card.number) &&
    card.holder.trim().length >= 3 &&
    isValidExpiry(card.expiry) &&
    isValidCvv(card.cvv);
  const busy = step.name === 'processing';

  function set<K extends keyof CardData>(key: K, value: CardData[K]) {
    setError('');
    setCard((current) => ({ ...current, [key]: value }));
  }

  function expired() {
    signOut({ expired: true });
  }

  async function confirm(receipt: PendingReceipt) {
    // O cartão já foi cobrado: os dados dele não são mais necessários.
    setCard(EMPTY_CARD);
    setStep({ name: 'processing', label: 'Confirmando o pagamento…' });
    const { orderNumber, paymentId, authorizationCode } = receipt;
    const result = await updateOrder(orderNumber, { approved: true, paymentId, authorizationCode });
    if (!result.ok) {
      if (result.expired) return expired();
      setStep({ name: 'confirm', receipt });
      setError(result.message);
      return;
    }
    await clearPendingReceipt();
    setError('');
    setStep({ name: 'paid', amountCents: receipt.amountCents, authorizationCode, paidAt: new Date(), last4: receipt.last4 });
  }

  async function pay() {
    if (!canSubmit || busy || working.current) return;
    working.current = true;
    try {
      await charge();
    } finally {
      working.current = false;
    }
  }

  async function charge() {
    Keyboard.dismiss();
    setError('');

    setStep({ name: 'processing', label: 'Conferindo os dados do cartão…' });
    const created = await createCardOrder(items, card);
    if (!created.ok) {
      if (created.expired) return expired();
      setStep({ name: 'form' });
      setError(created.message);
      return;
    }
    const order = created.data;

    setStep({ name: 'processing', label: 'Cobrando no cartão…' });
    const outcome = await chargeCard(order, card);
    if (outcome.kind === 'unknown') {
      setCard(EMPTY_CARD);
      setStep({ name: 'unknown' });
      return;
    }
    if (outcome.kind === 'notSent' || outcome.kind === 'declined') {
      // Libera as parcelas para uma nova tentativa (a ordem fica como não paga).
      await updateOrder(order.number, { approved: false, paymentId: outcome.kind === 'declined' ? outcome.paymentId : '' });
      setStep({ name: 'form' });
      setError(outcome.message);
      return;
    }
    const receipt: PendingReceipt = {
      cpfcnpj,
      orderNumber: order.number,
      amountCents: order.amountCents,
      paymentId: outcome.paymentId,
      authorizationCode: outcome.authorizationCode,
      last4: lastDigits(card.number),
    };
    // Guardado no aparelho antes de registrar: se o app fechar agora, o comprovante não se perde.
    await savePendingReceipt(receipt);
    await confirm(receipt);
  }

  const backToInstallments = () => router.navigate('/carne');

  return (
    <ScreenShell
      header={
        <AppHeader
          left={
            busy ? undefined : (
              <HeaderIconButton
                icon="back"
                label="Voltar"
                onPress={() => (step.name === 'form' ? router.navigate({ pathname: '/pagamento', params: { parcelas } }) : backToInstallments())}
              />
            )
          }
        />
      }>
      <View className="gap-1">
        <Text className="text-xs font-bold uppercase tracking-wider text-solar-orange">Pagamento</Text>
        <Text className="text-2xl font-extrabold text-solar-navy">Cartão de crédito</Text>
      </View>

      {step.name === 'paid' ? (
        <>
          <SuccessCard title="Pagamento aprovado" message="As parcelas foram pagas. A baixa no carnê pode levar alguns minutos." />
          <Card className="gap-3">
            <Row label="Valor pago" value={formatBRL(step.amountCents)} strong />
            <Row label="Parcelas" value={String(items.length)} />
            <Row label="Cartão" value={`final ${step.last4}`} />
            {step.authorizationCode ? <Row label="Autorização" value={step.authorizationCode} /> : null}
            <Row
              label="Data"
              value={step.paidAt.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
            />
          </Card>
          <PrimaryButton label="Voltar ao carnê" onPress={backToInstallments} />
        </>
      ) : step.name === 'unknown' ? (
        <>
          <StatusMessage
            error
            message="Não conseguimos confirmar se o cartão foi cobrado por uma falha de conexão. Não pague de novo antes de conferir a fatura do cartão ou falar com o nosso atendimento."
          />
          <PrimaryButton label="Falar com o atendimento" onPress={() => router.navigate('/contato')} />
        </>
      ) : step.name === 'confirm' ? (
        <>
          <StatusMessage message="O cartão foi cobrado, mas não conseguimos registrar o pagamento no carnê. Toque em confirmar para tentar de novo; não pague outra vez." />
          {error ? <StatusMessage message={error} error /> : null}
          <PrimaryButton label="Confirmar pagamento" onPress={() => confirm(step.receipt)} />
        </>
      ) : (
        <>
          <View className="items-center gap-1 rounded-2xl bg-solar-blue p-5">
            <Text className="text-xs text-white/75">
              Total de {items.length} {items.length === 1 ? 'parcela' : 'parcelas'}
            </Text>
            <Text className="text-3xl font-extrabold text-white">{formatBRL(estimatedCents)}</Text>
            <Text className="text-center text-[11px] text-white/70">À vista. Juros de atraso calculados até hoje.</Text>
          </View>

          <Card className="gap-4">
            <View className="gap-1.5">
              <Field
                label="Número do cartão"
                value={card.number}
                onChangeText={(value) => set('number', formatCardNumber(value))}
                keyboardType="number-pad"
                autoComplete="cc-number"
                placeholder="0000 0000 0000 0000"
                maxLength={23}
                returnKeyType="next"
                onSubmitEditing={() => holderRef.current?.focus()}
                editable={!busy}
                error={errors.number}
              />
              {brand ? <Text className="text-xs font-semibold text-solar-blue">{brand}</Text> : null}
            </View>
            <Field
              ref={holderRef}
              label="Nome impresso no cartão"
              value={card.holder}
              onChangeText={(value) => set('holder', value.replace(/[^a-zA-ZÀ-ÿ ]/g, '').toUpperCase())}
              autoCapitalize="characters"
              autoComplete="cc-name"
              autoCorrect={false}
              returnKeyType="next"
              onSubmitEditing={() => expiryRef.current?.focus()}
              editable={!busy}
            />
            <View className="flex-row gap-3">
              <View className="flex-1">
                <Field
                  ref={expiryRef}
                  label="Validade"
                  value={card.expiry}
                  onChangeText={(value) => set('expiry', formatExpiry(value))}
                  keyboardType="number-pad"
                  autoComplete="cc-exp"
                  placeholder="MM/AA"
                  maxLength={5}
                  returnKeyType="next"
                  onSubmitEditing={() => cvvRef.current?.focus()}
                  editable={!busy}
                  error={errors.expiry}
                />
              </View>
              <View className="flex-1">
                <Field
                  ref={cvvRef}
                  label="CVV"
                  value={card.cvv}
                  onChangeText={(value) => set('cvv', value.replace(/\D/g, '').slice(0, 4))}
                  keyboardType="number-pad"
                  autoComplete="cc-csc"
                  secureTextEntry
                  placeholder="000"
                  maxLength={4}
                  returnKeyType="go"
                  onSubmitEditing={pay}
                  editable={!busy}
                />
              </View>
            </View>
          </Card>

          {error ? <StatusMessage message={error} error /> : null}

          {busy ? (
            <View className="h-14 flex-row items-center justify-center gap-3 rounded-xl bg-solar-pale">
              <ActivityIndicator color={palette.blue} />
              <Text className="text-sm font-semibold text-solar-blue">{step.label}</Text>
            </View>
          ) : (
            <PrimaryButton label="Pagar" disabled={!canSubmit} onPress={pay} />
          )}

          <View className="flex-row items-center justify-center gap-2">
            <Icon name="lock" size={14} color={palette.muted} />
            <Text className="text-xs text-solar-muted">Pagamento processado pela Cielo. Não guardamos os dados do cartão.</Text>
          </View>
        </>
      )}
    </ScreenShell>
  );
}

function Row({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <View className="flex-row items-center justify-between gap-3">
      <Text className="text-sm text-solar-muted">{label}</Text>
      <Text className={`text-right ${strong ? 'text-lg font-extrabold text-solar-navy' : 'text-sm font-semibold text-solar-navy'}`}>{value}</Text>
    </View>
  );
}
