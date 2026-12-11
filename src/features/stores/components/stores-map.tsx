import { useEffect, useRef } from 'react';
import { Image, Platform, View } from 'react-native';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';

import type { Store } from '@/features/stores/stores';

const markerImage = require('@/assets/images/map_marker.png');
const EDGE_PADDING = { top: 60, right: 50, bottom: 50, left: 50 };

/** Mapa com as lojas; a primeira (loja da cidade consultada) aparece destacada. */
export function StoresMap({ stores, height = 240 }: { stores: Store[]; height?: number }) {
  const mapRef = useRef<MapView>(null);

  useEffect(() => {
    if (stores.length === 0) return;
    const coordinates = stores.map(({ latitude, longitude }) => ({ latitude, longitude }));
    // Pequeno atraso: no Android o mapa precisa estar com o tamanho final para enquadrar certo.
    const timer = setTimeout(() => mapRef.current?.fitToCoordinates(coordinates, { edgePadding: EDGE_PADDING, animated: true }), 300);
    return () => clearTimeout(timer);
  }, [stores]);

  const first = stores[0];

  return (
    <View className="overflow-hidden rounded-2xl border border-solar-line bg-solar-pale" style={{ height }}>
      <MapView
        ref={mapRef}
        // No iOS usa o Apple Maps, que não precisa de chave.
        provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
        style={{ flex: 1 }}
        // O app usa só o tema claro; sem isto o mapa segue o modo escuro do aparelho.
        userInterfaceStyle="light"
        initialRegion={
          first
            ? { latitude: first.latitude, longitude: first.longitude, latitudeDelta: 0.2, longitudeDelta: 0.2 }
            : undefined
        }
        showsUserLocation
        loadingEnabled
        toolbarEnabled={false}>
        {stores.map((store, index) => {
          const size = index === 0 ? 34 : 24;
          return (
            <Marker
              key={`${store.city}-${store.address}`}
              coordinate={{ latitude: store.latitude, longitude: store.longitude }}
              title={store.city}
              description={store.address}
              zIndex={index === 0 ? 2 : 1}
              // Imagem fixa: sem isto o Android redesenha cada marcador a todo quadro.
              tracksViewChanges={false}>
              <Image source={markerImage} style={{ width: size, height: size, opacity: index === 0 ? 1 : 0.85 }} resizeMode="contain" />
            </Marker>
          );
        })}
      </MapView>
    </View>
  );
}
