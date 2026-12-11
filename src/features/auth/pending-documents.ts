import { File, Paths } from 'expo-file-system';
import * as SecureStore from 'expo-secure-store';

import type { SerasaCapture, SerasaStep } from '@/features/identity/serasa-capture';

/**
 * Chave JSON que o GRP_IMAGENS_CLIENTE espera para cada foto. "selfCliente" foi
 * confirmado numa chamada real; os outros são os nomes do WS_IMAGENS_CLIENTE no COBOL
 * do solar-app (imagens-in) e ainda precisam ser confirmados num envio de teste.
 */
export const DOCUMENT_FIELDS = {
  self: 'selfCliente',
  documento: 'Documento',
  assinatura: 'Assinatura',
  endereco: 'Endereco',
  renda: 'Renda',
} as const;

export type DocumentKey = keyof typeof DOCUMENT_FIELDS;

/**
 * O que ficou do cadastro para enviar depois do primeiro login: o caminho de cada foto da câmera e
 * o arquivo de cada captura da Serasa (payload + imagens, grande demais para o SecureStore).
 */
export type PendingDocuments = {
  images: Partial<Record<DocumentKey, string>>;
  serasa: Partial<Record<SerasaStep, string>>;
};

type Stored = PendingDocuments & { cpfcnpj: string };

const STORAGE_KEY = 'clube-solar.pending-documents';

/** Grava a captura da Serasa num arquivo do app e devolve o caminho. */
export function saveSerasaCaptureFile(key: SerasaStep, capture: SerasaCapture): string {
  const file = new File(Paths.document, `serasa-${key}.json`);
  if (file.exists) file.delete();
  file.create();
  file.write(JSON.stringify(capture));
  return file.uri;
}

export async function readSerasaCaptureFile(uri: string): Promise<SerasaCapture> {
  return JSON.parse(await new File(uri).text()) as SerasaCapture;
}

function deleteFile(uri: string) {
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch (error) {
    console.log('Erro ao apagar arquivo pendente:', error);
  }
}

/** Guarda só caminhos (não as imagens) até o cliente conseguir logar. */
export async function savePendingDocuments(cpfcnpj: string, pending: PendingDocuments) {
  const data: Stored = { cpfcnpj, ...pending };
  await SecureStore.setItemAsync(STORAGE_KEY, JSON.stringify(data));
}

/** Documentos pendentes deste CPF/CNPJ, se houver. */
export async function getPendingDocuments(cpfcnpj: string): Promise<PendingDocuments | null> {
  const stored = await SecureStore.getItemAsync(STORAGE_KEY);
  if (!stored) return null;
  try {
    const data = JSON.parse(stored) as Stored;
    if (data.cpfcnpj !== cpfcnpj) return null;
    return { images: data.images ?? {}, serasa: data.serasa ?? {} };
  } catch {
    return null;
  }
}

/** Apaga o registro e os arquivos das capturas da Serasa que ainda estavam guardados. */
export async function clearPendingDocuments(serasa: PendingDocuments['serasa'] = {}) {
  Object.values(serasa).forEach((uri) => uri && deleteFile(uri));
  await SecureStore.deleteItemAsync(STORAGE_KEY);
}
