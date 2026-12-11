import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, Share, Text, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import QRCode from 'react-native-qrcode-svg';

import { AppHeader, HeaderIconButton } from '@/components/app-header';
import { Card, PrimaryButton, ScreenShell, StatusMessage, SuccessCard, TextAction } from '@/components/form';
import { Icon } from '@/components/icon';
import { palette } from '@/constants/palette';
import { useAuth } from '@/features/auth/auth-context';
import { formatBRL } from '@/utils/format';

import { decodeSelection, fetchOpenInstallments, type SelectedInstallment } from '@/features/installments/api';
import { createPixOrder, issuePix, PIX_LIFETIME_SECONDS, updateOrder } from '@/features/payment/api';

/** De quanto em quanto tempo confere se o banco já confirmou o pagamento. */
const CHECK_INTERVAL_MS = 15000;

type Step =
  | { name: 'loading'; label: string }
  | { name: 'error'; message: string }
  | { name: 'ready'; copyPaste: string; amountCents: number; expiresAt: number }
  | { name: 'paid'; amountCents: number };

/** As parcelas pagas somem da lista de abertas. */
async function allPaid(items: SelectedInstallment[]): Promise<boolean> {
  const result = await fetchOpenInstallments();
  if (!result.ok) return false;
  const open = new Set(result.data.map((item) => `${item.carne}-${item.label}`));
  return items.every((item) => !open.has(`${item.carne}-${item.label}`));
}

