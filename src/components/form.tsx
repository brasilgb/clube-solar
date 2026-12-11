import type { ComponentProps, ReactNode } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';

import { AppHeader, HeaderIconButton } from '@/components/app-header';

/** Casca das telas de formulário. Sem `header`, usa o header com o botão de voltar. */
export function ScreenShell({ children, header }: { children: ReactNode; header?: ReactNode }) {
  return (
    <SafeAreaView className="flex-1 bg-solar-background" edges={['bottom']}>
      {header ?? (
        <AppHeader
          left={
            // Sem histórico (tela aberta direto por um link), "voltar" leva ao início.
            <HeaderIconButton
              icon="back"
              label="Voltar"
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
            />
          }
        />
      )}
      <KeyboardAvoidingView className="flex-1" behavior="padding">
        <ScrollView className="flex-1" keyboardShouldPersistTaps="handled">
          <View className="mx-auto w-full max-w-xl gap-5 px-4 pb-8 pt-5">{children}</View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <View className={`rounded-2xl border border-solar-line bg-solar-surface p-4 ${className}`}>{children}</View>;
}

export function PrimaryButton({
  label,
  onPress,
  disabled = false,
  loading = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
}) {
  const inactive = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      className={`h-14 flex-row items-center justify-center gap-2 rounded-xl bg-solar-orange active:opacity-80 ${disabled ? 'opacity-50' : ''}`}>
      {loading ? (
        <ActivityIndicator color="#FFFFFF" />
      ) : (
        <>
          <Text className="text-base font-bold text-white">{label}</Text>
          <Text className="text-xl font-bold text-white">→</Text>
        </>
      )}
    </Pressable>
  );
}

export function TextAction({ label, onPress, className = '' }: { label: string; onPress: () => void; className?: string }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} className={`min-h-11 justify-center ${className}`}>
      <Text className="text-sm font-semibold text-solar-blue">{label}</Text>
    </Pressable>
  );
}

export function SectionDivider({ label }: { label: string }) {
  return (
    <View className="flex-row items-center gap-3">
      <View className="h-px flex-1 bg-solar-line" />
      <Text className="text-xs font-semibold uppercase tracking-wider text-solar-muted">{label}</Text>
      <View className="h-px flex-1 bg-solar-line" />
    </View>
  );
}

export function StatusMessage({ message, error = false }: { message: string; error?: boolean }) {
  return (
    <View accessibilityRole="alert" className={`rounded-xl px-3 py-3 ${error ? 'bg-red-50' : 'bg-solar-pale'}`}>
      <Text className={`text-sm ${error ? 'text-solar-red' : 'text-solar-blue'}`}>{message}</Text>
    </View>
  );
}

export function TrustFooter() {
  return (
    <View className="items-center gap-1 py-2">
      <Text className="text-center text-xs font-semibold text-solar-muted">Lojas Solar • confiança gaúcha</Text>
      <Text className="text-center text-xs text-solar-muted">Seus dados são tratados conforme a LGPD.</Text>
    </View>
  );
}

type FieldProps = ComponentProps<typeof TextInput> & {
  label: string;
  /** Mensagem de erro do campo (mostrada só depois que o campo foi preenchido). */
  error?: string;
  hint?: string;
};

/** Campo de formulário no padrão das telas de acesso. */
export function Field({ label, error, hint, ...input }: FieldProps) {
  return (
    <View className="gap-1.5">
      <Text className="text-sm font-bold text-solar-navy">{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor="#94A3B8"
        className={`h-14 rounded-xl bg-solar-pale px-4 text-base text-solar-navy ${error ? 'border border-solar-red' : ''}`}
        {...input}
      />
      {error ? <Text className="text-xs text-solar-red">{error}</Text> : hint ? <Text className="text-xs text-solar-muted">{hint}</Text> : null}
    </View>
  );
}

/** Card de conclusão (link enviado, cadastro recebido…). */
export function SuccessCard({ title, message }: { title: string; message: string }) {
  return (
    <View accessibilityRole="alert" className="gap-2 rounded-2xl border border-green-200 bg-green-50 p-4">
      <Text className="text-base font-bold text-green-800">{title}</Text>
      <Text className="text-sm leading-5 text-green-900">{message}</Text>
    </View>
  );
}
