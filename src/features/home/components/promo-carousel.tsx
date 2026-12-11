import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Linking, Pressable, View, type LayoutChangeEvent } from 'react-native';
import { Image } from 'expo-image';
import { useFocusEffect } from 'expo-router';

import { fetchPromoSlides, normalizeSlideLink, type PromoSlide } from '@/features/home/promo-slides';

const fallbackSlide = require('@/assets/images/default-slide.png');
// As artes do carrossel são 375 x 400.
const ASPECT_RATIO = 375 / 400;
const AUTOPLAY_MS = 4000;

/** Carrossel de promoções da home do visitante, com troca automática a cada 4 s. */
export function PromoCarousel() {
  const [slides, setSlides] = useState<PromoSlide[]>([]);
  const [width, setWidth] = useState(0);
  const [activeIndex, setActiveIndex] = useState(0);
  const [dragging, setDragging] = useState(false);
  const listRef = useRef<FlatList<PromoSlide>>(null);

  useEffect(() => {
    let cancelled = false;
    fetchPromoSlides()
      .then(async (items) => {
        // Baixa as imagens antes de exibir, para o slide não aparecer vazio.
        await Image.prefetch(items.map((item) => item.imageUrl)).catch(() => undefined);
        if (!cancelled) setSlides(items);
      })
      .catch((error) => console.log('Erro ao carregar o carrossel:', error));
    return () => {
      cancelled = true;
    };
  }, []);

  // Slide atual para o timer, que roda fora do ciclo de renderização.
  const indexRef = useRef(0);
  useEffect(() => {
    indexRef.current = activeIndex;
  }, [activeIndex]);

  // Troca automática só com a home à vista: ela continua montada quando o cliente abre outra tela.
  useFocusEffect(
    useCallback(() => {
      if (slides.length < 2 || width === 0 || dragging) return;
      const timer = setInterval(() => {
        const next = (indexRef.current + 1) % slides.length;
        indexRef.current = next;
        listRef.current?.scrollToOffset({ offset: next * width, animated: true });
        setActiveIndex(next);
      }, AUTOPLAY_MS);
      return () => clearInterval(timer);
    }, [slides.length, width, dragging]),
  );

  const height = width / ASPECT_RATIO;

  function onLayout(event: LayoutChangeEvent) {
    setWidth(Math.round(event.nativeEvent.layout.width));
  }

  function openSlide(slide: PromoSlide) {
    const url = normalizeSlideLink(slide.link);
    if (url) Linking.openURL(url).catch((error) => console.log('Erro ao abrir o link do slide:', error));
  }

  return (
    <View onLayout={onLayout} className="overflow-hidden rounded-3xl bg-solar-pale">
      {width > 0 && slides.length === 0 && (
        <Image
          source={fallbackSlide}
          style={{ width, height }}
          contentFit="cover"
          accessibilityLabel="Promoções Lojas Solar"
        />
      )}

      {width > 0 && slides.length > 0 && (
        <>
          <FlatList
            ref={listRef}
            data={slides}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            keyExtractor={(item, index) => `${index}-${item.imageUrl}`}
            getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
            onScrollBeginDrag={() => setDragging(true)}
            // Arrasto solto sem inércia não dispara o fim do movimento: libera a troca automática aqui.
            onScrollEndDrag={(event) => {
              if (!event.nativeEvent.velocity?.x) setDragging(false);
            }}
            onMomentumScrollEnd={(event) => {
              setActiveIndex(Math.round(event.nativeEvent.contentOffset.x / width));
              setDragging(false);
            }}
            renderItem={({ item }) => (
              <Pressable
                accessibilityRole="link"
                accessibilityLabel={item.title || 'Promoção'}
                onPress={() => openSlide(item)}
                className="active:opacity-90">
                <Image
                  source={{ uri: item.imageUrl }}
                  placeholder={fallbackSlide}
                  priority="high"
                  style={{ width, height }}
                  contentFit="cover"
                />
              </Pressable>
            )}
          />

          {slides.length > 1 && (
            <View className="absolute bottom-3 w-full flex-row items-center justify-center gap-1.5" pointerEvents="none">
              {slides.map((slide, index) => (
                <View
                  key={`${index}-${slide.imageUrl}`}
                  className={`h-2 rounded-full ${index === activeIndex ? 'w-6 bg-solar-blue' : 'w-2 bg-white/80'}`}
                />
              ))}
            </View>
          )}
        </>
      )}
    </View>
  );
}
