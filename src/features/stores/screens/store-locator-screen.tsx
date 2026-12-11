import { type ComponentRef, memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, Text, TextInput, View } from 'react-native';
import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DrawerHeader } from '@/components/drawer-header';
import { Icon, type IconName } from '@/components/icon';
import { palette } from '@/constants/palette';

import {
  fetchAllStores,
  fetchNearbyStores,
  formatDistance,
  formatPhone,
  storeLinks,
  type Coordinates,
  type Store,
} from '@/features/stores/stores';
import { StoresMap } from '@/features/stores/components/stores-map';
import { useDeviceLocation } from '@/features/stores/use-device-location';
import { normalizeSearch } from '@/utils/search';

function open(url: string) {
  Linking.openURL(url).catch((error) => console.log('Erro ao abrir link:', error));
}

const EMPTY_STORES: Store[] = [];
const storeKey = (store: Store) => `${store.city}-${store.address}`;
// Três casas (~100 m): a última posição conhecida e a atual chegam em seguida e quase iguais, e
// não devem virar duas buscas.
const originKey = (origin: Coordinates) => `${origin.latitude.toFixed(3)},${origin.longitude.toFixed(3)}`;

export function StoreLocatorScreen() {
  const location = useDeviceLocation();
  const [allStores, setAllStores] = useState<Store[]>([]);
  const [loadingAll, setLoadingAll] = useState(true);
  const [failed, setFailed] = useState(false);
  // Cidade escolhida na busca; sem escolha, vale a localização do aparelho.
  const [chosen, setChosen] = useState<Store | null>(null);
  const [nearby, setNearby] = useState<{ key: string; stores: Store[] } | null>(null);
  const [query, setQuery] = useState('');
  const searchRef = useRef<ComponentRef<typeof TextInput>>(null);
  const listRef = useRef<FlashListRef<Store>>(null);

  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetchAllStores()
      .then((stores) => {
        if (cancelled) return;
        setAllStores(stores);
        setFailed(false);
      })
      .catch((error) => {
        console.log('Erro ao carregar as lojas:', error);
        if (!cancelled) setFailed(true);
      })
      .finally(() => !cancelled && setLoadingAll(false));
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  function retryAll() {
    setLoadingAll(true);
    setFailed(false);
    setAttempt((value) => value + 1);
  }

  const origin: Coordinates | null = chosen ?? location.coords;
  const currentKey = origin ? originKey(origin) : null;

  useEffect(() => {
    if (!origin) return;
    const key = originKey(origin);
    let cancelled = false;
    fetchNearbyStores(origin)
      .then(({ stores }) => !cancelled && setNearby({ key, stores }))
      .catch((error) => {
        console.log('Erro ao buscar lojas próximas:', error);
        // Sem isto a tela ficaria para sempre em "Buscando as lojas mais próximas…".
        if (!cancelled) setNearby({ key, stores: [] });
      });
    return () => {
      cancelled = true;
    };
    // `currentKey` resume a origem; evita refazer a busca a cada nova referência do objeto.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentKey]);

  const nearbyStores = nearby && nearby.key === currentKey ? nearby.stores : [];
  const loadingNearby = origin !== null && nearby?.key !== currentKey;

  const search = normalizeSearch(query);
  const searchResults = useMemo(
    () => (search ? allStores.filter((store) => normalizeSearch(`${store.city} ${store.address}`).includes(search)) : []),
    [allStores, search],
  );

  const chooseCity = useCallback((store: Store) => {
    setChosen(store);
    setQuery('');
    searchRef.current?.blur();
  }, []);

  /** "Como Chegar" de outra loja: ela vira a cidade consultada e o mapa mostra as 3 próximas a ela. */
  function goToStore(store: Store) {
    chooseCity(store);
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
  }

  function backToMyLocation() {
    setChosen(null);
    if (!location.coords) location.refresh();
  }

  const nearest = nearbyStores[0];
  const others = nearbyStores.slice(1);
  const showAllStores = !origin && !loadingAll && !failed;
  const searching = search.length > 0 && !loadingAll && !failed;
  // Só a lista de cidades pode ser longa (a rede inteira): ela é a parte virtualizada da tela.
  const cityRows = searching ? searchResults : search.length === 0 && showAllStores ? allStores : EMPTY_STORES;

  return (
    <SafeAreaView className="flex-1 bg-solar-background" edges={['bottom']}>
      <DrawerHeader />
      <FlashList
        ref={listRef}
        data={cityRows}
        keyExtractor={storeKey}
        renderItem={({ item }) => (
          <View className="mx-auto w-full max-w-xl px-4 pb-3">
            <CityRow store={item} onChoose={chooseCity} />
          </View>
        )}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 28 }}
        ListHeaderComponent={
        <View className="mx-auto w-full max-w-xl gap-5 px-4 pb-3 pt-5">
          <View>
            <Text className="text-xs font-bold uppercase tracking-wider text-solar-orange">Clube Solar</Text>
            <Text className="text-2xl font-extrabold text-solar-navy">Localizador de Lojas</Text>
          </View>

          <View className="gap-3 rounded-2xl bg-solar-pale p-4">
            <View className="flex-row items-center gap-2">
              <Icon name="pin" size={22} color={palette.blue} />
              <Text className="flex-1 text-base font-bold text-solar-navy">Sua região selecionada</Text>
            </View>

            {nearest ? (
              <View className="gap-3 rounded-xl bg-white p-3">
                <View>
                  <Text className="text-[11px] font-bold uppercase tracking-wider text-solar-muted">
                    {chosen ? 'Município escolhido' : 'Município atual'}
                  </Text>
                  <Text className="text-lg font-extrabold text-solar-navy">{nearest.city}</Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Alterar município"
                  onPress={() => searchRef.current?.focus()}
                  className="min-h-11 items-center justify-center rounded-xl bg-solar-orange px-4 py-3 active:opacity-80">
                  <Text className="text-sm font-bold text-white">Alterar município</Text>
                </Pressable>
              </View>
            ) : (
              <LocationStatusRow status={location.status} loading={loadingNearby} onRetry={location.refresh} />
            )}

            <View className="h-12 flex-row items-center rounded-xl bg-white px-3">
              <Icon name="search" size={20} color={palette.muted} />
              <TextInput
                ref={searchRef}
                accessibilityLabel="Buscar cidade"
                placeholder="Buscar por cidade ou endereço..."
                placeholderTextColor="#94A3B8"
                value={query}
                onChangeText={setQuery}
                autoCorrect={false}
                returnKeyType="search"
                className="ml-2 h-full flex-1 text-base text-solar-navy"
              />
              {query.length > 0 ? (
                <Pressable accessibilityRole="button" accessibilityLabel="Limpar busca" onPress={() => setQuery('')} className="h-10 w-10 items-center justify-center">
                  <Text className="text-xl text-solar-muted">×</Text>
                </Pressable>
              ) : chosen ? (
                <Pressable accessibilityRole="button" accessibilityLabel="Usar minha localização" onPress={backToMyLocation} className="h-10 w-10 items-center justify-center">
                  <Icon name="myLocation" size={20} color={palette.blue} />
                </Pressable>
              ) : null}
            </View>
          </View>

          {loadingAll && <Loading text="Carregando lojas…" />}

          {!loadingAll && failed && (
            <View className="rounded-xl bg-red-50 p-4">
              <Text className="text-sm text-solar-red">Não foi possível carregar as lojas agora. Verifique sua conexão e tente novamente.</Text>
              <Pressable accessibilityRole="button" onPress={retryAll} className="min-h-11 justify-center self-start active:opacity-60">
                <Text className="text-sm font-bold text-solar-blue">Tentar de novo</Text>
              </Pressable>
            </View>
          )}

          {/* As linhas de cidade (busca ou todas as lojas) são os itens da lista, abaixo do cabeçalho. */}
          {searching && (
            <Section title="Escolha a cidade" aside={`${searchResults.length} ${searchResults.length === 1 ? 'loja' : 'lojas'}`}>
              {searchResults.length === 0 ? (
                <Text className="text-sm text-solar-muted">Nenhuma loja encontrada para “{query.trim()}”.</Text>
              ) : null}
            </Section>
          )}

          {search.length === 0 && (
            <>
              {loadingNearby && <Loading text="Buscando as lojas mais próximas…" />}

              {nearbyStores.length > 0 && (
                <Section title="Mapa das Lojas Solar" aside={`${nearbyStores.length} ${nearbyStores.length === 1 ? 'unidade' : 'unidades'}`}>
                  <StoresMap stores={nearbyStores} />
                </Section>
              )}

              {nearest && (
                <Section title="Loja mais próxima">
                  <NearestStoreCard store={nearest} />
                </Section>
              )}

              {others.length > 0 && (
                <Section title="Outras lojas na região" aside="Ordenado por proximidade">
                  {others.map((store) => (
                    <StoreCard key={storeKey(store)} store={store} onGo={() => goToStore(store)} />
                  ))}
                </Section>
              )}

              {showAllStores && allStores.length > 0 && <Section title="Todas as lojas" aside={`${allStores.length} lojas`} />}
            </>
          )}
        </View>
        }
      />
    </SafeAreaView>
  );
}

