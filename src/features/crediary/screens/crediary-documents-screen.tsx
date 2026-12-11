import { useCallback, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { router, useFocusEffect } from 'expo-router';

import { DrawerHeader } from '@/components/drawer-header';
import { uploadClientImage } from '@/features/auth/api';
import { useAuth } from '@/features/auth/auth-context';
import { Card, ScreenShell, PrimaryButton, StatusMessage, SuccessCard } from '@/components/form';
import { DOCUMENT_STEPS, DocumentRow } from '@/components/document-row';
import { DOCUMENT_FIELDS, type DocumentKey } from '@/features/auth/pending-documents';
import { requestCameraPermission } from '@/utils/permissions';
import {
  captureImage,
  captureSerasaStep,
  SERASA_HINTS,
  type SerasaStep,
  sendSerasaCapture,
  usesSerasa,
} from '@/features/identity/serasa-capture';

import { serasaIdfAvailable } from '../../../../modules/serasa-idf';

/**
 * Fotos do crediário: cada uma é enviada assim que é tirada (GRP_IMAGENS_CLIENTE). Com o SDK da
 * Serasa no build, a selfie vira prova de vida (FaceTec) e o RG/CNH usa a captura de documento da
 * Serasa; a validação dessas duas vai para o backend (GRP_SERASA_CAPTURA).
 */
export function CrediaryDocumentsScreen() {
  const { signOut } = useAuth();
  // Miniatura de cada item enviado; vazia quando a Serasa não devolve imagem (prova de vida).
  const [sent, setSent] = useState<Partial<Record<DocumentKey, string>>>({});
  const [busyKey, setBusyKey] = useState<DocumentKey | null>(null);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  // Um toque duplo chegaria antes de o estado desabilitar os botões e abriria a câmera duas vezes.
  const capturing = useRef(false);
  const finished = useRef(false);

  // A tela continua montada no menu lateral: ao sair depois de concluir, volta ao começo para o
  // cliente poder reenviar uma foto mais tarde.
  useFocusEffect(
    useCallback(
      () => () => {
        if (finished.current) {
          finished.current = false;
          setDone(false);
          setSent({});
        }
        setError('');
      },
      [],
    ),
  );

  const complete = DOCUMENT_STEPS.every((step) => sent[step.key] !== undefined);

  function finish() {
    finished.current = true;
    setDone(true);
  }

  function markSent(key: DocumentKey, uri: string) {
    setSent((current) => ({ ...current, [key]: uri }));
  }

  function handleFailure(result: { message: string; expired?: true }) {
    if (result.expired) signOut({ expired: true });
    else setError(result.message);
  }

  /** Selfie (prova de vida) ou RG/CNH pela Serasa; as telas de instrução e câmera são do SDK. */
  async function captureWithSerasa(key: SerasaStep) {
    let capture;
    try {
      capture = await captureSerasaStep(key);
    } catch (err) {
      setError((err as Error).message);
      return;
    }
    if (!capture) return;

    const validation = await sendSerasaCapture(key, capture);
    if (!validation.ok) return handleFailure(validation);

    // O documento também vai como foto, como antes.
    const image = captureImage(capture);
    if (key === 'documento' && image) {
      const upload = await uploadClientImage(DOCUMENT_FIELDS.documento, image);
      if (!upload.ok) return handleFailure(upload);
    }
    markSent(key, image ? `data:image/jpeg;base64,${image}` : '');
  }

  /** Demais documentos (e tudo, quando o build não tem o SDK da Serasa): câmera do aparelho. */
  async function captureWithCamera(key: DocumentKey) {
    const permission = await requestCameraPermission();
    if (!permission.granted) {
      setError('Permita o acesso à câmera para enviar seus documentos.');
      return;
    }
    setBusyKey(key);
    const picked = await ImagePicker.launchCameraAsync({ allowsEditing: true, quality: 0.6 });
    if (picked.canceled || !picked.assets[0]) return;
    const { uri } = picked.assets[0];
    const result = await uploadClientImage(DOCUMENT_FIELDS[key], await new File(uri).base64());
    if (result.ok) markSent(key, uri);
    else handleFailure(result);
  }

  async function capture(key: DocumentKey) {
    if (busyKey || capturing.current) return;
    capturing.current = true;
    setError('');
    try {
      if (usesSerasa(key)) {
        setBusyKey(key);
        await captureWithSerasa(key);
      } else {
        await captureWithCamera(key);
      }
    } catch (err) {
      console.log('Erro ao tirar/enviar a foto:', err);
      setError('Não foi possível enviar a foto. Tente novamente.');
    } finally {
      capturing.current = false;
      setBusyKey(null);
    }
  }

  if (done) {
    return (
      <ScreenShell header={<DrawerHeader />}>
        <SuccessCard
          title="Registro efetuado"
          message="Obrigado por registrar-se no crediário das Lojas Solar. Suas informações serão analisadas pela nossa equipe e entraremos em contato."
        />
        <PrimaryButton label="Voltar ao início" onPress={() => router.navigate('/')} />
      </ScreenShell>
    );
  }

  return (
    <ScreenShell header={<DrawerHeader />}>
      <View className="gap-1">
        <Text className="text-xs font-bold uppercase tracking-wider text-solar-orange">Crediário</Text>
        <Text className="text-2xl font-extrabold text-solar-navy">Documentos e selfie</Text>
        <Text className="text-sm leading-5 text-solar-muted">
          {serasaIdfAvailable
            ? 'Precisamos validar seu rosto e seu documento e de mais 3 fotos para analisar seu crediário.'
            : 'Precisamos de 5 fotos para analisar seu crediário. Tire uma de cada vez.'}
        </Text>
      </View>

      <Card className="gap-3">
        {DOCUMENT_STEPS.map((step) => (
          <DocumentRow
            key={step.key}
            step={usesSerasa(step.key) ? { ...step, hint: SERASA_HINTS[step.key] } : step}
            uri={sent[step.key] || undefined}
            sent={sent[step.key] !== undefined}
            busy={busyKey === step.key}
            onPress={() => capture(step.key)}
          />
        ))}
      </Card>

      {error ? <StatusMessage message={error} error /> : null}

      <PrimaryButton label="Concluir" disabled={!complete} onPress={finish} />
    </ScreenShell>
  );
}
