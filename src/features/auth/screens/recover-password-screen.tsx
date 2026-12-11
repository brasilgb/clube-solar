import { useState } from 'react';
import { Keyboard, Text, View } from 'react-native';
import { router } from 'expo-router';

import { recoverPassword, type RecoverResult } from '@/features/auth/api';
import { Card, ScreenShell, Field, PrimaryButton, StatusMessage, SuccessCard, TextAction } from '@/components/form';
import { documentChars, documentError, formatDocument, isValidDocument } from '@/utils/document';
import { useDocumentParam } from '@/features/auth/use-document-param';

export function RecoverPasswordScreen() {
  const [document, setDocument] = useState(useDocumentParam());
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<RecoverResult | null>(null);

  const chars = documentChars(document);
  const valid = isValidDocument(document);

  async function submit() {
    if (!valid || loading) return;
    Keyboard.dismiss();
    setLoading(true);
    setResult(null);
    setResult(await recoverPassword(chars));
    setLoading(false);
  }

  return (
    <ScreenShell>
      <View className="gap-2 rounded-2xl bg-solar-pale p-4">
        <Text className="text-xs font-bold uppercase tracking-wider text-solar-blue">◉  Recuperar acesso</Text>
        <Text className="text-2xl font-extrabold text-solar-navy">Esqueci minha senha</Text>
        <Text className="text-sm leading-6 text-solar-muted">
          Informe seu CPF ou CNPJ. Enviaremos para o e-mail cadastrado um link para criar uma nova senha.
        </Text>
      </View>

      {result?.kind === 'sent' ? (
        <>
          <SuccessCard
            title="Link enviado"
            message={result.message || `Enviamos o link para ${result.email}.`}
          />
          <PrimaryButton label="Voltar para o login" onPress={() => router.back()} />
        </>
      ) : (
        <Card className="gap-4">
          <Field
            label="CPF ou CNPJ"
            value={document}
            onChangeText={(value) => {
              setDocument(formatDocument(value));
              setResult(null);
            }}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={18}
            placeholder="000.000.000-00"
            returnKeyType="send"
            onSubmitEditing={submit}
            error={documentError(document)}
          />
          <PrimaryButton label="Enviar link" disabled={!valid} loading={loading} onPress={submit} />
        </Card>
      )}

      {result?.kind === 'error' ? <StatusMessage message={result.message} error /> : null}

      {result?.kind === 'noPassword' ? (
        <Card className="gap-3">
          <Text className="text-base font-bold text-solar-navy">Você ainda não tem senha no app</Text>
          <Text className="text-sm leading-5 text-solar-muted">
            Faça o primeiro acesso para criar sua senha. Se ainda não é cliente Lojas Solar, você poderá se cadastrar.
          </Text>
          <PrimaryButton
            label="Fazer primeiro acesso"
            onPress={() => router.replace({ pathname: '/primeiro-acesso', params: { cpfcnpj: chars } })}
          />
        </Card>
      ) : null}

      <View className="items-center">
        <TextAction label="Precisa de ajuda? Fale conosco" onPress={() => router.dismissTo('/contato')} />
      </View>
    </ScreenShell>
  );
}
