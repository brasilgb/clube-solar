import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { Keyboard, Pressable, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';

import { type Result, SESSION_EXPIRED } from '@/features/auth/api';
import { useAuth } from '@/features/auth/auth-context';
import { hasBiometricReader } from '@/features/auth/biometrics';
import { isValidPassword, PASSWORD_MAX, PASSWORD_MIN } from '@/features/auth/password';

import { Card, ScreenShell, PrimaryButton, SectionDivider, StatusMessage, TextAction, TrustFooter } from '@/components/form';
import { documentChars, documentKind, expectedLength, formatDocument, isValidDocument } from '@/utils/document';

function documentFeedback(value: string): { text: string; tone: 'muted' | 'ok' | 'error' } {
  const chars = documentChars(value);
  const kind = documentKind(value);
  const label = kind === 'cpf' ? 'CPF' : 'CNPJ';
  if (chars.length === 0) return { text: 'Digite os 11 números do CPF ou os 14 caracteres do CNPJ', tone: 'muted' };
  // 11 números pode ser um CPF completo ou o começo de um CNPJ.
  if (chars.length < expectedLength(kind)) {
    return { text: `Faltam ${expectedLength(kind) - chars.length} ${kind === 'cpf' ? 'dígitos' : 'caracteres'} do ${label}`, tone: 'muted' };
  }
  return isValidDocument(value)
    ? { text: `${label} válido`, tone: 'ok' }
    : { text: `Por favor, revise o número do ${label} digitado`, tone: 'error' };
}

const FEEDBACK_COLOR = { muted: 'text-solar-muted', ok: 'text-solar-green', error: 'text-solar-red' } as const;

export function LoginScreen() {
  const [document, setDocument] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [keepSignedIn, setKeepSignedIn] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState(false);
  // Login recusado: oferece os caminhos de quem não tem senha ou cadastro.
  const [refused, setRefused] = useState(false);
  const [loading, setLoading] = useState(false);
  const { signIn, signInWithBiometrics, sessionExpired } = useAuth();
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);
  // O acesso por biometria só aparece em aparelho com leitor de digital ou de rosto.
  const [biometricReader, setBiometricReader] = useState(false);

  useEffect(() => {
    let cancelled = false;
    hasBiometricReader().then((available) => {
      if (!cancelled) setBiometricReader(available);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const chars = documentChars(document);
  const validDocument = isValidDocument(document);
  const validPassword = isValidPassword(password);
  const feedback = documentFeedback(document);
  const canSubmit = validDocument && validPassword;

  function notice(text: string, isError = false) {
    setMessage(text);
    setError(isError);
    setRefused(false);
  }

  // Uma falha inesperada (ex.: o armazenamento seguro do aparelho) não pode deixar o botão girando.
  async function attempt(enter: () => Promise<Result>): Promise<Result> {
    try {
      return await enter();
    } catch (error) {
      console.log('Erro inesperado ao entrar:', error);
      return { ok: false, message: 'Não foi possível entrar agora. Tente novamente.' };
    } finally {
      setLoading(false);
    }
  }

  async function submit() {
    if (!canSubmit || loading) return;
    Keyboard.dismiss();
    setLoading(true);
    notice('');
    const result = await attempt(() => signIn(chars, password, keepSignedIn));
    if (!result.ok) {
      notice(result.message, true);
      setRefused(result.refused === true);
      return;
    }
    // O início já virou a home do cliente por baixo; fecha as telas de entrada até ele.
    router.dismissTo('/');
  }

  async function enterWithBiometrics() {
    if (loading) return;
    Keyboard.dismiss();
    setLoading(true);
    notice('');
    const result = await attempt(() => signInWithBiometrics(keepSignedIn));
    if (!result.ok) {
      notice(result.message, true);
      return;
    }
    router.dismissTo('/');
  }

  // Leva o documento digitado para a próxima tela, se já estiver completo.
  const documentParam = validDocument ? { cpfcnpj: chars } : undefined;

  return (
    <ScreenShell>
      {sessionExpired && !message ? <StatusMessage message={SESSION_EXPIRED} error /> : null}
      <View className="gap-2 rounded-2xl bg-solar-pale p-4">
        <Text className="text-xs font-bold uppercase tracking-wider text-solar-blue">◉  Identificação segura</Text>
        <Text className="text-2xl font-extrabold text-solar-navy">Acesse sua conta</Text>
        <Text className="text-sm leading-6 text-solar-muted">
          Informe seu CPF ou CNPJ e sua senha para consultar carnês, limite de crediário e cashback do Clube Solar.
        </Text>
      </View>

      <Card className="gap-4">
        <View className="gap-2">
          <View className="flex-row items-center justify-between gap-2">
            <Text className="text-sm font-bold text-solar-navy">CPF ou CNPJ</Text>
            <TextAction label="Dúvidas?" onPress={() => setShowHelp(!showHelp)} />
          </View>
          <View className="h-14 flex-row items-center rounded-xl bg-solar-pale px-4">
            <Text className="mr-3 text-lg text-solar-blue">◎</Text>
            <TextInput
              accessibilityLabel="CPF ou CNPJ"
              autoComplete="off"
              autoCapitalize="characters"
              autoCorrect={false}
              spellCheck={false}
              maxLength={18}
              placeholder="000.000.000-00"
              placeholderTextColor="#94A3B8"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => passwordRef.current?.focus()}
              value={document}
              onChangeText={(value) => {
                setDocument(formatDocument(value));
                notice('');
              }}
              className="h-full flex-1 text-lg font-semibold tracking-wider text-solar-navy"
            />
            {chars.length > 0 && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Limpar CPF ou CNPJ"
                onPress={() => setDocument('')}
                className="h-10 w-10 items-center justify-center">
                <Text className="text-xl text-solar-muted">×</Text>
              </Pressable>
            )}
          </View>
          <Text className={`text-xs ${FEEDBACK_COLOR[feedback.tone]}`}>{feedback.text}</Text>
          {showHelp && (
            <View className="rounded-xl bg-solar-pale p-3">
              <Text className="text-sm leading-5 text-solar-navy">
                Use o CPF se a conta é sua, ou o CNPJ se a conta é da sua empresa (o CNPJ pode ter letras e números). Com ele você consulta carnês, emite a 2ª
                via de boletos, confere o cashback e acompanha entregas.
              </Text>
            </View>
          )}
        </View>

        <View className="gap-2">
          <Text className="text-sm font-bold text-solar-navy">Senha</Text>
          <View className="h-14 flex-row items-center rounded-xl bg-solar-pale px-4">
            <Text className="mr-3 text-lg text-solar-blue">●</Text>
            <TextInput
              ref={passwordRef}
              accessibilityLabel="Senha"
              autoComplete="current-password"
              secureTextEntry={!showPassword}
              placeholder={`De ${PASSWORD_MIN} a ${PASSWORD_MAX} caracteres`}
              placeholderTextColor="#94A3B8"
              maxLength={PASSWORD_MAX}
              returnKeyType="go"
              onSubmitEditing={submit}
              value={password}
              onChangeText={(value) => {
                setPassword(value);
                notice('');
              }}
              className="h-full flex-1 text-base text-solar-navy"
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
              onPress={() => setShowPassword(!showPassword)}
              className="h-11 items-center justify-center px-2">
              <Text className="text-sm font-semibold text-solar-blue">{showPassword ? 'Ocultar' : 'Mostrar'}</Text>
            </Pressable>
          </View>
          {password.length > 0 && !validPassword && (
            <Text className="text-xs text-solar-red">
              A senha deve ter de {PASSWORD_MIN} a {PASSWORD_MAX} caracteres.
            </Text>
          )}
          <View className="flex-row flex-wrap items-center justify-between gap-x-3">
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: keepSignedIn }}
              accessibilityLabel="Continuar logado"
              onPress={() => setKeepSignedIn(!keepSignedIn)}
              className="min-h-11 flex-row items-center gap-2 active:opacity-70">
              <View
                className={`h-6 w-6 items-center justify-center rounded-md border-2 ${keepSignedIn ? 'border-solar-blue bg-solar-blue' : 'border-solar-muted bg-white'}`}>
                {keepSignedIn ? <Text className="text-sm font-bold leading-4 text-white">✓</Text> : null}
              </View>
              <Text className="text-sm font-semibold text-solar-navy">Continuar logado</Text>
            </Pressable>
            <TextAction
              label="Esqueci minha senha"
              onPress={() => router.push({ pathname: '/recuperar-senha', params: documentParam })}
            />
          </View>
        </View>

        <PrimaryButton label="Entrar" disabled={!canSubmit} loading={loading} onPress={submit} />
        <View className="flex-row justify-center gap-4">
          <Text className="text-xs text-solar-muted">● Dados protegidos</Text>
          <Text className="text-xs text-solar-muted">● Lojas Solar</Text>
        </View>
      </Card>

      {message ? <StatusMessage message={message} error={error} /> : null}

      {refused ? (
        <Card className="gap-3">
          <Text className="text-base font-bold text-solar-navy">Não conseguiu entrar?</Text>
          <Text className="text-sm leading-5 text-solar-muted">
            Se você ainda não criou sua senha ou não tem cadastro, continue por aqui. Vamos verificar seu {documentKind(document) === 'cpf' ? 'CPF' : 'CNPJ'}.
          </Text>
          <PrimaryButton
            label="Criar senha ou cadastro"
            onPress={() => router.push({ pathname: '/primeiro-acesso', params: documentParam })}
          />
          <TextAction
            label="Já tenho senha, mas esqueci"
            onPress={() => router.push({ pathname: '/recuperar-senha', params: documentParam })}
          />
        </Card>
      ) : null}

      {biometricReader ? (
        <>
          <SectionDivider label="ou acesse rápido" />
          <Pressable
            accessibilityRole="button"
            disabled={loading}
            onPress={enterWithBiometrics}
            className="flex-row items-center gap-3 rounded-xl border border-solar-line bg-white p-4 active:bg-solar-pale">
            <View className="h-12 w-12 items-center justify-center rounded-xl bg-solar-pale">
              <Text className="text-2xl text-solar-blue">◎</Text>
            </View>
            <View className="flex-1">
              <Text className="text-sm font-bold text-solar-blue">Entrar com Biometria ou Face ID</Text>
              <Text className="text-xs text-solar-muted">Acesso rápido e seguro</Text>
            </View>
            <Text className="text-xl text-solar-blue">›</Text>
          </Pressable>
        </>
      ) : null}

      <Card className="gap-2 bg-solar-pale">
        <Text className="text-sm font-semibold text-solar-navy">Seus dados estão protegidos</Text>
        <Text className="text-xs leading-5 text-solar-muted">
          Tratamos suas informações de acordo com a LGPD e a política de privacidade das Lojas Solar.
        </Text>
      </Card>
      <View className="items-center">
        <Text className="text-sm text-solar-muted">Ainda não possui conta?</Text>
        <TextAction
          label="Cadastre-se"
          onPress={() => router.push({ pathname: '/cadastro', params: documentParam })}
        />
        <TextAction
          label="Já é cliente das lojas? Primeiro acesso"
          onPress={() => router.push({ pathname: '/primeiro-acesso', params: documentParam })}
        />
        <TextAction
          label="Precisa de ajuda? Fale conosco"
          onPress={() => router.dismissTo('/contato')}
        />
      </View>
      <TrustFooter />
    </ScreenShell>
  );
}
