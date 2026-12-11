import { ActivityIndicator, Image, Pressable, Text, View } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { palette } from '@/constants/palette';
import type { DocumentKey } from '@/features/auth/pending-documents';

/** As cinco fotos pedidas no cadastro e no crediário, na ordem em que aparecem. */
export const DOCUMENT_STEPS: { key: DocumentKey; label: string; hint: string; icon: IconName }[] = [
  { key: 'self', label: 'Selfie', hint: 'Tire uma foto do seu rosto, com boa luz.', icon: 'person' },
  { key: 'documento', label: 'RG ou CNH', hint: 'Foto do documento com foto, legível.', icon: 'doc' },
  { key: 'assinatura', label: 'Assinatura', hint: 'Assine em um papel branco e fotografe.', icon: 'sign' },
  { key: 'endereco', label: 'Comprovante de residência', hint: 'Conta de luz, água ou telefone recente.', icon: 'doc' },
  { key: 'renda', label: 'Comprovante de renda', hint: 'Contracheque ou extrato recente.', icon: 'doc' },
];

/**
 * Linha de um documento: miniatura da foto (ou ícone), nome e situação. `sent` marca como enviado
 * mesmo sem miniatura (a prova de vida da Serasa não devolve a foto).
 */
export function DocumentRow({
  step,
  uri,
  sent = Boolean(uri),
  busy,
  onPress,
}: {
  step: (typeof DOCUMENT_STEPS)[number];
  uri?: string;
  sent?: boolean;
  busy: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={step.label}
      disabled={busy}
      onPress={onPress}
      className="flex-row items-center gap-3 rounded-xl border border-solar-line p-3 active:bg-solar-pale">
      <View className="h-14 w-14 items-center justify-center overflow-hidden rounded-xl bg-solar-pale">
        {busy ? (
          <ActivityIndicator color={palette.blue} />
        ) : uri ? (
          <Image source={{ uri }} className="h-14 w-14" resizeMode="cover" />
        ) : sent ? (
          <Icon name="verified" size={24} color={palette.green} />
        ) : (
          <Icon name={step.icon} size={24} color={palette.blue} />
        )}
      </View>
      <View className="flex-1">
        <Text className="text-sm font-bold text-solar-navy">{step.label}</Text>
        <Text className="text-xs text-solar-muted">{sent ? (uri ? 'Foto enviada, toque para repetir' : 'Enviado, toque para repetir') : step.hint}</Text>
      </View>
      {sent ? <Icon name="check" size={20} color={palette.green} /> : <Icon name="camera" size={20} color={palette.muted} />}
    </Pressable>
  );
}
