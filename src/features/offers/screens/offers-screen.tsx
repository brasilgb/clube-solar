import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FlashList } from '@shopify/flash-list';
import { Image } from 'expo-image';
import { router } from 'expo-router';

import { StatusMessage, TextAction } from '@/components/form';
import { Icon } from '@/components/icon';
import { WhatsAppIcon } from '@/components/whatsapp-icon';
import { palette } from '@/constants/palette';
import { nearestHint, nearestTitle } from '@/features/stores/nearest-store-text';
import type { Store } from '@/features/stores/stores';
import { storeLinks } from '@/features/stores/stores';
import { useNearestStore } from '@/features/stores/use-nearest-store';
import { formatBRL } from '@/utils/format';

import { fetchOffers, type Offer } from '@/features/offers/api';

/**
 * Ofertas vigentes em grade, numa folha que sobe de baixo (formSheet); o WhatsApp leva à loja
 * mais próxima já com o produto na mensagem.
 */
export function OffersScreen() {
  const [offers, setOffers] = useState<Offer[] | null>(null);
  const [error, setError] = useState('');
  // `attempt` muda a cada "Tentar de novo" e refaz a carga.
  const [attempt, setAttempt] = useState(0);
  const nearest = useNearestStore();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    let cancelled = false;
    fetchOffers().then((result) => {
      if (cancelled) return;
      if (result.ok) setOffers(result.data);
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

  return (
    <View className="flex-1 bg-solar-background">
      {/* A folha não mostra o header da pilha: alça, título e fechar ficam no conteúdo. */}
      <View className="items-center pt-2">
        <View className="h-1.5 w-10 rounded-full bg-solar-line" />
      </View>
      <View className="flex-row items-center gap-3 border-b border-solar-line px-4 pb-3 pt-2">
        <View className="flex-1">
          <Text className="text-xs font-bold uppercase tracking-wider text-solar-orange">Clube Solar</Text>
          <Text className="text-2xl font-extrabold text-solar-navy">Ofertas</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Fechar ofertas"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          className="h-10 w-10 items-center justify-center rounded-full bg-solar-pale active:opacity-70">
          <Icon name="close" size={20} color={palette.navy} />
        </Pressable>
      </View>
      <FlashList
        data={offers ?? []}
        numColumns={2}
        keyExtractor={(item) => item.id}
        renderItem={({ item, index }) => (
          // Metade do espaço entre as colunas em cada lado: os cartões ficam com a mesma largura.
          <View className={`pb-3 ${index % 2 === 0 ? 'pl-4 pr-1.5' : 'pl-1.5 pr-4'}`}>
            <OfferCard offer={item} store={nearest.store} />
          </View>
        )}
        contentContainerStyle={{ paddingBottom: 16 + insets.bottom }}
        ListHeaderComponent={
          <View className="gap-4 px-4 pb-4 pt-4">
            <Text className="text-sm leading-5 text-solar-muted">Preços especiais válidos hoje nas Lojas Solar.</Text>

            <View className="flex-row items-center gap-3 rounded-2xl border border-solar-line bg-solar-surface p-3">
              <View className="h-10 w-10 items-center justify-center rounded-full bg-green-50">
                <WhatsAppIcon size={20} />
              </View>
              <View className="flex-1">
                <Text className="text-[11px] font-bold uppercase tracking-wider text-solar-muted">Atendimento pelo WhatsApp</Text>
                <Text className="text-sm font-bold text-solar-navy">{nearestTitle(nearest)}</Text>
                <Text className="text-xs text-solar-muted">{nearestHint(nearest)}</Text>
              </View>
            </View>

            {!offers && !error ? (
              <View className="items-center gap-3 py-16">
                <ActivityIndicator size="large" color={palette.blue} />
                <Text className="text-sm text-solar-muted">Carregando ofertas…</Text>
              </View>
            ) : null}

            {error ? (
              <View className="gap-2">
                <StatusMessage message={error} error />
                <TextAction label="Tentar de novo" onPress={retry} />
              </View>
            ) : null}

            {offers && offers.length === 0 ? (
              <View className="items-center gap-2 py-12">
                <Icon name="tag" size={36} color={palette.muted} />
                <Text className="text-center text-sm text-solar-muted">Nenhuma oferta disponível hoje. Volte em breve!</Text>
              </View>
            ) : null}
          </View>
        }
      />
    </View>
  );
}

function OfferCard({ offer, store }: { offer: Offer; store: Store | null }) {
  const [imageFailed, setImageFailed] = useState(false);

  function talk() {
    // Sem loja próxima (sem localização ou sem WhatsApp), a pessoa escolhe a loja na lista.
    if (!store?.whatsapp) {
      router.navigate('/lojas');
      return;
    }
    const text = `Olá! Tenho interesse na oferta do app Clube Solar: ${offer.name} (cód. ${offer.id}) por ${formatBRL(offer.offerPriceCents)}.`;
    Linking.openURL(`${storeLinks.whatsapp(store)}?text=${encodeURIComponent(text)}`).catch((error) =>
      console.log('Erro ao abrir o WhatsApp:', error),
    );
  }

  return (
    <View className="flex-1 gap-2 rounded-2xl border border-solar-line bg-solar-surface p-3">
      <View className="aspect-square items-center justify-center overflow-hidden rounded-xl bg-white">
        {offer.imageUrl && !imageFailed ? (
          <Image
            source={offer.imageUrl}
            contentFit="contain"
            transition={150}
            style={{ width: '100%', height: '100%' }}
            accessibilityIgnoresInvertColors
            onError={() => setImageFailed(true)}
          />
        ) : (
          <Icon name="box" size={40} color={palette.blue} />
        )}
      </View>

      <Text className="min-h-[54px] text-[13px] font-bold leading-[18px] text-solar-navy" numberOfLines={3}>
        {offer.name}
      </Text>

      <Text className="text-lg font-extrabold text-solar-navy">{formatBRL(offer.offerPriceCents)}</Text>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Pedir ${offer.name} pelo WhatsApp`}
        onPress={talk}
        className="mt-auto h-11 flex-row items-center justify-center gap-1.5 rounded-xl bg-green-50 px-2 active:opacity-80">
        <WhatsAppIcon size={18} />
        <Text className="text-sm font-bold text-solar-blue">WhatsApp</Text>
      </Pressable>
    </View>
  );
}
