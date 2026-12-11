import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';

import { DrawerHeader } from '@/components/drawer-header';
import { ScreenShell, StatusMessage, TextAction } from '@/components/form';
import { Icon } from '@/components/icon';
import { palette } from '@/constants/palette';
import { normalizeSearch } from '@/utils/search';

import { type FaqCategory, fetchFaq } from '@/features/faq/api';

const ALL = 'Todas';

/** Dúvidas frequentes, com filtro por categoria e busca no texto das perguntas e respostas. */
export function FaqScreen() {
  const [categories, setCategories] = useState<FaqCategory[] | null>(null);
  const [error, setError] = useState('');
  const [category, setCategory] = useState(ALL);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<string | null>(null);

  // `attempt` muda a cada "Tentar de novo" e refaz a carga.
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetchFaq().then((result) => {
      if (cancelled) return;
      if (result.ok) setCategories(result.data);
      else setError(result.message);
    });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  function retry() {
    setError('');
    setAttempt((value) => value + 1);
  }

  const visible = useMemo(() => {
    const term = normalizeSearch(query);
    return (categories ?? [])
      .filter((item) => category === ALL || item.title === category)
      .map((item) => ({
        ...item,
        questions: term
          ? item.questions.filter((q) => normalizeSearch(`${q.question} ${q.answer}`).includes(term))
          : item.questions,
      }))
      .filter((item) => item.questions.length > 0);
  }, [categories, category, query]);

  return (
    <ScreenShell header={<DrawerHeader />}>
      <View className="gap-1">
        <Text className="text-xs font-bold uppercase tracking-wider text-solar-orange">Atendimento</Text>
        <Text className="text-2xl font-extrabold text-solar-navy">Dúvidas frequentes</Text>
        <Text className="text-sm leading-5 text-solar-muted">Respostas rápidas sobre compras, crediário e o app.</Text>
      </View>

      <View className="h-12 flex-row items-center gap-2 rounded-xl border border-solar-line bg-solar-surface px-3">
        <Icon name="search" size={20} color={palette.muted} />
        <TextInput
          accessibilityLabel="Buscar dúvida"
          placeholder="Buscar dúvida"
          placeholderTextColor="#94A3B8"
          value={query}
          onChangeText={setQuery}
          autoCorrect={false}
          returnKeyType="search"
          className="h-full flex-1 text-base text-solar-navy"
        />
        {query ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Limpar busca" onPress={() => setQuery('')} className="h-10 w-10 items-center justify-center">
            <Icon name="close" size={18} color={palette.muted} />
          </Pressable>
        ) : null}
      </View>

      {categories && categories.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {[ALL, ...categories.map((item) => item.title)].map((title) => {
            const active = title === category;
            return (
              <Pressable
                key={title}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => setCategory(title)}
                className={`h-9 justify-center rounded-full px-4 ${active ? 'bg-solar-blue' : 'border border-solar-line bg-solar-surface'}`}>
                <Text className={`text-sm font-semibold ${active ? 'text-white' : 'text-solar-navy'}`}>{title}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      {!categories && !error ? (
        <View className="items-center gap-3 py-16">
          <ActivityIndicator size="large" color={palette.blue} />
          <Text className="text-sm text-solar-muted">Carregando dúvidas…</Text>
        </View>
      ) : null}

      {error ? (
        <View className="gap-2">
          <StatusMessage message={error} error />
          <TextAction label="Tentar de novo" onPress={retry} />
        </View>
      ) : null}

      {categories && visible.length === 0 ? (
        <Text className="py-8 text-center text-sm text-solar-muted">Nenhuma dúvida encontrada para essa busca.</Text>
      ) : null}

      {visible.map((item) => (
        <View key={item.title} className="gap-2">
          {category === ALL ? <Text className="text-sm font-bold uppercase tracking-wider text-solar-muted">{item.title}</Text> : null}
          <View className="overflow-hidden rounded-2xl border border-solar-line bg-solar-surface">
            {item.questions.map((q, index) => {
              // Pelo texto, não pela posição: a busca muda a posição e abriria outra pergunta.
              const id = `${item.title}-${q.question}`;
              const expanded = open === id;
              return (
                <View key={id} className={index > 0 ? 'border-t border-solar-line' : ''}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ expanded }}
                    onPress={() => setOpen(expanded ? null : id)}
                    className="min-h-14 flex-row items-center gap-3 px-4 py-3 active:bg-solar-pale">
                    <Text className="flex-1 text-[15px] font-semibold leading-5 text-solar-navy">{q.question}</Text>
                    <View style={{ transform: [{ rotate: expanded ? '90deg' : '0deg' }] }}>
                      <Icon name="chevron" size={20} color={palette.muted} />
                    </View>
                  </Pressable>
                  {expanded ? <Text className="px-4 pb-4 text-sm leading-6 text-solar-muted">{q.answer}</Text> : null}
                </View>
              );
            })}
          </View>
        </View>
      ))}

      <Pressable
        accessibilityRole="button"
        onPress={() => router.navigate('/contato')}
        className="flex-row items-center gap-3 rounded-2xl bg-solar-pale p-4 active:opacity-80">
        <Icon name="support" size={24} color={palette.blue} />
        <View className="flex-1">
          <Text className="text-sm font-bold text-solar-navy">Não encontrou o que procurava?</Text>
          <Text className="text-xs text-solar-muted">Fale com o nosso atendimento.</Text>
        </View>
        <Icon name="chevron" size={20} color={palette.muted} />
      </Pressable>
    </ScreenShell>
  );
}
