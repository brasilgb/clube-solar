import appservice from '@/services/appservice';

export type Coordinates = { latitude: number; longitude: number };

export type Store = {
  /** Ex.: "Salvador do Sul - RS". */
  city: string;
  address: string;
  email: string;
  /** Só dígitos com DDD, ex.: "5199537283". Vazio quando não há. */
  whatsapp: string;
  phone: string;
  manager: string;
  latitude: number;
  longitude: number;
  /** Distância em km até o ponto consultado, quando conhecida. */
  distanceKm?: number;
  /** Distância como o servidor descreve, ex.: "Menos de 1Km". */
  distanceLabel?: string;
};

type RawStore = {
  cidade?: string;
  endereco?: string;
  email?: string;
  whats?: string;
  telefone?: string;
  gerente?: string;
  latitude?: string;
  longitude?: string;
  distancia?: string;
};

type StoresResponse = { resposta?: { success?: boolean; message?: string; data?: RawStore | RawStore[] } };

const LOWERCASE_WORDS = new Set(['da', 'de', 'do', 'das', 'dos', 'e']);

/** "SAO PEDRO DA SERRA   - RS" → "Sao Pedro da Serra - RS". */
function formatCity(value: string): string {
  const [name, state] = value.split('-').map((part) => part.trim().replace(/\s+/g, ' '));
  const title = name
    .toLowerCase()
    .split(' ')
    .map((word, index) => (index > 0 && LOWERCASE_WORDS.has(word) ? word : word.charAt(0).toUpperCase() + word.slice(1)))
    .join(' ');
  return state ? `${title} - ${state.toUpperCase()}` : title;
}

/** "RUA JULIO DE CASTILHOS, 0120" → "Rua Julio de Castilhos, 120"; número "0000" vira "s/n". */
function formatAddress(value: string): string {
  return value
    .replace(/,\s*0+$/, ', s/n')
    .replace(/,\s*0+(\d+)$/, ', $1')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/(^|[\s,.(/-])([a-zà-ú])/g, (_, before: string, letter: string) => before + letter.toUpperCase())
    .replace(/ (Da|De|Do|Das|Dos|E) /g, (word) => word.toLowerCase())
    .replace(/, S\/N$/, ', s/n');
}

/** "(51)9953.7283" → "5199537283"; o servidor manda "(  )    .    " quando não há número. */
function phoneDigits(value?: string): string {
  const digits = (value ?? '').replace(/\D/g, '');
  return digits.length >= 10 ? digits : '';
}

function toStore(raw: RawStore): Store | null {
  const latitude = Number(raw.latitude);
  const longitude = Number(raw.longitude);
  if (!raw.cidade || !Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  return {
    city: formatCity(raw.cidade),
    address: formatAddress(raw.endereco ?? ''),
    email: (raw.email ?? '').trim().toLowerCase(),
    whatsapp: phoneDigits(raw.whats),
    phone: phoneDigits(raw.telefone),
    manager: raw.gerente ? formatCity(raw.gerente) : '',
    latitude,
    longitude,
    distanceLabel: raw.distancia?.trim() || undefined,
  };
}

function parseStores(data: StoresResponse['resposta']): Store[] {
  const list = Array.isArray(data?.data) ? data.data : data?.data ? [data.data] : [];
  return list.map(toStore).filter((store): store is Store => store !== null);
}

/** Distância em linha reta (fórmula de Haversine), em km. */
export function distanceKm(from: Coordinates, to: Coordinates): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(to.latitude - from.latitude);
  const dLon = toRad(to.longitude - from.longitude);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(from.latitude)) * Math.cos(toRad(to.latitude)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function withDistance(stores: Store[], origin: Coordinates): Store[] {
  return stores
    .map((store) => ({ ...store, distanceKm: distanceKm(origin, store) }))
    .sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0));
}

// A rede de lojas muda raramente: a lista vale pelo tempo em que o app fica aberto. Só uma
// resposta com lojas fica guardada; falha ou lista vazia são buscadas de novo.
let allStoresCache: Promise<Store[]> | null = null;

/** Todas as lojas da rede. */
export function fetchAllStores(): Promise<Store[]> {
  if (!allStoresCache) {
    const request = appservice.get<StoresResponse>('(GRP_CARREGA_LOJAS)').then(({ data }) => {
      const stores = parseStores(data?.resposta);
      if (stores.length === 0 && allStoresCache === request) allStoresCache = null;
      return stores;
    });
    request.catch(() => {
      if (allStoresCache === request) allStoresCache = null;
    });
    allStoresCache = request;
  }
  return allStoresCache;
}

/**
 * Loja da cidade do ponto informado e as 3 mais próximas, nessa ordem, com a distância
 * calculada pelo servidor. Se o (GRP_LOJAS_PROXIMA) falhar, calcula a partir da lista completa.
 */
export async function fetchNearbyStores(origin: Coordinates): Promise<{ stores: Store[]; fromServer: boolean }> {
  try {
    const { data } = await appservice.post<StoresResponse>('(GRP_LOJAS_PROXIMA)', {
      latitude: String(origin.latitude),
      longitude: String(origin.longitude),
      ibge: '',
    });
    const stores = parseStores(data?.resposta);
    if (data?.resposta?.success && stores.length > 0) {
      return { stores, fromServer: true };
    }
    console.log('GRP_LOJAS_PROXIMA sem lojas:', data?.resposta?.message);
  } catch (error) {
    console.log('Erro no GRP_LOJAS_PROXIMA:', error);
  }
  return { stores: withDistance(await fetchAllStores(), origin).slice(0, 4), fromServer: false };
}

/** Distância para exibir: a do servidor ("Menos de 1Km" → "Menos de 1 km") ou a calculada. */
export function formatDistance(store: Store): string | undefined {
  if (store.distanceLabel) return store.distanceLabel.replace(/(\d)\s*km/i, '$1 km');
  if (store.distanceKm === undefined) return undefined;
  if (store.distanceKm < 1) return 'Menos de 1 km';
  return `${store.distanceKm.toFixed(1).replace('.', ',')} km`;
}

/** "5199537283" → "(51) 9953-7283". */
export function formatPhone(digits: string): string {
  const ddd = digits.slice(0, 2);
  const number = digits.slice(2);
  return `(${ddd}) ${number.slice(0, number.length - 4)}-${number.slice(-4)}`;
}

export const storeLinks = {
  whatsapp: (store: Store) => `https://wa.me/55${store.whatsapp}`,
  call: (digits: string) => `tel:${digits}`,
  email: (store: Store) => `mailto:${store.email}`,
  route: (store: Store) =>
    `https://www.google.com/maps/dir/?api=1&destination=${store.latitude},${store.longitude}`,
};
