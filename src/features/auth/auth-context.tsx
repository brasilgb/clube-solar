import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import * as SecureStore from 'expo-secure-store';

import { setKeyRefresher, setUserKey } from '@/services/appservice';

import { getDeviceId } from '@/services/device';

import { type ClientSession, registerDevice, renewUserKey, type Result, validateClient, validateClientDevice } from '@/features/auth/api';
import { biometricsAvailable, confirmBiometrics, rememberBiometricDocument, savedBiometricDocument } from '@/features/auth/biometrics';
import { sendPendingDocuments } from '@/features/auth/send-pending-documents';

const SESSION_KEY = 'clube-solar.session';
const PENDING_DOCUMENTS_DELAY_MS = 3000;

export type AuthStatus = 'loading' | 'signedOut' | 'signedIn';

type AuthContextValue = {
  status: AuthStatus;
  session: ClientSession | null;
  /** `keepSignedIn` (padrão: sim): guarda o login no aparelho para a próxima abertura do app. */
  signIn: (cpfcnpj: string, password: string, keepSignedIn?: boolean) => Promise<Result>;
  /** Entra com a digital ou o rosto, como o último cliente que usou senha neste aparelho. */
  signInWithBiometrics: (keepSignedIn?: boolean) => Promise<Result>;
  /** `expired`: o servidor recusou a chave; o login avisa que a sessão expirou. */
  signOut: (options?: { expired?: boolean }) => Promise<void>;
  /** A última saída foi por sessão expirada (até o próximo login). */
  sessionExpired: boolean;
  /** Atualiza o nome mostrado no app depois que o cliente altera o cadastro. */
  updateClientName: (clientName: string) => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

/** "2026-11-13T18:30:00" (horário local do servidor) já passou? Formato desconhecido conta como válido. */
function isExpired(session: ClientSession): boolean {
  const time = new Date(session.expireTimestamp).getTime();
  return Number.isFinite(time) && time <= Date.now();
}

async function saveSession(session: ClientSession | null) {
  if (session) await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(session));
  else await SecureStore.deleteItemAsync(SESSION_KEY);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<ClientSession | null>(null);
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [sessionExpired, setSessionExpired] = useState(false);
  // Sessão atual para a renovação da chave, que roda fora do ciclo do React.
  const sessionRef = useRef<ClientSession | null>(null);
  // "Continuar logado" desmarcado: a sessão vale só até o app fechar e nada fica gravado no aparelho.
  const keepSignedInRef = useRef(true);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  // A chave vale pouco tempo: quando o servidor a recusa, troca pela refreshKey e segue sem deslogar.
  useEffect(() => {
    setKeyRefresher(async () => {
      const current = sessionRef.current;
      if (!current) return null;
      const renewed = await renewUserKey(current.refreshKey);
      if (renewed.kind !== 'renewed') return null;
      // O cliente saiu (ou entrou com outra conta) enquanto a renovação estava a caminho: a chave
      // nova não pode trazer a sessão antiga de volta.
      if (sessionRef.current?.refreshKey !== current.refreshKey) return null;
      const updated = { ...current, ...renewed.key };
      sessionRef.current = updated;
      setUserKey(updated.userKey);
      setSession(updated);
      if (keepSignedInRef.current) await saveSession(updated);
      return updated.userKey;
    });
    return () => setKeyRefresher(null);
  }, []);

  // Restaura o login salvo ao abrir o app.
  useEffect(() => {
    SecureStore.getItemAsync(SESSION_KEY)
      .then(async (stored) => {
        let saved = stored ? (JSON.parse(stored) as ClientSession) : null;
        // Chave vencida: tenta renovar antes de pedir login de novo.
        let unreachable = false;
        if (saved?.userKey && isExpired(saved)) {
          const renewed = await renewUserKey(saved.refreshKey);
          if (renewed.kind === 'renewed') {
            saved = { ...saved, ...renewed.key };
            await saveSession(saved);
          }
          // Sem resposta do servidor o login salvo fica: a renovação é tentada de novo na primeira
          // chamada que o servidor recusar. Só a recusa da refreshKey apaga o login.
          unreachable = renewed.kind === 'unreachable';
        }
        if (saved?.userKey && (unreachable || !isExpired(saved))) {
          setUserKey(saved.userKey);
          sessionRef.current = saved;
          setSession(saved);
          setStatus('signedIn');
          return;
        }
        if (saved) {
          console.log('Login salvo descartado; validade informada pelo servidor:', saved.expireTimestamp);
          await saveSession(null);
          setSessionExpired(true);
        }
        setStatus('signedOut');
      })
      .catch((error) => {
        console.log('Erro ao restaurar o login:', error);
        setStatus('signedOut');
      });
  }, []);

  const startSession = useCallback(async (data: ClientSession, keepSignedIn: boolean) => {
    keepSignedInRef.current = keepSignedIn;
    // Sem "continuar logado", apaga também um login guardado antes.
    await saveSession(keepSignedIn ? data : null);
    setUserKey(data.userKey);
    setSessionExpired(false);
    sessionRef.current = data;
    setSession(data);
    setStatus('signedIn');
  }, []);

  const signIn = useCallback(
    async (cpfcnpj: string, password: string, keepSignedIn = true): Promise<Result> => {
      const result = await validateClient(cpfcnpj, password);
      if (!result.ok) return result;
      await startSession(result.data, keepSignedIn);
      const { cpfcnpj: savedDocument } = result.data;
      // Vincula o aparelho ao cliente para o login por biometria; melhor esforço, sem segurar a entrada.
      // O documento fica guardado mesmo se a resposta vier como falha: o servidor grava o vínculo e só
      // depois confere a versão do app, e é ele quem autoriza (ou não) o aparelho na hora da biometria.
      getDeviceId()
        .then(registerDevice)
        .then((bound) => {
          if (!bound.ok) console.log('Vínculo do aparelho recusado:', bound.message);
          return rememberBiometricDocument(savedDocument);
        })
        .catch((error) => console.log('Erro ao vincular o aparelho:', error));
      // Fotos do cadastro, se houver, tiradas antes de existir login; melhor esforço. Fica para depois
      // que a home do cliente aparecer: converter e enviar as fotos ocupa o JS e travaria a transição.
      setTimeout(() => {
        sendPendingDocuments(savedDocument).catch((error) => console.log('Erro ao enviar documentos pendentes:', error));
      }, PENDING_DOCUMENTS_DELAY_MS);
      return { ok: true, message: result.message, data: undefined };
    },
    [startSession],
  );

  const signInWithBiometrics = useCallback(async (keepSignedIn = true): Promise<Result> => {
    if (!(await biometricsAvailable())) {
      return { ok: false, message: 'Cadastre uma digital ou o reconhecimento facial neste aparelho para usar o acesso rápido.' };
    }
    const cpfcnpj = await savedBiometricDocument();
    if (!cpfcnpj) {
      return { ok: false, message: 'Entre uma vez com CPF/CNPJ e senha para ativar a biometria neste aparelho.' };
    }
    // Cancelar a leitura não é erro: a tela só volta ao que era.
    if (!(await confirmBiometrics())) return { ok: false, message: '' };
    const result = await validateClientDevice(cpfcnpj, await getDeviceId());
    if (!result.ok) return result;
    await startSession(result.data, keepSignedIn);
    return { ok: true, message: result.message, data: undefined };
  }, [startSession]);

  const signOut = useCallback(async (options?: { expired?: boolean }) => {
    // Na hora, antes de qualquer espera: uma renovação de chave em andamento vê que o cliente saiu.
    sessionRef.current = null;
    await saveSession(null);
    keepSignedInRef.current = true;
    setUserKey(null);
    setSessionExpired(options?.expired === true);
    setSession(null);
    setStatus('signedOut');
  }, []);

  // Parte da sessão mais recente: a chamada que salvou o cadastro pode ter renovado as chaves, e a
  // sessão da renderização em que a tela foi desenhada traria as antigas de volta.
  const updateClientName = useCallback(async (clientName: string) => {
    const current = sessionRef.current;
    if (!current) return;
    const updated = { ...current, clientName };
    sessionRef.current = updated;
    setSession(updated);
    if (keepSignedInRef.current) await saveSession(updated);
  }, []);

  const value = useMemo(
    () => ({ status, session, signIn, signInWithBiometrics, signOut, sessionExpired, updateClientName }),
    [status, session, signIn, signInWithBiometrics, signOut, sessionExpired, updateClientName],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth precisa estar dentro de <AuthProvider>.');
  return context;
}
