import { useCallback, useEffect, useState } from 'react';
import { Alert, Keyboard, Pressable, Text, TextInput, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';

import { Card, Field, PrimaryButton, ScreenShell, StatusMessage } from '@/components/form';
import { Icon } from '@/components/icon';
import { palette } from '@/constants/palette';
import { fetchClient } from '@/features/account/api';
import { useAuth } from '@/features/auth/auth-context';
import { requestDataDeletion } from '@/features/privacy/data-deletion';
import { formatPhone, isValidEmail, isValidMobile } from '@/utils/masks';

const REASON_MIN = 20;
const REASON_MAX = 500;

/**
 * Pedido de exclusão de dados (LGPD), como no app da loja: o cliente conta o motivo e confirma
 * o contato; o pedido vai para análise e a equipe retorna por e-mail ou telefone.
 */
export function DataDeletionScreen() {
  const { signOut } = useAuth();
  const [reason, setReason] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  // E-mail informado no pedido enviado: mostra a tela de "em análise".
  const [sentTo, setSentTo] = useState('');

  // Contato já cadastrado: o cliente só confere. Se a carga falhar, ele digita.
  useEffect(() => {
    let cancelled = false;
    fetchClient().then((result) => {
      if (cancelled || !result.ok) return;
      setEmail((current) => current || result.data.emailCliente);
      setPhone((current) => current || formatPhone(result.data.celularCliente));
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // A tela continua montada no menu lateral: ao sair dela, o pedido não enviado é descartado.
  useFocusEffect(
    useCallback(
      () => () => {
        setReason('');
        setError('');
      },
      [],
    ),
  );

  const reasonLength = reason.trim().length;
  const errors = {
    reason: reason && reasonLength < REASON_MIN ? `Deve ter no mínimo ${REASON_MIN} caracteres.` : undefined,
    email: email && !isValidEmail(email.trim()) ? 'Digite um e-mail válido.' : undefined,
    phone: phone && !isValidMobile(phone) ? 'Informe o celular com DDD.' : undefined,
  };
  const canSubmit = reasonLength >= REASON_MIN && isValidEmail(email.trim()) && isValidMobile(phone);

  function edit(setter: (value: string) => void) {
    return (value: string) => {
      setter(value);
      setError('');
    };
  }

  function confirm() {
    if (!canSubmit || sending) return;
    Keyboard.dismiss();
    Alert.alert('Exclusão de dados', 'Seu pedido será enviado para análise e nossa equipe retornará com a resposta.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Enviar', onPress: submit },
    ]);
  }

  async function submit() {
    setSending(true);
    setError('');
    const result = await requestDataDeletion({ reason, email, phone });
    setSending(false);
    if (!result.ok) {
      if (result.expired) signOut({ expired: true });
      else setError(result.message);
      return;
    }
    setSentTo(email.trim());
  }

  if (sentTo) {
    return (
      <ScreenShell>
        <View className="items-center gap-4 rounded-2xl border border-solar-line bg-solar-surface p-6">
          <View className="rounded-full bg-solar-pale p-4">
            <Icon name="shield" size={32} color={palette.blue} />
          </View>
          <Text className="text-center text-xl font-extrabold text-solar-navy">Pedido em análise</Text>
          <Text className="text-center text-sm leading-5 text-solar-muted">
            Recebemos o seu pedido de exclusão de dados. Nossa equipe vai analisá-lo e retornar com a resposta.
          </Text>
          <View className="w-full rounded-xl bg-solar-pale p-4">
            <Text className="text-center text-sm leading-5 text-solar-navy">
              Aguarde nosso contato por e-mail ou telefone para dar continuidade ao processo.
            </Text>
          </View>
          <Text className="text-center text-sm text-solar-muted">
            E-mail para contato: <Text className="font-bold text-solar-navy">{sentTo}</Text>
          </Text>
        </View>
        <PrimaryButton
          label="Continuar"
          onPress={() => {
            setSentTo('');
            router.navigate('/conta');
          }}
        />
      </ScreenShell>
    );
  }

  return (
    // Volta para onde o cliente veio (privacidade ou minha conta).
    <ScreenShell>
      <View className="gap-1">
        <Text className="text-xs font-bold uppercase tracking-wider text-solar-orange">Privacidade & LGPD</Text>
        <Text className="text-2xl font-extrabold text-solar-navy">Exclusão de dados</Text>
        <Text className="text-sm leading-5 text-solar-muted">
          Preencha o formulário abaixo. Seu pedido será enviado para análise e nossa equipe retornará com a resposta
          por e-mail ou telefone.
        </Text>
      </View>

      <Card className="gap-4">
        <View className="gap-1.5">
          <Text className="text-sm font-bold text-solar-navy">Conte-nos o motivo</Text>
          <TextInput
            accessibilityLabel="Conte-nos o motivo"
            value={reason}
            onChangeText={edit(setReason)}
            multiline
            maxLength={REASON_MAX}
            textAlignVertical="top"
            placeholder="Por que você quer excluir seus dados?"
            placeholderTextColor="#94A3B8"
            className={`min-h-32 rounded-xl bg-solar-pale px-4 py-3 text-base text-solar-navy ${errors.reason ? 'border border-solar-red' : ''}`}
          />
          <Text className={`text-xs ${errors.reason ? 'text-solar-red' : 'text-solar-muted'}`}>
            {errors.reason ?? `${reason.length}/${REASON_MAX}`}
          </Text>
        </View>
        <Field
          label="E-mail"
          value={email}
          onChangeText={edit(setEmail)}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          autoCorrect={false}
          error={errors.email}
        />
        <Field
          label="Celular"
          value={phone}
          onChangeText={(value) => edit(setPhone)(formatPhone(value))}
          keyboardType="phone-pad"
          autoComplete="tel"
          maxLength={15}
          error={errors.phone}
        />
      </Card>

      {error ? <StatusMessage message={error} error /> : null}

      <PrimaryButton label="Enviar pedido" disabled={!canSubmit} loading={sending} onPress={confirm} />

      <Pressable
        accessibilityRole="button"
        onPress={() => router.navigate('/contato')}
        className="flex-row items-center gap-3 rounded-2xl border border-solar-line bg-solar-surface p-4 active:opacity-80">
        <Icon name="support" size={24} color={palette.blue} />
        <View className="flex-1">
          <Text className="text-sm font-bold text-solar-navy">Dúvidas sobre seus dados?</Text>
          <Text className="text-xs text-solar-muted">Fale com o nosso atendimento.</Text>
        </View>
        <Icon name="chevron" size={20} color={palette.muted} />
      </Pressable>
    </ScreenShell>
  );
}
