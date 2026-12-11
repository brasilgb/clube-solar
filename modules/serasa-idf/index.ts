import { requireOptionalNativeModule } from 'expo';

/** Arquivo devolvido pela captura, em base64 e sem alteração (a Serasa recusa imagem recomprimida). */
export type SerasaFile = { type: 'image' | 'pdf'; data: string };

/** O `payload` vai para o backend, que valida a captura na API da Serasa. */
export type SerasaCapture = { payload: string; files: SerasaFile[] };

/** Documentos aceitos na captura (vazio: o SDK aceita todos). */
export type SerasaDocumentType =
  | 'cin'
  | 'cnh'
  | 'dni'
  | 'oab'
  | 'others'
  | 'rg'
  | 'rne'
  | 'rnm'
  | 'cnhdig'
  | 'cindig'
  | 'othersdig';

type NativeModule = {
  enabled: boolean;
  setup(): Promise<void>;
  startLiveness(): Promise<SerasaCapture>;
  startDocumentScan(documents: SerasaDocumentType[]): Promise<SerasaCapture>;
};

const native = requireOptionalNativeModule<NativeModule>('SerasaIdf');

/** O build tem o SDK da Serasa (módulo nativo presente e com as credenciais). */
export const serasaIdfAvailable = native?.enabled === true;

function requireNative(): NativeModule {
  if (!native || !native.enabled) throw Object.assign(new Error('SDK da Serasa indisponível neste build.'), { code: 'NOT_CONFIGURED' });
  return native;
}

/**
 * Troca de chaves com a Serasa. Chame uma vez na abertura do app: as capturas esperam por ela,
 * e rodar o setup junto com a captura deixa o SDK lento.
 */
export function setupSerasaIdf(): Promise<void> {
  return requireNative().setup();
}

/** Prova de vida (FaceTec). No SDK 3.x volta só o payload, sem imagens. */
export async function startLiveness(): Promise<SerasaCapture> {
  const sdk = requireNative();
  await sdk.setup();
  return sdk.startLiveness();
}

/** Captura de documento com as telas de instrução do SDK. */
export async function startDocumentScan(documents: SerasaDocumentType[] = []): Promise<SerasaCapture> {
  const sdk = requireNative();
  await sdk.setup();
  return sdk.startDocumentScan(documents);
}
