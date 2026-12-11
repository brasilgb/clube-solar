import { useState } from 'react';
import { Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';

import { createClientPassword } from '@/features/auth/api';
import { requestCameraPermission } from '@/utils/permissions';
import { DOCUMENT_STEPS, DocumentRow } from '@/components/document-row';
import { Card, PrimaryButton, ScreenShell, StatusMessage, SuccessCard, TextAction } from '@/components/form';
import { type DocumentKey, saveSerasaCaptureFile, savePendingDocuments } from '@/features/auth/pending-documents';
import {
  captureImage,
  captureSerasaStep,
  SERASA_HINTS,
  type SerasaCapture,
  type SerasaStep,
  usesSerasa,
} from '@/features/identity/serasa-capture';

import { serasaIdfAvailable } from '../../../../modules/serasa-idf';

function getParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? '') : (value ?? '');
}

/**
 * Captura de documentos logo após o pré-cadastro (GRP_PRIMEIRO_ACESSO não gera login). Com o SDK da
 * Serasa no build, a selfie é a prova de vida (FaceTec) e o RG/CNH usa a captura de documento da
 * Serasa; tudo fica guardado e é enviado no primeiro login.
 */
export function DocumentsUploadScreen() {
  const params = useLocalSearchParams<{ cpfcnpj?: string; email?: string; celular?: string }>();
  const cpfcnpj = getParam(params.cpfcnpj);
  const email = getParam(params.email);
  const celular = getParam(params.celular);

  const [photos, setPhotos] = useState<Partial<Record<DocumentKey, string>>>({});
  const [captures, setCaptures] = useState<Partial<Record<SerasaStep, SerasaCapture>>>({});
  const [busyKey, setBusyKey] = useState<DocumentKey | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');

  const isDone = (key: DocumentKey) => Boolean(photos[key]) || (usesSerasa(key) && Boolean(captures[key]));
  const complete = DOCUMENT_STEPS.every((step) => isDone(step.key));

  /** Miniatura: a foto da câmera ou a imagem do documento da Serasa (a prova de vida não tem). */
  function thumbnail(key: DocumentKey): string | undefined {
    if (photos[key]) return photos[key];
    const capture = usesSerasa(key) ? captures[key] : undefined;
    const image = capture && captureImage(capture);
    return image ? `data:image/jpeg;base64,${image}` : undefined;
  }

  async function captureWithSerasa(key: SerasaStep) {
    setBusyKey(key);
    try {
      const capture = await captureSerasaStep(key);
      if (capture) setCaptures((current) => ({ ...current, [key]: capture }));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusyKey(null);
    }
  }

  async function capture(key: DocumentKey) {
    if (busyKey) return;
    setError('');
    if (usesSerasa(key)) return captureWithSerasa(key);
    const permission = await requestCameraPermission();
    if (!permission.granted) {
      setError('Permita o acesso à câmera para enviar seus documentos.');
      return;
    }
    setBusyKey(key);
    try {
      const result = await ImagePicker.launchCameraAsync({ allowsEditing: true, quality: 0.6 });
      if (!result.canceled && result.assets[0]) {
        setPhotos((current) => ({ ...current, [key]: result.assets[0].uri }));
      }
    } catch (err) {
      console.log('Erro ao abrir a câmera:', err);
      setError('Não foi possível abrir a câmera.');
    } finally {
      setBusyKey(null);
    }
  }

  async function submit() {
    if (!complete || loading) return;
    setLoading(true);
    setError('');
    try {
      const serasa: Partial<Record<SerasaStep, string>> = {};
      for (const [key, value] of Object.entries(captures) as [SerasaStep, SerasaCapture][]) {
        serasa[key] = saveSerasaCaptureFile(key, value);
      }
      await savePendingDocuments(cpfcnpj, { images: photos, serasa });
    } catch (err) {
      console.log('Erro ao guardar os documentos localmente:', err);
    }
    // O GRP_IMAGENS_CLIENTE só aceita quem já está logado; por isso as fotos ficam
    // guardadas no aparelho e o app as envia sozinho assim que o login for feito
    // (ver pending-documents.ts e o signIn do auth-context).
    const result = await createClientPassword({ cpfcnpj, emailCliente: email, celularCliente: celular });
    setLoading(false);
    setDone(
      result.ok
        ? result.message || 'Enviamos para o seu e-mail um link para criar sua senha.'
        : `Documentos guardados! ${result.message || 'Não foi possível enviar o link de senha agora; use "Esqueci minha senha" em instantes.'}`,
    );
  }

  if (done) {
    return (
      <ScreenShell>
        <SuccessCard title="Quase lá" message={done} />
        <Text className="text-sm leading-5 text-solar-muted">
          Assim que você criar a senha e entrar no app pela primeira vez, enviamos suas fotos automaticamente.
        </Text>
        <PrimaryButton label="Ir para o login" onPress={() => router.dismissTo('/login')} />
      </ScreenShell>
    );
  }

  return (
    <ScreenShell>
      <View className="gap-2 rounded-2xl bg-solar-pale p-4">
        <Text className="text-xs font-bold uppercase tracking-wider text-solar-blue">◉  Último passo</Text>
        <Text className="text-2xl font-extrabold text-solar-navy">Documentos e selfie</Text>
        <Text className="text-sm leading-6 text-solar-muted">
          {serasaIdfAvailable
            ? 'Precisamos validar seu rosto e seu documento e de mais 3 fotos para concluir seu cadastro.'
            : 'Precisamos de 5 fotos para concluir seu cadastro. Tire uma de cada vez.'}
        </Text>
      </View>

      <Card className="gap-3">
        {DOCUMENT_STEPS.map((step) => (
          <DocumentRow
            key={step.key}
            step={usesSerasa(step.key) ? { ...step, hint: SERASA_HINTS[step.key] } : step}
            uri={thumbnail(step.key)}
            sent={isDone(step.key)}
            busy={busyKey === step.key}
            onPress={() => capture(step.key)}
          />
        ))}
      </Card>

      {error ? <StatusMessage message={error} error /> : null}

      <PrimaryButton label="Concluir cadastro" disabled={!complete} loading={loading} onPress={submit} />

      <View className="items-center">
        <TextAction label="Precisa de ajuda? Fale conosco" onPress={() => router.dismissTo('/contato')} />
      </View>
    </ScreenShell>
  );
}
