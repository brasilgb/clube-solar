import { Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';

import { DrawerHeader } from '@/components/drawer-header';
import { APP_VERSION } from '@/constants/app';
import { Icon, type IconName } from '@/components/icon';
import { palette } from '@/constants/palette';

// Mesmos dados fixos da tela "Fale conosco" do solar-app (não há endpoint para eles).
const CONTACT = {
  phone: '5136385000',
  phoneLabel: '(51) 3638-5000',
  email: 'sac@lojasolar.com.br',
  street: 'Av. Duque de Caxias, 385',
  district: 'Centro - Salvador do Sul - RS',
  zip: '95750-000',
};

const MAPS_URL = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
  `${CONTACT.street}, Salvador do Sul - RS, ${CONTACT.zip}`,
)}`;

function open(url: string) {
  Linking.openURL(url).catch((error) => console.log('Erro ao abrir link:', error));
}

export function ContactScreen() {
  return (
    <SafeAreaView className="flex-1 bg-solar-background" edges={['bottom']}>
      <DrawerHeader />
      <ScrollView showsVerticalScrollIndicator={false}>
        <View className="mx-auto w-full max-w-xl gap-5 px-4 pb-10 pt-5">
          <View className="gap-1">
            <Text className="text-xs font-bold uppercase tracking-wider text-solar-orange">Atendimento</Text>
            <Text className="text-2xl font-extrabold text-solar-navy">Fale Conosco</Text>
          </View>

          <View className="flex-row items-center gap-4 rounded-2xl bg-solar-pale p-4">
            <View className="h-14 w-14 items-center justify-center rounded-2xl bg-white">
              <Icon name="support" size={28} color={palette.blue} />
            </View>
            <View className="flex-1 gap-1">
              <Text className="text-base font-bold text-solar-navy">Estamos aqui para ajudar</Text>
              <Text className="text-sm leading-5 text-solar-muted">
                Utilize um dos meios abaixo para dúvidas, reclamações ou observações.
              </Text>
            </View>
          </View>

          <View className="overflow-hidden rounded-2xl border border-solar-line bg-solar-surface">
            <ContactRow
              icon="phone"
              label="Telefone (SAC)"
              value={CONTACT.phoneLabel}
              onPress={() => open(`tel:${CONTACT.phone}`)}
              hint="Ligar para o SAC"
            />
            <Divider />
            <ContactRow
              icon="mail"
              label="E-mail"
              value={CONTACT.email}
              onPress={() => open(`mailto:${CONTACT.email}`)}
              hint="Enviar e-mail ao SAC"
            />
            <Divider />
            <ContactRow
              icon="pin"
              label="Endereço"
              value={CONTACT.street}
              detail={`${CONTACT.district}\nCEP: ${CONTACT.zip}`}
              onPress={() => open(MAPS_URL)}
              hint="Abrir endereço no mapa"
            />
          </View>

          <View className="flex-row gap-3">
            <Pressable
              accessibilityRole="button"
              onPress={() => open(`tel:${CONTACT.phone}`)}
              className="h-12 flex-1 flex-row items-center justify-center gap-2 rounded-xl bg-solar-blue active:opacity-80">
              <Icon name="phone" size={18} color={palette.white} />
              <Text className="text-sm font-bold text-white">Ligar agora</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => open(`mailto:${CONTACT.email}`)}
              className="h-12 flex-1 flex-row items-center justify-center gap-2 rounded-xl border-[1.5px] border-solar-blue active:bg-solar-pale">
              <Icon name="mail" size={18} color={palette.blue} />
              <Text className="text-sm font-bold text-solar-blue">Enviar e-mail</Text>
            </Pressable>
          </View>

          <Pressable
            accessibilityRole="button"
            onPress={() => router.navigate('/lojas')}
            className="flex-row items-center gap-3 rounded-2xl border border-solar-line bg-solar-surface p-4 active:bg-solar-pale">
            <Icon name="store" size={22} color={palette.blue} />
            <View className="flex-1">
              <Text className="text-base font-bold text-solar-navy">Prefere atendimento na loja?</Text>
              <Text className="text-xs text-solar-muted">Encontre a Loja Solar mais perto de você.</Text>
            </View>
            <Icon name="chevron" size={20} color={palette.muted} />
          </Pressable>

          <Text className="pt-2 text-center text-xs font-semibold text-solar-muted">v{APP_VERSION}</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Divider() {
  return <View className="mx-4 h-px bg-solar-line" />;
}

function ContactRow({
  icon,
  label,
  value,
  detail,
  hint,
  onPress,
}: {
  icon: IconName;
  label: string;
  value: string;
  detail?: string;
  hint: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}`}
      accessibilityHint={hint}
      onPress={onPress}
      className="flex-row items-center gap-3 p-4 active:bg-solar-pale">
      <View className="h-11 w-11 items-center justify-center rounded-full bg-solar-pale">
        <Icon name={icon} size={20} color={palette.blue} />
      </View>
      <View className="flex-1">
        <Text className="text-[11px] font-bold uppercase tracking-wider text-solar-muted">{label}</Text>
        <Text className="text-base font-bold text-solar-navy">{value}</Text>
        {detail ? <Text className="text-sm leading-5 text-solar-muted">{detail}</Text> : null}
      </View>
      <Icon name="chevron" size={20} color={palette.muted} />
    </Pressable>
  );
}
