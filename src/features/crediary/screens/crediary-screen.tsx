import { useEffect, useState } from 'react';
import { ActivityIndicator, Keyboard, Text, View } from 'react-native';
import { router } from 'expo-router';

import { DrawerHeader } from '@/components/drawer-header';
import { useAuth } from '@/features/auth/auth-context';
import { Card, ScreenShell, Field, PrimaryButton, StatusMessage } from '@/components/form';
import { formatDocument, isValidCpf } from '@/utils/document';
import { formatMoney, onlyDigits } from '@/utils/masks';
import { palette } from '@/constants/palette';

import { fetchClient } from '@/features/account/api';
import { type CrediaryInput, type CrediaryOptions, fetchCrediaryOptions, saveCrediary } from '@/features/crediary/api';
import { OptionPicker } from '@/components/option-picker';

const GENDERS = ['Masculino', 'Feminino'];
const NO_OPTIONS: CrediaryOptions = { escolaridade: [], estadoCivil: [], profissao: [] };

const isMarried = (estadoCivil: string) => estadoCivil.toUpperCase() === 'CASADO';

/** Cadastro do crediário (GRP_CREDIARIO_CLIENTE); o passo seguinte são as fotos dos documentos. */
export function CrediaryScreen() {
  const { signOut } = useAuth();
  const [form, setForm] = useState<CrediaryInput | null>(null);
  const [options, setOptions] = useState<CrediaryOptions>(NO_OPTIONS);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    fetchCrediaryOptions().then((loaded) => !cancelled && setOptions(loaded));
    fetchClient().then((result) => {
      if (cancelled) return;
      if (!result.ok) {
        if (result.expired) signOut({ expired: true });
        else setError(result.message);
        return;
      }
      const { nomeMae, sexo, escolaridade, localTrabalho, estadoCivil, nomeConjuge, cpfConjuge, profissao, renda } = result.data;
      setForm({
        nomeMae,
        sexo,
        escolaridade,
        localTrabalho,
        estadoCivil,
        nomeConjuge,
        cpfConjuge: formatDocument(cpfConjuge),
        profissao,
        renda,
      });
    });
    return () => {
      cancelled = true;
    };
  }, [signOut]);

  function set(changes: Partial<CrediaryInput>) {
    setForm((current) => (current ? { ...current, ...changes } : current));
  }

  const married = form ? isMarried(form.estadoCivil) : false;
  const spouseCpfError =
    form && married && onlyDigits(form.cpfConjuge).length === 11 && !isValidCpf(form.cpfConjuge)
      ? 'Revise o CPF do cônjuge.'
      : undefined;

  const canSubmit =
    form !== null &&
    form.nomeMae.trim().length > 0 &&
    form.sexo.length > 0 &&
    form.escolaridade.length > 0 &&
    form.localTrabalho.trim().length > 0 &&
    form.estadoCivil.length > 0 &&
    form.profissao.length > 0 &&
    onlyDigits(form.renda).length > 0 &&
    (!married || (form.nomeConjuge.trim().length >= 3 && isValidCpf(form.cpfConjuge)));

  async function submit() {
    if (!form || !canSubmit || saving) return;
    Keyboard.dismiss();
    setSaving(true);
    setError('');
    const result = await saveCrediary({
      ...form,
      nomeMae: form.nomeMae.trim(),
      localTrabalho: form.localTrabalho.trim(),
      nomeConjuge: married ? form.nomeConjuge.trim() : '',
      cpfConjuge: married ? form.cpfConjuge : '',
    });
    setSaving(false);
    if (!result.ok) {
      if (result.expired) signOut({ expired: true });
      else setError(result.message);
      return;
    }
    router.navigate('/crediario-documentos');
  }

  return (
    <ScreenShell header={<DrawerHeader />}>
      <View className="gap-1">
        <Text className="text-xs font-bold uppercase tracking-wider text-solar-orange">Crediário</Text>
        <Text className="text-2xl font-extrabold text-solar-navy">Dados do crediário</Text>
        <Text className="text-sm leading-5 text-solar-muted">
          Preencha os dados corretamente. Se houver algo incorreto, ajuste antes de continuar.
        </Text>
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
            <Text className="text-base font-bold text-solar-navy">Sobre você</Text>
            <Field
              label="Nome da mãe"
              value={form.nomeMae}
              onChangeText={(value) => set({ nomeMae: value })}
              autoCapitalize="words"
            />
            <OptionPicker label="Gênero" value={form.sexo} options={GENDERS} onSelect={(sexo) => set({ sexo })} />
            <OptionPicker
              label="Escolaridade"
              value={form.escolaridade}
              options={options.escolaridade}
              onSelect={(escolaridade) => set({ escolaridade })}
            />
            <OptionPicker
              label="Estado civil"
              value={form.estadoCivil}
              options={options.estadoCivil}
              onSelect={(estadoCivil) =>
                // Só quem é casado informa o cônjuge.
                set(isMarried(estadoCivil) ? { estadoCivil } : { estadoCivil, nomeConjuge: '', cpfConjuge: '' })
              }
            />
            {married ? (
              <>
                <Field
                  label="Nome do cônjuge"
                  value={form.nomeConjuge}
                  onChangeText={(value) => set({ nomeConjuge: value })}
                  autoCapitalize="words"
                />
                <Field
                  label="CPF do cônjuge"
                  value={form.cpfConjuge}
                  onChangeText={(value) => set({ cpfConjuge: formatDocument(onlyDigits(value).slice(0, 11)) })}
                  keyboardType="number-pad"
                  maxLength={14}
                  placeholder="000.000.000-00"
                  error={spouseCpfError}
                />
              </>
            ) : null}
          </Card>

          <Card className="gap-4">
            <Text className="text-base font-bold text-solar-navy">Trabalho e renda</Text>
            <OptionPicker
              label="Profissão"
              value={form.profissao}
              options={options.profissao}
              onSelect={(profissao) => set({ profissao })}
              searchable
            />
            <Field
              label="Local de trabalho"
              value={form.localTrabalho}
              onChangeText={(value) => set({ localTrabalho: value })}
            />
            <Field
              label="Renda mensal (R$)"
              value={form.renda}
              onChangeText={(value) => set({ renda: formatMoney(value) })}
              keyboardType="number-pad"
              placeholder="0,00"
            />
          </Card>
        </>
      ) : null}

      {error ? <StatusMessage message={error} error /> : null}

      {form ? <PrimaryButton label="Continuar" disabled={!canSubmit} loading={saving} onPress={submit} /> : null}
    </ScreenShell>
  );
}
