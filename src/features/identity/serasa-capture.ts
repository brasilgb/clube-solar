import { call, failure, type Result } from '@/features/auth/api';
import appservice from '@/services/appservice';
import { requestCameraPermission } from '@/utils/permissions';

import { type SerasaCapture, serasaIdfAvailable, startDocumentScan, startLiveness } from '../../../modules/serasa-idf';

export type { SerasaCapture };

/**
 * Serviço que vai receber as capturas da Serasa e validá-las na API da Serasa (o `payload` só vale
 * lá). Ainda não existe no serviceapp: até ser publicado, o envio volta erro e a foto não conta.
 */
export const SERASA_CAPTURE_SERVICE = '(GRP_SERASA_CAPTURA)';

/** Passos dos "Documentos e selfie" que usam a Serasa: selfie (prova de vida FaceTec) e RG/CNH. */
export type SerasaStep = 'self' | 'documento';

/** Documentos de identidade aceitos na captura (físicos e digitais). */
const IDENTITY_DOCUMENTS = ['rg', 'cnh', 'cin', 'cnhdig', 'cindig'] as const;

/** O passo usa a Serasa neste build (sem o SDK, tudo continua pela câmera do aparelho). */
export function usesSerasa(key: string): key is SerasaStep {
  return serasaIdfAvailable && (key === 'self' || key === 'documento');
}

/** Texto de ajuda das linhas que usam a Serasa. */
export const SERASA_HINTS: Record<SerasaStep, string> = {
  self: 'Prova de vida: siga as instruções na tela.',
  documento: 'RG, CNH ou CIN, físico ou digital.',
};

/** Abre a captura da Serasa do passo. `null` quando o cliente fecha a tela. */
export async function captureSerasaStep(key: SerasaStep): Promise<SerasaCapture | null> {
  // O SDK da Serasa não pede a câmera: sem a permissão, a captura volta PERMISSION_NOT_GRANTED.
  const permission = await requestCameraPermission();
  if (!permission.granted) {
    throw new Error(
      permission.canAskAgain
        ? 'Permita o acesso à câmera para continuar.'
        : 'A câmera está bloqueada para o app. Libere nas configurações do aparelho para continuar.',
    );
  }

  try {
    return key === 'self' ? await startLiveness() : await startDocumentScan([...IDENTITY_DOCUMENTS]);
  } catch (error) {
    const code = (error as { code?: unknown } | null)?.code;
    if (typeof code === 'string' && /CANCEL/i.test(code)) return null;
    console.log('[serasa] Captura falhou:', error);
    if (typeof code === 'string' && code.startsWith('SETUP_')) {
      throw new Error('Não foi possível conectar ao serviço de verificação. Confira sua internet e tente novamente.');
    }
    throw new Error(
      key === 'self'
        ? 'Não foi possível concluir a prova de vida. Tente novamente.'
        : 'Não foi possível capturar o documento. Tente novamente.',
    );
  }
}

/** Primeira imagem da captura (o PDF da CNH digital não tem miniatura). */
export function captureImage(capture: SerasaCapture): string | undefined {
  return capture.files.find((file) => file.type === 'image')?.data;
}

/**
 * Envia a captura do cliente logado (cliente pela `user-key` no header).
 *
 * Corpo:
 * ```json
 * { "tipo": "liveness" | "documento", "payload": "<payload da Serasa>",
 *   "arquivos": [{ "tipo": "image" | "pdf", "base64": "..." }] }
 * ```
 * No liveness FaceTec (SDK 3.x) `arquivos` vem vazio: a imagem fica com a Serasa.
 */
export async function sendSerasaCapture(key: SerasaStep, capture: SerasaCapture): Promise<Result> {
  const body = await call(() =>
    appservice.post(SERASA_CAPTURE_SERVICE, {
      tipo: key === 'self' ? 'liveness' : 'documento',
      payload: capture.payload,
      arquivos: capture.files.map((file) => ({ tipo: file.type, base64: file.data })),
    }),
  );
  if (!body.ok) return failure(body);
  return { ok: true, data: undefined, message: body.text };
}
