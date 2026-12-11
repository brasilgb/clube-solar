import axios, { type AxiosInstance } from 'axios';

/** Servidores do app. O local (porta 9090) só aceita HTTP; teste (8088) e produção (8086), HTTPS. */
const SERVERS = {
    local: 'http://172.16.1.67:9090/servicesgruposolar/servlet/isCobol/',
    teste: 'https://services.gruposolar.com.br:8088/servicesgruposolar/servlet/isCobol/',
    producao: 'https://services.gruposolar.com.br:8086/servicesgruposolar/servlet/isCobol/',
} as const;

export type ApiEnvironment = keyof typeof SERVERS;

/**
 * Ambiente dos servidores: EXPO_PUBLIC_API_ENV (local, teste ou producao), no .env ou nas variáveis
 * do EAS. Sem ela, o desenvolvimento usa o servidor local e o app publicado, sempre a produção.
 */
function apiEnvironment(): ApiEnvironment {
    const value = process.env.EXPO_PUBLIC_API_ENV;
    if (value && value in SERVERS) return value as ApiEnvironment;
    if (value) console.log(`EXPO_PUBLIC_API_ENV "${value}" desconhecido; usando o padrão.`);
    return __DEV__ ? 'local' : 'producao';
}

export const API_ENV = apiEnvironment();
export const API_URL = SERVERS[API_ENV];

const PAYMENT_ENDPOINTS = [
    '(WS_ORDEM_PAGAMENTO)',
    '(WS_TRANSACAO_PIX)',
    '(WS_ATUALIZA_ORDEM)',
    '(GRP_ORDEM_PAGAMENTO)',
    '(GRP_TRANSACAO_PIX)',
];

// Chave do cliente logado; vai no header `user-key` das chamadas que exigem login.
let userKey: string | null = null;

export function setUserKey(key: string | null) {
    userKey = key;
}

/** Renova a chave vencida (o servidor responde 401); devolve a chave nova ou null. */
type KeyRefresher = () => Promise<string | null>;
let keyRefresher: KeyRefresher | null = null;
// Várias chamadas recusadas ao mesmo tempo esperam uma única renovação.
let refreshing: Promise<string | null> | null = null;

export function setKeyRefresher(refresher: KeyRefresher | null) {
    keyRefresher = refresher;
}

export const REFRESH_KEY_ENDPOINT = '(LOG_USU_REFRESH_USER_KEY)';

/**
 * Cria um cliente HTTP que abre a sua sessão no servidor quando ela não existe.
 * O servidor guarda uma sessão por vez (cookie): sem a sessão certa ele responde 404,
 * então a chamada é repetida uma vez depois de abrir a sessão.
 */
function createService(sessionEndpoint: string, baseURL: string = API_URL): AxiosInstance {
    const service = axios.create({
        baseURL,
        withCredentials: true,
        timeout: 20000,
    });

    // Várias chamadas recusadas ao mesmo tempo esperam uma única abertura de sessão.
    let opening: Promise<unknown> | null = null;
    function openSession(): Promise<unknown> {
        opening ??= axios
            .get(`${baseURL}(${sessionEndpoint})`, { withCredentials: true, timeout: 20000 })
            .finally(() => {
                opening = null;
            });
        return opening;
    }

    service.interceptors.request.use(async (request) => {
        request.baseURL = baseURL;
        if (userKey && !request.headers.has('user-key')) {
            request.headers.set('user-key', userKey);
        }
        return request;
    });

    service.interceptors.response.use(
        response => response,
        async error => {
            const originalRequest = error.config;
            const requestUrl = String(originalRequest?.url ?? '');

            // Chave vencida: renova uma vez e repete a chamada. O 401 vem do portão de acesso,
            // antes de o servidor fazer qualquer coisa, então repetir é seguro mesmo em pagamentos.
            if (
                error.response?.status === 401 &&
                originalRequest &&
                !originalRequest._keyRefreshed &&
                originalRequest.headers?.has('user-key') &&
                !requestUrl.includes(REFRESH_KEY_ENDPOINT) &&
                keyRefresher
            ) {
                originalRequest._keyRefreshed = true;
                refreshing ??= keyRefresher().finally(() => {
                    refreshing = null;
                });
                const newKey = await refreshing;
                if (!newKey) return Promise.reject(error);
                originalRequest.headers.set('user-key', newKey);
                // A renovação passa pela sessão (loginUsuarios) e pode tirar a deste serviço:
                // a chamada repetida volta a ter direito a reabrir a sessão.
                originalRequest._sessionRetry = false;
                return service.request(originalRequest);
            }

            const isPaymentRequest = PAYMENT_ENDPOINTS.some(endpoint =>
                requestUrl.includes(endpoint),
            );

            // Sem a sessão certa o servidor responde 404 antes de executar qualquer coisa: reabrir
            // e repetir é seguro para toda chamada. Nos demais erros (tempo esgotado, queda de rede,
            // 5xx) o servidor pode já ter gravado: só as consultas (GET) são repetidas, e nunca os
            // endpoints financeiros.
            const sessionMissing = error.response?.status === 404;
            const isRead = String(originalRequest?.method ?? '').toLowerCase() === 'get';
            const canRetry = sessionMissing || (isRead && !isPaymentRequest);
            if (!originalRequest || originalRequest._sessionRetry || !canRetry) {
                return Promise.reject(error);
            }

            originalRequest._sessionRetry = true;
            console.log(`Abrindo a sessão (${sessionEndpoint}) com o servidor novamente`);

            try {
                await openSession();
            } catch {
                return Promise.reject(error);
            }

            return service.request(originalRequest);
        },
    );

    return service;
}

/** Serviços do app (GRP_*): sessão (serviceapp). */
const appservice = createService('serviceapp');

/** Login, senha e biometria (LOG_USU_*): sessão (loginUsuarios). */
export const authservice = createService('loginUsuarios');

/** Documentos para assinar (WS_SIGNATURES_BY_CUSTOMER): sessão (docscanner). */
// O servidor local não tem a tabela de assinaturas (SIG068): no ambiente local usa o de teste.
export const docscannerservice = createService('docscanner', API_ENV === 'local' ? SERVERS.teste : API_URL);

export default appservice;