function Loading({ text }: { text: string }) {
  return (
    <View className="items-center py-8">
      <ActivityIndicator color={palette.blue} />
      <Text className="mt-2 text-sm text-solar-muted">{text}</Text>
    </View>
  );
}

/** Linha de cidade para escolher a região consultada. */
const CityRow = memo(function CityRow({ store, onChoose }: { store: Store; onChoose: (store: Store) => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Ver lojas perto de ${store.city}`}
      onPress={() => onChoose(store)}
      className="flex-row items-center gap-3 rounded-2xl border border-solar-line bg-solar-surface p-4 active:bg-solar-pale">
      <Icon name="store" size={22} color={palette.blue} />
      <View className="flex-1">
        <Text className="text-base font-bold text-solar-navy">{store.city}</Text>
        <Text className="text-xs text-solar-muted">{store.address}</Text>
      </View>
      <Icon name="chevron" size={20} color={palette.muted} />
    </Pressable>
  );
});

function LocationStatusRow({
  status,
  loading,
  onRetry,
}: {
  status: ReturnType<typeof useDeviceLocation>['status'];
  loading: boolean;
  onRetry: () => void;
}) {
  const text =
    status === 'loading'
      ? 'Buscando sua localização…'
      : status === 'denied'
        ? 'Permita o acesso à localização ou busque sua cidade abaixo.'
        : status === 'unavailable'
          ? 'Não conseguimos obter sua localização. Busque sua cidade abaixo.'
          : loading
            ? 'Buscando as lojas mais próximas…'
            : 'Não encontramos lojas perto de você. Busque sua cidade abaixo.';

  return (
    <View className="gap-3 rounded-xl bg-white p-3">
      <Text className="text-sm font-semibold text-solar-navy">{text}</Text>
      {status !== 'loading' && status !== 'ready' && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Usar minha localização"
          onPress={onRetry}
          className="min-h-11 flex-row items-center justify-center gap-1.5 rounded-xl bg-solar-orange px-3 py-2.5 active:opacity-80">
          <Icon name="myLocation" size={16} color={palette.white} />
          <Text className="text-xs font-bold text-white">Localizar</Text>
        </Pressable>
      )}
    </View>
  );
}

function Section({ title, aside, children }: { title: string; aside?: string; children?: React.ReactNode }) {
  return (
    <View className="gap-3">
      <View className="flex-row items-center justify-between">
        <Text className="text-lg font-bold text-solar-navy">{title}</Text>
        {aside && <Text className="text-xs text-solar-muted">{aside}</Text>}
      </View>
      {children}
    </View>
  );
}

function NearestStoreCard({ store }: { store: Store }) {
  const distance = formatDistance(store);
  const callNumber = store.phone || store.whatsapp;

  return (
    <View className="gap-4 rounded-2xl border border-solar-line bg-solar-surface p-4">
      <View className="flex-row items-start justify-between gap-3">
        <View className="flex-1">
          <Text className="text-xl font-extrabold text-solar-blue">{store.city}</Text>
          <Text className="text-sm text-solar-muted">{store.address}</Text>
        </View>
        {distance && <Text className="text-base font-extrabold text-solar-orange">{distance}</Text>}
      </View>

      <View className="gap-2">
        {store.whatsapp ? <InfoRow icon="chat" text={`WhatsApp ${formatPhone(store.whatsapp)}`} /> : null}
        {store.phone ? <InfoRow icon="phone" text={formatPhone(store.phone)} /> : null}
        {store.email ? <InfoRow icon="mail" text={store.email} onPress={() => open(storeLinks.email(store))} /> : null}
        {store.manager ? <InfoRow icon="person" text={`Gerente: ${store.manager}`} /> : null}
      </View>

      {store.whatsapp ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => open(storeLinks.whatsapp(store))}
          className="h-12 flex-row items-center justify-center gap-2 rounded-xl bg-green-600 active:opacity-80">
          <Icon name="chat" size={20} color={palette.white} />
          <Text className="text-sm font-bold text-white">Chamar Vendedor no WhatsApp</Text>
        </Pressable>
      ) : null}

      <View className="flex-row gap-3">
        <Pressable
          accessibilityRole="button"
          onPress={() => open(storeLinks.route(store))}
          className="h-12 flex-1 flex-row items-center justify-center gap-2 rounded-xl bg-[#002B5C] active:opacity-80">
          <Icon name="directions" size={18} color={palette.white} />
          <Text className="text-sm font-bold text-white">Traçar Rota</Text>
        </Pressable>
        {callNumber ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => open(storeLinks.call(callNumber))}
            className="h-12 flex-1 flex-row items-center justify-center gap-2 rounded-xl bg-solar-pale active:opacity-80">
            <Icon name="phone" size={18} color={palette.blue} />
            <Text className="text-sm font-bold text-solar-blue">Ligar Agora</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

function InfoRow({ icon, text, onPress }: { icon: IconName; text: string; onPress?: () => void }) {
  const content = (
    <View className="flex-row items-center gap-2">
      <Icon name={icon} size={18} color={palette.blue} />
      <Text className={`flex-1 text-sm ${onPress ? 'text-solar-blue' : 'text-solar-navy'}`}>{text}</Text>
    </View>
  );
  return onPress ? (
    <Pressable accessibilityRole="link" onPress={onPress} className="active:opacity-70">
      {content}
    </Pressable>
  ) : (
    content
  );
}

function StoreCard({ store, onGo }: { store: Store; onGo: () => void }) {
  const distance = formatDistance(store);
  const callNumber = store.phone || store.whatsapp;

  return (
    <View className="gap-3 rounded-2xl border border-solar-line bg-solar-surface p-4">
      <View className="flex-row items-start justify-between gap-3">
        <View className="flex-1">
          <Text className="text-base font-extrabold text-solar-navy">{store.city}</Text>
          <Text className="text-xs text-solar-muted">{store.address}</Text>
        </View>
        {distance && <Text className="text-sm font-extrabold text-solar-navy">{distance}</Text>}
      </View>
      <View className="flex-row gap-3">
        {callNumber ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Ligar para a loja de ${store.city}`}
            onPress={() => open(storeLinks.call(callNumber))}
            className="h-11 flex-1 flex-row items-center justify-center gap-2 rounded-xl bg-solar-pale active:opacity-80">
            <Icon name="phone" size={16} color={palette.blue} />
            <Text className="text-sm font-bold text-solar-blue">Ligar</Text>
          </Pressable>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Ver no mapa a loja de ${store.city} e as lojas próximas`}
          onPress={onGo}
          className="h-11 flex-1 flex-row items-center justify-center gap-2 rounded-xl bg-solar-blue active:opacity-80">
          <Icon name="directions" size={16} color={palette.white} />
          <Text className="text-sm font-bold text-white">Como Chegar</Text>
        </Pressable>
      </View>
    </View>
  );
}
