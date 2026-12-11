import { useCallback, useState } from 'react';
import { Keyboard, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';

import { AppHeader, HeaderIconButton } from '@/components/app-header';
import { Card, Field, PrimaryButton, ScreenShell, StatusMessage, SuccessCard, TextAction } from '@/components/form';
import { changePassword } from '@/features/auth/api';
import { useAuth } from '@/features/auth/auth-context';
import { isValidPassword, PASSWORD_MAX, PASSWORD_MIN } from '@/features/auth/password';

/** Troca de senha do cliente logado (LOG_USU_CHANGE_CLIENT_PASSWORD). */
export function ChangePasswordScreen() {
  const { signOut } = useAuth();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');

  const errors = {
    next:
      next.length > 0 && !isValidPassword(next)
        ? `A senha deve ter de ${PASSWORD_MIN} a ${PASSWORD_MAX} caracteres.`
        : next.length > 0 && next === current
          ? 'A nova senha precisa ser diferente da atual.'
          : undefined,
    confirm: confirm.length > 0 && confirm !== next ? 'As senhas não conferem.' : undefined,
  };
  const canSubmit = current.length > 0 && isValidPassword(next) && next !== current && confirm === next;

  // A tela continua montada no menu lateral: ao sair dela, as senhas digitadas são apagadas.
  useFocusEffect(
    useCallback(
      () => () => {
        setCurrent('');
        setNext('');
        setConfirm('');
        setShow(false);
        setError('');
        setDone('');
      },
      [],
    ),
  );

  function edit(setter: (value: string) => void) {
    return (value: string) => {
      setter(value);
      setError('');
    };
  }

  async function submit() {
    if (!canSubmit || saving) return;
    Keyboard.dismiss();
    setSaving(true);
    setError('');
    const result = await changePassword(current, next);
    setSaving(false);
    if (!result.ok) {
      if (result.expired) signOut({ expired: true });
      else setError(result.message);
      return;
    }
    setDone(result.message || 'Senha alterada com sucesso.');
  }

  const secure = !show;

  return (
    <ScreenShell
      header={<AppHeader left={<HeaderIconButton icon="back" label="Voltar" onPress={() => router.navigate('/conta')} />} />}>
      <View className="gap-1">
        <Text className="text-xs font-bold uppercase tracking-wider text-solar-orange">Minha conta</Text>
        <Text className="text-2xl font-extrabold text-solar-navy">Alterar senha</Text>
        <Text className="text-sm leading-5 text-solar-muted">
          Informe a senha atual e escolha uma nova, de {PASSWORD_MIN} a {PASSWORD_MAX} caracteres.
        </Text>
      </View>

      {done ? (
        <>
          <SuccessCard title="Senha alterada" message={`${done} Use a nova senha no próximo acesso.`} />
          <PrimaryButton label="Voltar para minha conta" onPress={() => router.navigate('/conta')} />
        </>
      ) : (
        <>
          <Card className="gap-4">
            <Field
              label="Senha atual"
              value={current}
              onChangeText={edit(setCurrent)}
              secureTextEntry={secure}
              autoComplete="current-password"
              maxLength={PASSWORD_MAX}
            />
            <Field
              label="Nova senha"
              value={next}
              onChangeText={edit(setNext)}
              secureTextEntry={secure}
              autoComplete="new-password"
              maxLength={PASSWORD_MAX}
              error={errors.next}
            />
            <Field
              label="Confirme a nova senha"
              value={confirm}
              onChangeText={edit(setConfirm)}
              secureTextEntry={secure}
              autoComplete="new-password"
              maxLength={PASSWORD_MAX}
              returnKeyType="go"
              onSubmitEditing={submit}
              error={errors.confirm}
            />
            <View className="flex-row">
              <TextAction label={show ? 'Ocultar senhas' : 'Mostrar senhas'} onPress={() => setShow(!show)} />
            </View>
          </Card>

          {error ? <StatusMessage message={error} error /> : null}

          <PrimaryButton label="Alterar senha" disabled={!canSubmit} loading={saving} onPress={submit} />
        </>
      )}
    </ScreenShell>
  );
}
