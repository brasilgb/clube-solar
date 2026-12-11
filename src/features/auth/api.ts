import { Platform } from 'react-native';
import { isAxiosError } from 'axios';

import { APP_VERSION } from '@/constants/app';

import appservice, { authservice, REFRESH_KEY_ENDPOINT } from '@/services/appservice';
import { getPushToken } from '@/features/notifications/push-token';

export const SERVER_ERROR = 'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.';
export const SESSION_EXPIRED = 'Sua sessão expirou. Entre novamente.';

/** Sessão do cliente devolvida pelo LOG_USU_VALIDATE_CLIENT. */
export type ClientSession = {
  cpfcnpj: string;
  clientCode: string;
  clientName: string;
  userKey: string;
  refreshKey: string;
  /** Ex.: "2026-11-13T18:30:00". */
  expireTimestamp: string;
};

type Envelope = { success?: boolean; message?: string; errorMessage?: string; [key: string]: unknown };

/** O servidor embrulha a resposta em `client`, `recover`, `resposta`…; devolve o conteúdo. */
function unwrap(data: unknown): Envelope {
  if (!data || typeof data !== 'object') return {};
  const body = data as Record<string, unknown>;
  if ('success' in body) return body as Envelope;
  const inner = Object.values(body).find((value) => value && typeof value === 'object' && 'success' in value);
  return (inner as Envelope) ?? {};
}

function messageOf(body: Envelope, fallback = SERVER_ERROR): string {
  const text = String(body.message ?? body.errorMessage ?? '').trim();
  return text || fallback;
}

/**
 * Faz a chamada e devolve o conteúdo da resposta. `expired`: chave de acesso recusada (401).
 * `noResponse`: o servidor não respondeu (sem rede, tempo esgotado), então nada foi recusado.
 */
export async function call(
  request: () => Promise<{ data: unknown }>,
): Promise<Envelope & { ok: boolean; text: string; expired?: true; noResponse?: true }> {
  try {
    const { data } = await request();
    const body = unwrap(data);
    return { ...body, ok: body.success === true, text: messageOf(body, '') };
  } catch (error) {
    if (!isAxiosError(error)) {
      console.log('Erro na chamada ao servidor:', error);
      return { ok: false, text: SERVER_ERROR };
    }
    console.log('Erro na chamada ao servidor:', error.config?.url, error.message, error.response?.data ?? '');
    if (error.response?.status === 401) {
      return { ok: false, text: SESSION_EXPIRED, expired: true };
    }
    // O servidor costuma explicar o erro no corpo da resposta; sem isso, é falha de conexão.
    if (!error.response) return { ok: false, text: SERVER_ERROR, noResponse: true };
    return { ok: false, text: messageOf(unwrap(error.response.data)) };
  }
}

/**
 * `expired`: o servidor recusou a chave de acesso; o cliente precisa entrar de novo.
 * `refused`: o login não confere. O servidor responde igual para CPF/CNPJ sem cadastro, sem senha
 * ou com senha errada; quem diferencia é o `createClientPassword`.
 */
export type Result<T = undefined> =
  | { ok: true; data: T; message: string }
  | { ok: false; message: string; expired?: true; refused?: true };

/** Resultado de falha a partir da resposta do `call`, preservando o aviso de sessão expirada. */
export function failure(body: { text: string; expired?: true }): { ok: false; message: string; expired?: true } {
  return { ok: false, message: body.text || SERVER_ERROR, ...(body.expired ? { expired: true as const } : {}) };
}

/** Monta a sessão a partir da resposta dos logins de cliente (senha ou aparelho). */
function sessionFrom(body: Envelope, cpfcnpj: string): ClientSession | null {
  if (typeof body.userKey !== 'string' || !body.userKey) return null;
  return {
    cpfcnpj,
    clientCode: String(body.clientCode ?? ''),
    clientName: String(body.clientName ?? '').trim(),
    userKey: body.userKey,
    refreshKey: String(body.refreshKey ?? ''),
    expireTimestamp: String(body.expireTimestamp ?? ''),
  };
}

export async function validateClient(cpfcnpj: string, password: string): Promise<Result<ClientSession>> {
  const body = await call(() => authservice.post('(LOG_USU_VALIDATE_CLIENT)', { cpfcnpj, password }));
  const session = body.ok ? sessionFrom(body, cpfcnpj) : null;
  if (!session) {
    return { ok: false, message: body.text || SERVER_ERROR, ...(/senha inv/i.test(body.text) ? { refused: true as const } : {}) };
  }
  return { ok: true, message: body.text, data: session };
}

/**
 * Login por biometria (LOG_USU_VALIDATE_CLIENT_DEVICE): o servidor aceita o CPF/CNPJ junto com o
 * aparelho que o cliente vinculou ao entrar com senha (`registerDevice`).
 */
export async function validateClientDevice(cpfcnpj: string, deviceId: string): Promise<Result<ClientSession>> {
  const body = await call(() => authservice.post('(LOG_USU_VALIDATE_CLIENT_DEVICE)', { cpfcnpj, deviceId }));
  const session = body.ok ? sessionFrom(body, cpfcnpj) : null;
  if (!session) return { ok: false, message: body.text || 'Não foi possível entrar com a biometria. Entre com a sua senha.' };
  return { ok: true, message: body.text, data: session };
}

