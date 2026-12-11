import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Switch, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';

import { DrawerHeader } from '@/components/drawer-header';
import { PrimaryButton, ScreenShell, StatusMessage, TextAction } from '@/components/form';
import { Icon } from '@/components/icon';
import { palette } from '@/constants/palette';
import { useAuth } from '@/features/auth/auth-context';

import { type ConsentTerm, fetchConsentTerms, saveConsentAnswers } from '@/features/privacy/api';

const PRIVACY_POLICY_URL = 'https://www.lojasolar.com.br/duvidas?page=politica-de-privacidade';

/** Termos de autorização (LGPD): o cliente liga ou desliga cada um e grava. */
export function PrivacyScreen() {
  const { signOut } = useAuth();
  const [terms, setTerms] = useState<ConsentTerm[] | null>(null);
  // Respostas ainda não gravadas, por posição do termo.
  const [draft, setDraft] = useState<Record<number, boolean>>({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');

  // `attempt` muda a cada "Tentar de novo" e refaz a carga.
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetchConsentTerms().then((result) => {
      if (cancelled) return;
      if (result.ok) setTerms(result.data);
      else if (result.expired) signOut({ expired: true });
      else setError(result.message);
    });
    return () => {
      cancelled = true;
    };
  }, [attempt, signOut]);

  // A tela continua montada no menu lateral: ao sair dela, o que não foi gravado é descartado.
  useFocusEffect(
    useCallback(
      () => () => {
        setDraft({});
        setNotice('');
      },
      [],
    ),
  );

  function retry() {
    setError('');
    setAttempt((value) => value + 1);
  }

  const granted = (term: ConsentTerm) => draft[term.position] ?? term.granted;
  const changed = (terms ?? []).filter((term) => granted(term) !== term.granted);

  function toggle(term: ConsentTerm, value: boolean) {
    setNotice('');
    setError('');
    setDraft((current) => {
      const next = { ...current };
      if (value === term.granted) delete next[term.position];
      else next[term.position] = value;
      return next;
    });
  }

  async function save() {
    if (!terms || changed.length === 0 || saving) return;
    setSaving(true);
    setError('');
    const answers = changed.map((term) => ({ position: term.position, granted: granted(term) }));
    const result = await saveConsentAnswers(answers);
    setSaving(false);
    if (!result.ok) {
      if (result.expired) signOut({ expired: true });
      else setError(result.message);
      return;
    }
    setTerms(terms.map((term) => ({ ...term, granted: granted(term) })));
    setDraft({});
    setNotice(result.message || 'Preferências salvas.');
  }

  return (
    <ScreenShell header={<DrawerHeader />}>
      <View className="gap-1">
        <Text className="text-xs font-bold uppercase tracking-wider text-solar-orange">Atendimento & suporte</Text>
        <Text className="text-2xl font-extrabold text-solar-navy">Privacidade & LGPD</Text>
        <Text className="text-sm leading-5 text-solar-muted">
          Escolha como a Lojas Solar pode usar seus dados. Você pode mudar quando quiser.
        </Text>
      </View>

      {!terms && !error ? (
        <View className="items-center gap-3 py-16">
          <ActivityIndicator size="large" color={palette.blue} />
          <Text className="text-sm text-solar-muted">Carregando autorizações…</Text>
        </View>
      ) : null}

      {!terms && error ? (
        <View className="gap-2">
          <StatusMessage message={error} error />
          <TextAction label="Tentar de novo" onPress={retry} />
        </View>
      ) : null}

      {terms && terms.length === 0 ? (
        <Text className="py-8 text-center text-sm text-solar-muted">Nenhuma autorização disponível no momento.</Text>
      ) : null}

      {terms && terms.length > 0 ? (
        <>
          <View className="overflow-hidden rounded-2xl border border-solar-line bg-solar-surface">
            {terms.map((term, index) => {
              const value = granted(term);
              return (
                <Pressable
                  key={term.position}
                  accessibilityRole="switch"
                  accessibilityState={{ checked: value, disabled: saving }}
                  accessibilityLabel={term.text}
                  disabled={saving}
                  onPress={() => toggle(term, !value)}
                  className={`min-h-16 flex-row items-center gap-3 px-4 py-3 active:bg-solar-pale ${index > 0 ? 'border-t border-solar-line' : ''}`}>
                  <View className="flex-1 gap-1">
                    <Text className="text-[15px] leading-5 text-solar-navy">{term.text}</Text>
                    <Text className={`text-xs font-semibold ${value ? 'text-solar-green' : 'text-solar-muted'}`}>
                      {value ? 'Autorizado' : 'Não autorizado'}
                    </Text>
                  </View>
                  <Switch
                    value={value}
                    disabled={saving}
                    onValueChange={(next) => toggle(term, next)}
                    trackColor={{ false: palette.line, true: palette.sky }}
                    thumbColor={palette.white}
                    // O toque é tratado na linha inteira; o leitor de tela lê a linha como um só controle.
                    importantForAccessibility="no-hide-descendants"
                    accessibilityElementsHidden
                  />
                </Pressable>
              );
            })}
          </View>

          {error ? <StatusMessage message={error} error /> : null}
          {notice ? <StatusMessage message={notice} /> : null}

          <PrimaryButton
            label={changed.length > 0 ? 'Salvar preferências' : 'Preferências salvas'}
            disabled={changed.length === 0}
            loading={saving}
            onPress={save}
          />
        </>
      ) : null}

      <View className="flex-row gap-3 rounded-2xl bg-solar-pale p-4">
        <Icon name="shield" size={24} color={palette.blue} />
        <Text className="flex-1 text-xs leading-5 text-solar-muted">
          Seus dados são tratados conforme a Lei Geral de Proteção de Dados (Lei 13.709/2018). As escolhas valem para
          todos os aparelhos em que você usa o app.
        </Text>
      </View>

      <Pressable
        accessibilityRole="link"
        onPress={() => WebBrowser.openBrowserAsync(PRIVACY_POLICY_URL)}
        className="flex-row items-center gap-3 rounded-2xl border border-solar-line bg-solar-surface p-4 active:opacity-80">
        <Icon name="doc" size={24} color={palette.blue} />
        <View className="flex-1">
          <Text className="text-sm font-bold text-solar-navy">Política de Privacidade</Text>
          <Text className="text-xs text-solar-muted">Leia como a Lojas Solar trata os seus dados.</Text>
        </View>
        <Icon name="chevron" size={20} color={palette.muted} />
      </Pressable>

      <Pressable
        accessibilityRole="button"
        onPress={() => router.navigate('/excluir-conta')}
        className="flex-row items-center gap-3 rounded-2xl border border-solar-line bg-solar-surface p-4 active:opacity-80">
        <Icon name="close" size={24} color={palette.red} />
        <View className="flex-1">
          <Text className="text-sm font-bold text-solar-red">Exclusão de dados</Text>
          <Text className="text-xs text-solar-muted">Peça a exclusão dos seus dados pessoais.</Text>
        </View>
        <Icon name="chevron" size={20} color={palette.muted} />
      </Pressable>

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