function remaining(expiresAt: number, now: number): string {
  const seconds = Math.max(0, Math.round((expiresAt - now) / 1000));
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, '0')}`;
}

/** Pagamento das parcelas escolhidas por PIX: QR code, copia e cola e confirmação automática. */
export function PixPaymentScreen() {
  const { signOut } = useAuth();
  const { parcelas } = useLocalSearchParams<{ parcelas?: string }>();
  const items = useMemo(() => decodeSelection(parcelas), [parcelas]);
  const [step, setStep] = useState<Step>({ name: 'loading', label: 'Gerando o PIX…' });
  const [copied, setCopied] = useState(false);
  const [checking, setChecking] = useState(false);
  const [notice, setNotice] = useState('');
  const [now, setNow] = useState(() => Date.now());
  // "Gerar novo código" (depois de um erro ou do código expirar) refaz a emissão para a mesma seleção.
  const [attempt, setAttempt] = useState(0);
  // Um PIX por seleção e tentativa: voltar a esta tela não cria outra ordem para as mesmas parcelas.
  const issuedFor = useRef<string | null>(null);

  useEffect(() => {
    const key = `${attempt}:${parcelas}`;
    if (!parcelas || items.length === 0 || issuedFor.current === key) return;
    issuedFor.current = key;
    let cancelled = false;
    (async () => {
      // A tela continua montada no menu lateral: sem isto, o código da seleção anterior ficaria à vista.
      setStep({ name: 'loading', label: 'Gerando o PIX…' });
      setNotice('');
      setCopied(false);
      const order = await createPixOrder(items);
      if (cancelled) return;
      if (!order.ok) {
        if (order.expired) signOut({ expired: true });
        else setStep({ name: 'error', message: order.message });
        return;
      }
      setStep({ name: 'loading', label: 'Pedindo o código ao banco…' });
      const pix = await issuePix(order.data.number);
      if (cancelled) return;
      if (!pix.ok) {
        // Sem código, a ordem não serve: libera as parcelas para uma nova tentativa.
        await updateOrder(order.data.number, { approved: false, paymentId: '' });
        if (cancelled) return;
        if (pix.expired) signOut({ expired: true });
        else setStep({ name: 'error', message: pix.message });
        return;
      }
      setStep({
        name: 'ready',
        copyPaste: pix.data.copyPaste,
        amountCents: order.data.amountCents,
        expiresAt: Date.now() + PIX_LIFETIME_SECONDS * 1000,
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [parcelas, items, attempt, signOut]);

  const check = useCallback(
    async (manual: boolean) => {
      if (step.name !== 'ready') return;
      if (manual) {
        setChecking(true);
        setNotice('');
      }
      const paid = await allPaid(items);
      if (manual) setChecking(false);
      if (paid) setStep({ name: 'paid', amountCents: step.amountCents });
      else if (manual) setNotice('Ainda não recebemos a confirmação do banco. Ela costuma chegar em poucos segundos depois do pagamento.');
    },
    [items, step],
  );

  const expired = step.name === 'ready' && now >= step.expiresAt;

  // Com o código válido e a tela à vista: relógio da validade e conferência automática do pagamento.
  // Fora da tela (ela continua montada no menu lateral) ou com o código expirado, nada fica rodando.
  useFocusEffect(
    useCallback(() => {
      if (step.name !== 'ready' || expired) return;
      setNow(Date.now());
      const clock = setInterval(() => setNow(Date.now()), 1000);
      const poll = setInterval(() => check(false), CHECK_INTERVAL_MS);
      return () => {
        clearInterval(clock);
        clearInterval(poll);
      };
    }, [step.name, expired, check]),
  );

  async function copy(code: string) {
    await Clipboard.setStringAsync(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  }

  function share(code: string) {
    Share.share({ message: code }).catch((error) => console.log('Erro ao compartilhar o PIX:', error));
  }

  const backToInstallments = () => router.navigate('/carne');
  const retry = () => setAttempt((value) => value + 1);

  return (
    <ScreenShell header={<AppHeader left={<HeaderIconButton icon="back" label="Voltar" onPress={backToInstallments} />} />}>
      <View className="gap-1">
        <Text className="text-xs font-bold uppercase tracking-wider text-solar-orange">Pagamento</Text>
        <Text className="text-2xl font-extrabold text-solar-navy">PIX</Text>
      </View>

      {items.length === 0 ? (
        <>
          <StatusMessage message="Nenhuma parcela escolhida. Volte ao carnê e escolha as parcelas que quer pagar." error />
          <PrimaryButton label="Ir para o carnê" onPress={backToInstallments} />
        </>
      ) : step.name === 'loading' ? (
        <View className="items-center gap-3 py-16">
          <ActivityIndicator size="large" color={palette.blue} />
          <Text className="text-sm text-solar-muted">{step.label}</Text>
        </View>
      ) : step.name === 'error' ? (
        <>
          <StatusMessage message={step.message} error />
          <PrimaryButton label="Tentar de novo" onPress={retry} />
          <TextAction label="Voltar ao carnê" onPress={backToInstallments} />
        </>
      ) : step.name === 'paid' ? (
        <>
          <SuccessCard title="Pagamento recebido" message={`Recebemos o PIX de ${formatBRL(step.amountCents)}. As parcelas já foram baixadas no carnê.`} />
          <PrimaryButton label="Voltar ao carnê" onPress={backToInstallments} />
        </>
      ) : (
        <>
          <View className="items-center gap-1 rounded-2xl bg-solar-blue p-5">
            <Text className="text-xs text-white/75">
              Valor de {items.length} {items.length === 1 ? 'parcela' : 'parcelas'}
            </Text>
            <Text className="text-3xl font-extrabold text-white">{formatBRL(step.amountCents)}</Text>
            <Text className={`text-xs font-semibold ${expired ? 'text-red-200' : 'text-solar-gold'}`}>
              {expired ? 'Código expirado' : `Expira em ${remaining(step.expiresAt, now)}`}
            </Text>
          </View>

          {expired ? (
            <>
              <StatusMessage message="O código PIX expirou. Gere um novo código para pagar estas parcelas." error />
              <PrimaryButton label="Gerar novo código" onPress={retry} />
              <TextAction label="Voltar ao carnê" onPress={backToInstallments} />
            </>
          ) : (
            <>
              <Card className="items-center gap-4">
                <Text className="text-center text-sm text-solar-muted">
                  Abra o app do seu banco, escolha pagar com PIX e leia o QR code ou cole o código.
                </Text>
                <View className="rounded-2xl bg-white p-3">
                  <QRCode value={step.copyPaste} size={200} />
                </View>
                <Text selectable numberOfLines={3} className="text-center font-mono text-[11px] text-solar-muted">
                  {step.copyPaste}
                </Text>
              </Card>

              <PrimaryButton label={copied ? 'Código copiado!' : 'Copiar código PIX'} onPress={() => copy(step.copyPaste)} />
              <Pressable
                accessibilityRole="button"
                onPress={() => share(step.copyPaste)}
                className="h-12 flex-row items-center justify-center gap-2 rounded-xl border border-solar-line bg-solar-surface active:bg-solar-pale">
                <Icon name="chat" size={18} color={palette.blue} />
                <Text className="text-sm font-bold text-solar-blue">Compartilhar código</Text>
              </Pressable>

              <View className="flex-row items-center justify-center gap-2">
                <ActivityIndicator size="small" color={palette.muted} />
                <Text className="text-xs text-solar-muted">Aguardando a confirmação do banco…</Text>
              </View>
              {notice ? <StatusMessage message={notice} /> : null}
              <View className="items-center">
                {checking ? <ActivityIndicator color={palette.blue} /> : <TextAction label="Já paguei" onPress={() => check(true)} />}
              </View>
            </>
          )}
        </>
      )}
    </ScreenShell>
  );
}