/** Vincula este aparelho ao cliente logado (GRP_GRAVA_DEVICE, com a `user-key`). */
export async function registerDevice(deviceId: string): Promise<Result> {
  const body = await call(() =>
    appservice.post('(GRP_GRAVA_DEVICE)', {
      deviceId,
      // Vazio até o app ter a permissão e o token do Firebase (usePushNotifications).
      pushToken: getPushToken(),
      deviceOs: Platform.OS,
      versaoApp: APP_VERSION.replace(/\D/g, ''),
    }),
  );
  if (!body.ok) return failure(body);
  return { ok: true, data: undefined, message: body.text };
}

export type RenewedKey = Pick<ClientSession, 'userKey' | 'refreshKey' | 'expireTimestamp'>;

/**
 * `refused`: o servidor não aceita mais a refreshKey, só um novo login resolve.
 * `unreachable`: não houve resposta (sem rede, servidor fora); a refreshKey pode continuar valendo.
 */
export type RenewResult = { kind: 'renewed'; key: RenewedKey } | { kind: 'refused' } | { kind: 'unreachable' };

/** Troca a refreshKey por uma chave nova (LOG_USU_REFRESH_USER_KEY). */
export async function renewUserKey(refreshKey: string): Promise<RenewResult> {
  if (!refreshKey) return { kind: 'refused' };
  const body = await call(() => authservice.get(REFRESH_KEY_ENDPOINT, { headers: { 'refresh-key': refreshKey } }));
  if (!body.ok) return { kind: body.noResponse ? 'unreachable' : 'refused' };
  if (typeof body.userKey !== 'string' || !body.userKey) return { kind: 'refused' };
  return {
    kind: 'renewed',
    key: {
      userKey: body.userKey,
      refreshKey: String(body.refreshKey ?? refreshKey),
      expireTimestamp: String(body.expireTimestamp ?? ''),
    },
  };
}

export type RecoverResult =
  | { kind: 'sent'; message: string; email: string }
  | { kind: 'noPassword'; message: string }
  | { kind: 'error'; message: string };

/**
 * Envia o link de redefinição pelo SERVICEAPP local (`WS_RECUPERA-SENHA`).
 * Sem senha cadastrada, o cliente precisa fazer o primeiro acesso.
 */
export async function recoverPassword(cpfcnpj: string): Promise<RecoverResult> {
  const body = await call(() => appservice.post('(WS_RECUPERA-SENHA)', { cpfcnpj }));
  if (body.ok) return { kind: 'sent', message: body.text, email: String(body.email ?? '').trim() };
  if (/n[ãa]o possui senha/i.test(body.text)) return { kind: 'noPassword', message: body.text };
  return { kind: 'error', message: body.text || SERVER_ERROR };
}

/** `notClient`: CPF/CNPJ sem cadastro nas lojas. `hasPassword`: já tem senha no app. */
export type CreatePasswordResult =
  | { ok: true; message: string; data: { email: string } }
  | { ok: false; message: string; reason?: 'notClient' | 'hasPassword' };

/** Cliente da loja sem senha no app: recebe por e-mail o link para criar a senha. */
export async function createClientPassword(input: {
  cpfcnpj: string;
  emailCliente: string;
  celularCliente: string;
}): Promise<CreatePasswordResult> {
  const body = await call(() => authservice.post('(LOG_USU_CREATE_CLIENT_PASSWORD)', input));
  if (!body.ok) {
    if (/sem cadastro/i.test(body.text)) return { ok: false, message: body.text, reason: 'notClient' };
    if (/tem senha/i.test(body.text)) return { ok: false, message: body.text, reason: 'hasPassword' };
    return { ok: false, message: body.text || SERVER_ERROR };
  }
  return { ok: true, message: body.text, data: { email: String(body.email ?? '').trim() } };
}

/** Troca a senha do cliente logado; o servidor confere a senha atual. */
export async function changePassword(currentPassword: string, newPassword: string): Promise<Result> {
  const body = await call(() =>
    authservice.post('(LOG_USU_CHANGE_CLIENT_PASSWORD)', { senhaAnterior: currentPassword, senha: newPassword }),
  );
  if (!body.ok) return failure(body);
  return { ok: true, message: body.text, data: undefined };
}

export type FirstAccessInput = {
  cpfcnpj: string;
  nomeCliente: string;
  enderecoCliente: string;
  /** Só dígitos. */
  cepCliente: number;
  cidadeCliente: string;
  ufCliente: string;
  /** "(51) 99999-9999". */
  celularCliente: string;
  emailCliente: string;
  /** DDMMAAAA. */
  nascimentoCliente: number;
};

/** Pré-cadastro de quem ainda não é cliente das Lojas Solar. */
export async function firstAccess(input: FirstAccessInput): Promise<Result> {
  const body = await call(() => appservice.post('(GRP_PRIMEIRO_ACESSO)', input));
  if (!body.ok) return { ok: false, message: body.text || SERVER_ERROR };
  return { ok: true, message: body.text, data: undefined };
}

export type City = { name: string; ibge: string };

/** Municípios de uma UF. */
export async function fetchCities(uf: string): Promise<City[]> {
  const body = await call(() => appservice.post('(GRP_CARREGA_CIDADE)', { tipo: 'M', uf }));
  const list = Array.isArray(body.data) ? (body.data as { cidade?: string; ibge?: unknown }[]) : [];
  return list
    .filter((item) => item.cidade)
    .map((item) => ({ name: String(item.cidade).trim(), ibge: String(item.ibge ?? '') }));
}

/** Uma foto por chamada: o servidor usa a primeira que vier preenchida. */
export async function uploadClientImage(field: string, base64: string): Promise<Result> {
  const body = await call(() => appservice.post('(GRP_IMAGENS_CLIENTE)', { [field]: base64 }));
  if (!body.ok) return failure(body);
  return { ok: true, message: body.text, data: undefined };
}
