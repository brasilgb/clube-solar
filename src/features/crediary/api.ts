import type { ClientData } from '@/features/account/api';
import { call, failure, type Result } from '@/features/auth/api';
import appservice from '@/services/appservice';

// Todas as chamadas daqui exigem login: o appservice manda a chave do cliente no header `user-key`.

const text = (value: unknown) => (value == null ? '' : String(value).trim());

/** Dados do crediário; chegam junto com o cadastro do cliente (GRP_CARREGA_CLIENTE). */
export type CrediaryInput = Pick<
  ClientData,
  | 'nomeMae'
  | 'sexo'
  | 'escolaridade'
  | 'localTrabalho'
  | 'estadoCivil'
  | 'nomeConjuge'
  | 'cpfConjuge'
  | 'profissao'
  | 'renda'
>;

export async function saveCrediary(input: CrediaryInput): Promise<Result> {
  const body = await call(() => appservice.post('(GRP_CREDIARIO_CLIENTE)', input));
  if (!body.ok) return failure(body);
  return { ok: true, message: body.text, data: undefined };
}

export type CrediaryOptions = { escolaridade: string[]; estadoCivil: string[]; profissao: string[] };

/** Lista de um dos cadastros auxiliares; cada item vem como `{ <campo>: "Texto" }`. */
async function fetchList(endpoint: string, field: keyof CrediaryOptions): Promise<string[]> {
  const body = await call(() => appservice.get(`(${endpoint})`));
  const list = Array.isArray(body.data) ? body.data : body.data ? [body.data] : [];
  return (list as Record<string, unknown>[]).map((item) => text(item?.[field])).filter(Boolean);
}

/** Opções dos campos de escolha do crediário. Uma lista que falhar volta vazia. */
export async function fetchCrediaryOptions(): Promise<CrediaryOptions> {
  const [escolaridade, estadoCivil, profissao] = await Promise.all([
    fetchList('GRP_ESCOLARIDADE', 'escolaridade'),
    fetchList('GRP_ESTADO_CIVIL', 'estadoCivil'),
    fetchList('GRP_PROFISSAO', 'profissao'),
  ]);
  return { escolaridade, estadoCivil, profissao };
}
