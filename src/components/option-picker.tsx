import { useState } from 'react';
import { FlatList, Modal, Pressable, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { palette } from '@/constants/palette';
import { normalizeSearch } from '@/utils/search';

type Props = {
  label: string;
  value: string;
  options: string[];
  onSelect: (option: string) => void;
  /** Mostra um campo de busca (para listas longas, como a de profissões). */
  searchable?: boolean;
  error?: string;
};

/** Campo de escolha: abre uma lista em folha inferior e devolve a opção tocada. */
export function OptionPicker({ label, value, options, onSelect, searchable = false, error }: Props) {
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const search = normalizeSearch(query);
  const visible = search ? options.filter((option) => normalizeSearch(option).includes(search)) : options;

  function close() {
    setOpen(false);
    setQuery('');
  }

  return (
    <View className="gap-1.5">
      <Text className="text-sm font-bold text-solar-navy">{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value || 'não informado'}`}
        onPress={() => setOpen(true)}
        className={`h-14 flex-row items-center justify-between rounded-xl bg-solar-pale px-4 ${error ? 'border border-solar-red' : ''}`}>
        <Text className={`flex-1 text-base ${value ? 'text-solar-navy' : 'text-slate-400'}`} numberOfLines={1}>
          {value || 'Toque para escolher'}
        </Text>
        <Icon name="chevron" size={20} color={palette.muted} />
      </Pressable>
      {error ? <Text className="text-xs text-solar-red">{error}</Text> : null}

      <Modal visible={open} transparent animationType="slide" onRequestClose={close}>
        <Pressable accessibilityLabel="Fechar" className="flex-1 bg-black/50" onPress={close} />
        <View className="max-h-[70%] rounded-t-3xl bg-solar-surface px-4 pt-4" style={{ paddingBottom: insets.bottom + 12 }}>
          <Text className="pb-3 text-center text-base font-bold text-solar-navy">{label}</Text>
          {searchable ? (
            <TextInput
              accessibilityLabel={`Buscar em ${label}`}
              value={query}
              onChangeText={setQuery}
              autoCorrect={false}
              placeholder="Buscar"
              placeholderTextColor="#94A3B8"
              className="mb-2 h-12 rounded-xl bg-solar-pale px-4 text-base text-solar-navy"
            />
          ) : null}
          <FlatList
            data={visible}
            keyExtractor={(item, index) => `${index}-${item}`}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              <Text className="py-6 text-center text-sm text-solar-muted">
                {options.length === 0 ? 'Não foi possível carregar as opções.' : 'Nenhuma opção encontrada.'}
              </Text>
            }
            renderItem={({ item }) => (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: item === value }}
                onPress={() => {
                  onSelect(item);
                  close();
                }}
                className="min-h-12 flex-row items-center justify-between border-b border-solar-line px-2 py-3 active:bg-solar-pale">
                <Text className="flex-1 text-base text-solar-navy">{item}</Text>
                {item === value ? <Icon name="check" size={20} color={palette.green} /> : null}
              </Pressable>
            )}
          />
        </View>
      </Modal>
    </View>
  );
}
