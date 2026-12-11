import { useCallback, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';

import { Icon } from '@/components/icon';
import { palette } from '@/constants/palette';
import { formatBRL } from '@/utils/format';

import { fetchOffers, type Offer } from '@/features/offers/api';

const PREVIEW_COUNT = 8;

/** Algumas ofertas de hoje na home, com atalho para a página de ofertas. Some sem ofertas ou com erro. */
export function OffersPreview() {
  const [offers, setOffers] = useState<Offer[]>([]);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      fetchOffers().then((result) => {
        if (!cancelled) setOffers(result.ok ? result.data.slice(0, PREVIEW_COUNT) : []);
      });
      return () => {
        cancelled = true;
      };
    }, []),
  );

  if (offers.length === 0) return null;

  return (
    <View className="gap-3">
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center gap-2">
          <Text className="text-lg font-bold text-solar-navy">Ofertas de hoje</Text>
          <Icon name="sparkles" size={18} color={palette.gold} />
        </View>
        <Pressable accessibilityRole="button" onPress={() => router.push('/ofertas')} className="min-h-11 justify-center">
          <Text className="text-xs font-bold text-solar-orange">Ver todas</Text>
        </Pressable>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-3">
        {offers.map((offer) => (
          <Pressable
            key={offer.id}
            accessibilityRole="button"
            accessibilityLabel={`${offer.name}, ${formatBRL(offer.offerPriceCents)}`}
            onPress={() => router.push('/ofertas')}
            className="w-40 gap-2 rounded-2xl border border-solar-line bg-solar-surface p-3 active:opacity-80">
            <View className="h-28 items-center justify-center overflow-hidden rounded-xl bg-white">
              {offer.imageUrl ? (
                <Image source={offer.imageUrl} contentFit="contain" style={{ width: '100%', height: '100%' }} />
              ) : (
                <Icon name="box" size={32} color={palette.blue} />
              )}
            </View>
            <Text className="min-h-[36px] text-xs font-bold leading-[18px] text-solar-navy" numberOfLines={2}>
              {offer.name}
            </Text>
            <Text className="text-base font-extrabold text-solar-navy">{formatBRL(offer.offerPriceCents)}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}
