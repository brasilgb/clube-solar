import { File } from 'expo-file-system';

import { uploadClientImage } from '@/features/auth/api';
import {
  clearPendingDocuments,
  DOCUMENT_FIELDS,
  getPendingDocuments,
  type PendingDocuments,
  readSerasaCaptureFile,
  savePendingDocuments,
} from '@/features/auth/pending-documents';
import { captureImage, sendSerasaCapture, type SerasaStep } from '@/features/identity/serasa-capture';

/** Captura da Serasa do cadastro: validação (GRP_SERASA_CAPTURA) e, no documento, a foto também. */
async function sendSerasa(key: SerasaStep, uri: string): Promise<boolean> {
  const capture = await readSerasaCaptureFile(uri);
  const validation = await sendSerasaCapture(key, capture);
  if (!validation.ok) {
    console.log(`[serasa] Falha ao enviar a captura "${key}":`, validation.message);
    return false;
  }
  const image = captureImage(capture);
  if (key === 'documento' && image) {
    const upload = await uploadClientImage(DOCUMENT_FIELDS.documento, image);
    if (!upload.ok) {
      console.log('Falha ao enviar a foto do documento:', upload.message);
      return false;
    }
  }
  return true;
}

/**
 * Envia, em segundo plano, o que foi capturado no cadastro (antes de existir login).
 * Mantém o que falhar guardado para tentar de novo no próximo login.
 */
export async function sendPendingDocuments(cpfcnpj: string): Promise<void> {
  const pending = await getPendingDocuments(cpfcnpj);
  if (!pending) return;

  const remaining: PendingDocuments = { images: { ...pending.images }, serasa: { ...pending.serasa } };
  const sentSerasa: PendingDocuments['serasa'] = {};

  for (const [key, uri] of Object.entries(pending.images) as [keyof typeof DOCUMENT_FIELDS, string][]) {
    try {
      const result = await uploadClientImage(DOCUMENT_FIELDS[key], await new File(uri).base64());
      if (result.ok) delete remaining.images[key];
      else console.log(`Falha ao enviar o documento "${key}":`, result.message);
    } catch (error) {
      console.log(`Erro ao ler/enviar o documento "${key}":`, error);
    }
  }

  for (const [key, uri] of Object.entries(pending.serasa) as [SerasaStep, string][]) {
    try {
      if (await sendSerasa(key, uri)) {
        delete remaining.serasa[key];
        sentSerasa[key] = uri;
      }
    } catch (error) {
      console.log(`[serasa] Erro ao ler/enviar a captura "${key}":`, error);
    }
  }

  // Os arquivos das capturas enviadas já não servem.
  await clearPendingDocuments(sentSerasa);
  if (Object.keys(remaining.images).length > 0 || Object.keys(remaining.serasa).length > 0) {
    // Guarda só o que falhou, para não reenviar o que já deu certo na próxima tentativa.
    await savePendingDocuments(cpfcnpj, remaining);
    console.log('Documentos ainda pendentes:', [...Object.keys(remaining.images), ...Object.keys(remaining.serasa)]);
  }
}
