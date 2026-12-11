import { useEffect, useState } from 'react';
import { ActivityIndicator, Keyboard, Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';

import { DrawerHeader } from '@/components/drawer-header';
import { useAuth } from '@/features/auth/auth-context';
import { Card, ScreenShell, Field, PrimaryButton, StatusMessage } from '@/components/form';
import { formatDocument } from '@/utils/document';
import { formatCep, formatDate, formatPhone, isValidBirthDate, isValidEmail, onlyDigits } from '@/utils/masks';
import { Icon } from '@/components/icon';
import { palette } from '@/constants/palette';

import { fetchClient, updateClient } from '@/features/account/api';

type Form = {
  name: string;
  address: string;
  cep: string;
  uf: string;
  city: string;
  phone: string;
  email: string;
  birth: string;
};

/** Minha conta: mostra e altera os dados pessoais (GRP_CARREGA_CLIENTE / GRP_ALTERA_CLIENTE). */
export function AccountScreen() {
  const { session, signOut, updateClientName } = useAuth();
  const [form, setForm] = useState<Form | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');

  useEffect(() => {
    let cancelled = false;
    fetchClient().then((result) => {
      if (cancelled) return;
      if (!result.ok) {
        if (result.expired) signOut({ expired: true });
        else setError(result.message);
        return;
      }
      const data = result.data;
      setForm({
        name: data.nomeCliente,
        address: data.enderecoCliente,
        cep: formatCep(data.cepCliente),
        uf: data.ufCliente.toUpperCase(),
        city: data.cidadeCliente,
        phone: formatPhone(data.celularCliente),
        email: data.emailCliente,
        birth: formatDate(data.nascimentoCliente),
      });
    });
    return () => {
      cancelled = true;
    };
  }, [signOut]);

  function set<K extends keyof Form>(key: K, value: Form[K]) {
    setSaved('');
    setForm((current) => (current ? { ...current, [key]: value } : current));
  }

  const errors = form
    ? {
        cep: form.cep.length > 0 && onlyDigits(form.cep).length !== 8 ? 'Informe os 8 dígitos do CEP.' : undefined,
        phone: form.phone.length > 0 && onlyDigits(form.phone).length < 10 ? 'Informe o celular com DDD.' : undefined,
        email: form.email.length > 5 && !isValidEmail(form.email) ? 'Revise o e-mail digitado.' : undefined,
      }
    : {};

  const canSubmit =
    form !== null &&
    form.name.trim().length > 0 &&
    form.address.trim().length > 0 &&
    onlyDigits(form.cep).length === 8 &&
    form.city.trim().length > 0 &&
    form.uf.length === 2 &&
    onlyDigits(form.phone).length >= 10 &&
    isValidBirthDate(form.birth) &&
    isValidEmail(form.email);

  async function submit() {
    if (!form || !canSubmit || saving) return;
    Keyboard.dismiss();
    setSaving(true);
    setError('');
    setSaved('');
    const name = form.name.trim().replace(/\s+/g, ' ');
    const result = await updateClient({
      nomeCliente: name,
      enderecoCliente: form.address.trim(),
      cepCliente: Number(onlyDigits(form.cep)),
      cidadeCliente: form.city.trim(),
      ufCliente: form.uf,
      celularCliente: formatPhone(form.phone),
      emailCliente: form.email.trim().toLowerCase(),
      nascimentoCliente: Number(onlyDigits(form.birth)),
    });
    setSaving(false);
    if (!result.ok) {
      if (result.expired) signOut({ expired: true });
      else setError(result.message);
      return;
    }
    await updateClientName(name);
    setSaved(result.message || 'Dados alterados com sucesso.');
  }

  return (
    <ScreenShell header={<DrawerHeader />}>
      <View className="gap-1">
        <Text className="text-xs font-bold uppercase tracking-wider text-solar-orange">Minha conta</Text>
        <Text className="text-2xl font-extrabold text-solar-navy">Meus dados</Text>
        <Text className="text-sm leading-5 text-solar-muted">Confira seus dados e altere o que for preciso.</Text>
      </View>

      {!form && !error ? (
        <View className="items-center gap-3 py-16">
          <ActivityIndicator size="large" color={palette.blue} />
          <Text className="text-sm text-solar-muted">Carregando seus dados…</Text>
        </View>
      ) : null}

      {form ? (
        <>
          <Card className="gap-4">
            <Text className="text-base font-bold text-solar-navy">Dados pessoais</Text>
            <Field label="CPF ou CNPJ" value={formatDocument(session?.cpfcnpj ?? '')} editable={false} />
            <Field
              label="Nome completo"
              value={form.name}
              onChangeText={(value) => set('name', value)}
              autoCapitalize="words"
              autoComplete="name"
            />
            <Field
              label="Data de nascimento"
              value={form.birth}
              onChangeText={(value) => set('birth', formatDate(value))}
              keyboardType="number-pad"
              maxLength={10}
              placeholder="DD/MM/AAAA"
            />
          </Card>

          <Card className="gap-4">
            <Text className="text-base font-bold text-solar-navy">Contato</Text>
            <Field
              label="Celular"
              value={form.phone}
              onChangeText={(value) => set('phone', formatPhone(value))}
              keyboardType="phone-pad"
              autoComplete="tel"
              maxLength={15}
              placeholder="(51) 99999-9999"
              error={errors.phone}
            />
            <Field
              label="E-mail"
              value={form.email}
              onChangeText={(value) => set('email', value)}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              autoCorrect={false}
              error={errors.email}
            />
          </Card>

          <Card className="gap-4">
            <Text className="text-base font-bold text-solar-navy">Endereço</Text>
            <Field
              label="CEP"
              value={form.cep}
              onChangeText={(value) => set('cep', formatCep(value))}
              keyboardType="number-pad"
              maxLength={9}
              placeholder="00000-000"
              error={errors.cep}
            />
            <Field
              label="Endereço"
              value={form.address}
              onChangeText={(value) => set('address', value)}
              autoComplete="street-address"
            />
            <Field label="Cidade" value={form.city} onChangeText={(value) => set('city', value)} autoCorrect={false} />
            <Field
              label="UF"
              value={form.uf}
              onChangeText={(value) => set('uf', value.replace(/[^a-zA-Z]/g, '').toUpperCase())}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={2}
            />
          </Card>
        </>
      ) : null}

      {error ? <StatusMessage message={error} error /> : null}
      {saved ? <StatusMessage message={saved} /> : null}

      {form ? <PrimaryButton label="Salvar alterações" disabled={!canSubmit} loading={saving} onPress={submit} /> : null}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Alterar senha"
        onPress={() => router.navigate('/alterar-senha')}
        className="flex-row items-center gap-3 rounded-2xl border border-solar-line bg-solar-surface p-4 active:bg-solar-pale">
        <Icon name="lock" size={24} color={palette.blue} />
        <View className="flex-1">
          <Text className="text-sm font-bold text-solar-navy">Alterar senha</Text>
          <Text className="text-xs text-solar-muted">Troque a senha de acesso ao app.</Text>
        </View>
        <Icon name="chevron" size={20} color={palette.muted} />
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Dados do crediário"
        onPress={() => router.navigate('/crediario')}
        className="flex-row items-center gap-3 rounded-2xl border border-solar-line bg-solar-surface p-4 active:bg-solar-pale">
        <Icon name="wallet" size={24} color={palette.blue} />
        <View className="flex-1">
          <Text className="text-sm font-bold text-solar-navy">Dados do crediário</Text>
          <Text className="text-xs text-solar-muted">Complete seu cadastro para comprar no crediário.</Text>
        </View>
        <Icon name="chevron" size={20} color={palette.muted} />
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Exclusão de dados"
        onPress={() => router.navigate('/excluir-conta')}
        className="flex-row items-center gap-3 rounded-2xl border border-solar-line bg-solar-surface p-4 active:bg-solar-pale">
        <Icon name="close" size={24} color={palette.red} />
        <View className="flex-1">
          <Text className="text-sm font-bold text-solar-red">Exclusão de dados</Text>
          <Text className="text-xs text-solar-muted">Peça a exclusão dos seus dados pessoais.</Text>
        </View>
        <Icon name="chevron" size={20} color={palette.muted} />
      </Pressable>
    </ScreenShell>
  );
}
