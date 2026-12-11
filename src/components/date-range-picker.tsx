import { useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { DateTimePicker } from '@expo/ui/community/datetime-picker';

import { palette } from '@/constants/palette';
import { Icon } from '@/components/icon';

type Picker = 'from' | 'to';

type DateRangePickerProps = {
  from: Date;
  to: Date;
  maxDate: Date;
  onFromChange: (date: Date) => void;
  onToChange: (date: Date) => void;
};

/** Datas inicial e final com o calendário nativo de cada plataforma. */
export function DateRangePicker({ from, to, maxDate, onFromChange, onToChange }: DateRangePickerProps) {
  const [picker, setPicker] = useState<Picker | null>(null);
  const pickingFrom = picker === 'from';

  return (
    <View className="gap-3 rounded-2xl border border-solar-line bg-solar-surface p-4">
      <View className="gap-1">
        <Text className="text-base font-bold text-solar-navy">Período</Text>
        <Text className="text-sm text-solar-muted">Selecione a data inicial e a data final.</Text>
      </View>
      <View className="flex-row gap-3">
        <DateField label="Data inicial" value={from} onPress={() => setPicker('from')} />
        <DateField label="Data final" value={to} onPress={() => setPicker('to')} />
      </View>
      {picker ? (
        <DateTimePicker
          value={pickingFrom ? from : to}
          mode="date"
          maximumDate={maxDate}
          minimumDate={pickingFrom ? undefined : from}
          presentation="dialog"
          display={Platform.OS === 'ios' ? 'inline' : 'default'}
          accentColor={palette.blue}
          onDismiss={() => setPicker(null)}
          onValueChange={(_event, date) => {
            if (pickingFrom) onFromChange(startOfDay(date));
            else onToChange(startOfDay(date));
            setPicker(null);
          }}
        />
      ) : null}
    </View>
  );
}

/** Remove a hora, para que o intervalo seja sempre tratado como datas locais. */
export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function DateField({ label, value, onPress }: { label: string; value: Date; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value.toLocaleDateString('pt-BR')}`}
      onPress={onPress}
      className="h-12 flex-1 flex-row items-center justify-between rounded-xl border border-solar-line bg-solar-background px-3 active:opacity-80">
      <Text className="text-sm font-bold text-solar-blue">{value.toLocaleDateString('pt-BR')}</Text>
      <Icon name="calendar" size={18} color={palette.blue} />
    </Pressable>
  );
}
