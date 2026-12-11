import axios from 'axios';
import { API_URL } from '@/services/appservice';

// Mesmo servidor do resto do app (local, teste ou produção, conforme o appservice).
const BASE_URL = API_URL;

// Endpoints financeiros não podem ser repetidos automaticamente:
// o servidor pode ter concluído a cobrança antes de ocorrer o erro de rede.
const PAYMENT_ENDPOINTS = ['(PAG_CARTAO_CREDITO)'];

const servicecart = axios.create({
    baseURL: BASE_URL,
    withCredentials: true,
    timeout: 20000,
});

// O servidor guarda uma sessão por vez (cookie) e o resto do app usa outras (serviceapp,
// loginUsuarios): qualquer chamada entre dois pagamentos tira a sessão (pagamentos). Sem ela o
// (PAG_CARTAO_CREDITO) responde 404, e como é financeiro não é repetido depois de uma falha. Por
// isso a sessão é aberta ANTES de cada chamada; só a abertura em andamento é compartilhada.
let sessionOpening: Promise<void> | null = null;

function ensureSession(): Promise<void> {
    if (!sessionOpening) {
        sessionOpening = axios
            .create({ baseURL: BASE_URL, withCredentials: true, timeout: 20000 })
            .get('(pagamentos)?company=1')
            .then(() => undefined)
            .finally(() => {
                sessionOpening = null;
            })
            .catch(error => {
                // Marca a falha como "nada foi cobrado ainda" para quem chama distinguir isto de
                // uma falha na cobrança em si (ex: em cartpayment.tsx, essa falha não deve travar
                // o formulário como se o cartão pudesse ter sido cobrado).
                error.isSessionPreflightError = true;
                throw error;
            });
    }
    return sessionOpening;
}

servicecart.interceptors.request.use(async request => {
    if (!String(request.url ?? '').includes('(pagamentos)')) {
        await ensureSession();
    }
    return request;
});

servicecart.interceptors.response.use(
    response => response,
    async error => {
        const originalRequest = error.config;
        const requestUrl = String(originalRequest?.url ?? '');
        const isPaymentRequest = PAYMENT_ENDPOINTS.some(endpoint =>
            requestUrl.includes(endpoint),
        );

        // 404 é a sessão errada: o servidor recusou antes de mandar qualquer coisa à operadora.
        // Quem chama trata como "nada foi cobrado" em vez de "não sabemos se cobrou".
        if (isPaymentRequest && error.response?.status === 404) error.isSessionPreflightError = true;

        if (!originalRequest || originalRequest._sessionRetry || isPaymentRequest) {
            return Promise.reject(error);
        }

        originalRequest._sessionRetry = true;
        console.log('Abrindo sessão com o servidor novamente');

        const axiosNew = axios.create({
            baseURL: BASE_URL,
            withCredentials: true,
            timeout: 20000,
        });

        try {
            await axiosNew.get('(pagamentos)?company=1');
        } catch {
            return Promise.reject(error);
        }

        console.log('Refazendo a chamada original...');
        return servicecart.request(originalRequest);
    },
);

export default servicecart;
