import { useState } from 'react';
import { Keyboard, Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';

import { createClientPassword } from '@/features/auth/api';
import { Card, ScreenShell, Field, PrimaryButton, StatusMessage, SuccessCard, TextAction } from '@/components/form';
import { documentChars, documentError, formatDocument, isValidDocument } from '@/utils/document';
import { formatPhone, isValidEmail, isValidMobile, onlyDigits } from '@/utils/masks';
import { useDocumentParam } from '@/features/auth/use-document-param';

type Choice = 'client' | 'new';

/**
 * Primeiro acesso: quem já é cliente das lojas cria a senha pelo e-mail
 * (LOG_USU_CREATE_CLIENT_PASSWORD); quem ainda não é cliente vai para o cadastro. É o servidor
 * que diz se o CPF/CNPJ não tem cadastro ou já tem senha.
 */
export function FirstAccessScreen() {
  const [document, setDocument] = useState(useDocumentParam());
  const [choice, setChoice] = useState<Choice>('client');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState('');
  const [outcome, setOutcome] = useState<'notClient' | 'hasPassword' | null>(null);

  const chars = documentChars(document);
  const validDocument = isValidDocument(document);
  const canSubmit = validDocument && isValidEmail(email) && isValidMobile(phone);

  async function submit() {
    if (!canSubmit || loading) return;
    Keyboard.dismiss();
    setLoading(true);
    setError('');
    const result = await createClientPassword({
      cpfcnpj: chars,
      emailCliente: email.trim().toLowerCase(),
      celularCliente: onlyDigits(phone),
    });
    setLoading(false);
    if (result.ok) setSent(result.message || 'Enviamos para o seu e-mail um link para criar a senha.');
    else if (result.reason) setOutcome(result.reason);
    else setError(result.message);
  }

  return (
    <ScreenShell>
      <View className="gap-2 rounded-2xl bg-solar-pale p-4">
        <Text className="text-xs font-bold uppercase tracking-wider text-solar-blue">◉  Primeiro acesso</Text>
        <Text className="text-2xl font-extrabold text-solar-navy">Crie seu acesso</Text>
        <Text className="text-sm leading-6 text-solar-muted">
          Com ele você consulta carnês, paga faturas e acompanha seu cashback no Clube Solar.
        </Text>
      </View>

      {sent ? (
        <>
          <SuccessCard title="Verifique seu e-mail" message={sent} />
          <PrimaryButton label="Ir para o login" onPress={() => router.dismissTo('/login')} />
        </>
      ) : outcome === 'notClient' ? (
        <Card className="gap-4">
          <Text className="text-base font-bold text-solar-navy">Você ainda não tem cadastro</Text>
          <Text className="text-sm leading-5 text-solar-muted">
            Não encontramos {formatDocument(document)} nas Lojas Solar. Faça seu cadastro para ter seu acesso ao app.
          </Text>
          <PrimaryButton
            label="Quero me cadastrar agora"
            onPress={() =>
              router.push({
                pathname: '/cadastro',
                params: { cpfcnpj: chars, email: email.trim().toLowerCase(), celular: onlyDigits(phone) },
              })
            }
          />
          <TextAction label="Corrigir o CPF ou CNPJ" onPress={() => setOutcome(null)} />
          <TextAction label="Deixar para depois" onPress={() => router.dismissTo('/')} />
        </Card>
      ) : outcome === 'hasPassword' ? (
        <Card className="gap-4">
          <Text className="text-base font-bold text-solar-navy">Você já tem senha</Text>
          <Text className="text-sm leading-5 text-solar-muted">
            {formatDocument(document)} já tem uma senha no app. Se não lembra, crie uma nova pelo e-mail cadastrado.
          </Text>
          <PrimaryButton
            label="Recuperar minha senha"
            onPress={() => router.replace({ pathname: '/recuperar-senha', params: { cpfcnpj: chars } })}
          />
          <TextAction label="Entrar com minha senha" onPress={() => router.dismissTo('/login')} />
          <TextAction label="Corrigir o CPF ou CNPJ" onPress={() => setOutcome(null)} />
        </Card>
      ) : (
        <Card className="gap-4">
          <Field
            label="CPF ou CNPJ"
            value={document}
            onChangeText={(value) => setDocument(formatDocument(value))}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={18}
            placeholder="000.000.000-00"
            error={documentError(document)}
          />

          <View className="gap-2">
            <Text className="text-sm font-bold text-solar-navy">Você já compra nas Lojas Solar?</Text>
            <View className="flex-row gap-2">
              <ChoiceButton label="Já sou cliente" selected={choice === 'client'} onPress={() => setChoice('client')} />
              <ChoiceButton label="Ainda não sou" selected={choice === 'new'} onPress={() => setChoice('new')} />
            </View>
          </View>

          {choice === 'client' ? (
            <>
              <Field
                label="E-mail"
                value={email}
                onChangeText={(value) => {
                  setEmail(value);
                  setError('');
                }}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                autoCorrect={false}
                placeholder="seu@email.com"
                hint="Enviaremos o link para criar a senha neste e-mail."
                error={email.length > 5 && !isValidEmail(email) ? 'Revise o e-mail digitado.' : undefined}
              />
              <Field
                label="Celular"
                value={phone}
                onChangeText={(value) => {
                  setPhone(formatPhone(value));
                  setError('');
                }}
                keyboardType="phone-pad"
                autoComplete="tel"
                maxLength={15}
                placeholder="(51) 99999-9999"
                error={onlyDigits(phone).length === 11 && !isValidMobile(phone) ? 'Revise o celular digitado.' : undefined}
              />
              <PrimaryButton label="Criar minha senha" disabled={!canSubmit} loading={loading} onPress={submit} />
            </>
          ) : (
            <>
              <Text className="text-sm leading-5 text-solar-muted">
                Faça seu cadastro com alguns dados pessoais para criar seu acesso ao app.
              </Text>
              <PrimaryButton
                label="Fazer meu cadastro"
                // O formulário também pede o CPF/CNPJ: não precisa estar preenchido aqui.
                onPress={() => router.push({ pathname: '/cadastro', params: { cpfcnpj: chars } })}
              />
            </>
          )}
        </Card>
      )}

      {error ? <StatusMessage message={error} error /> : null}

      <View className="items-center">
        <TextAction label="Precisa de ajuda? Fale conosco" onPress={() => router.dismissTo('/contato')} />
      </View>
    </ScreenShell>
  );
}

function ChoiceButton({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={onPress}
      className={`h-12 flex-1 items-center justify-center rounded-xl border-[1.5px] ${
        selected ? 'border-solar-blue bg-solar-blue' : 'border-solar-line bg-white active:bg-solar-pale'
      }`}>
      <Text className={`text-sm font-bold ${selected ? 'text-white' : 'text-solar-navy'}`}>{label}</Text>
    </Pressable>
  );
}
