import { useLocalSearchParams } from 'expo-router';

import { formatDocument } from '@/utils/document';

/** CPF/CNPJ recebido da tela anterior, já formatado. */
export function useDocumentParam(): string {
  const { cpfcnpj } = useLocalSearchParams<{ cpfcnpj?: string }>();
  return cpfcnpj ? formatDocument(cpfcnpj) : '';
}
