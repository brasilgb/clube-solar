import { Platform } from 'react-native';

import { APP_VERSION } from '@/constants/app';
import appservice from '@/services/appservice';
import { getDeviceId } from '@/services/device';

import { call, failure, type Result } from '@/features/auth/api';

/**
 * Serviço que vai gravar o pedido de exclusão. Ainda não existe no serviceapp: até ele ser
 * publicado, o envio cai no erro de servidor e a tela mostra a mensagem de falha.
 */
export const DATA_DELETION_SERVICE = '(GRP_SOLICITA_EXCLUSAO)';

export type DataDeletionRequest = {
  /** Texto livre do cliente (mínimo de 20 caracteres, como no app da loja). */
  reason: string;
  /** Por onde a equipe retorna com a resposta. */
  email: string;
  phone: string;
};

/**
 * Envia para análise o pedido de exclusão dos dados do cliente logado.
 *
 * Corpo enviado (o cliente vem da `user-key` no header, como nas outras chamadas com login):
 * ```json
 * { "motivo": "texto livre", "email": "a@b.com",
 *   "telefone": "51999998888", "device": "<id do aparelho>", "deviceOs": "android",
 *   "versaoApp": "170" }
 * ```
 * Resposta esperada: o envelope padrão (`success`, `message`), com a mensagem que o app mostra
 * em caso de erro (com sucesso, a tela mostra o aviso de "pedido em análise").
 */
export async function requestDataDeletion(request: DataDeletionRequest): Promise<Result> {
  const body = await call(async () =>
    appservice.post(DATA_DELETION_SERVICE, {
      motivo: request.reason.trim(),
      email: request.email.trim(),
      telefone: request.phone.replace(/\D/g, ''),
      device: await getDeviceId(),
      deviceOs: Platform.OS,
      versaoApp: APP_VERSION.replace(/\D/g, ''),
    }),
  );
  if (!body.ok) return failure(body);
  return { ok: true, data: undefined, message: body.text };
}
