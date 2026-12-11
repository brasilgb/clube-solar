import * as SecureStore from 'expo-secure-store';

import { updateOrder } from '@/features/payment/api';

const KEY = 'clube-solar.pending-card-receipt';

/**
 * Comprovante de uma cobrança aprovada no cartão que ainda não foi gravada na ordem de pagamento.
 * Fica guardado no aparelho até o servidor confirmar: sem isto, fechar o app entre a cobrança e o
 * registro deixaria as parcelas em aberto com o cartão já cobrado. Não guarda dados do cartão além
 * dos quatro últimos dígitos.
 */
export type PendingReceipt = {
  /** Cliente que pagou; o comprovante só vale para a conta dele. */
  cpfcnpj: string;
  orderNumber: string;
  amountCents: number;
  paymentId: string;
  authorizationCode: string;
  last4: string;
};

export async function savePendingReceipt(receipt: PendingReceipt): Promise<void> {
  try {
    await SecureStore.setItemAsync(KEY, JSON.stringify(receipt));
  } catch (error) {
    console.log('Erro ao guardar o comprovante do cartão:', error);
  }
}

export async function clearPendingReceipt(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(KEY);
  } catch (error) {
    console.log('Erro ao apagar o comprovante do cartão:', error);
  }
}

/** Comprovante pendente do cliente logado, se houver. */
export async function readPendingReceipt(cpfcnpj: string): Promise<PendingReceipt | null> {
  try {
    const stored = await SecureStore.getItemAsync(KEY);
    if (!stored) return null;
    const receipt = JSON.parse(stored) as PendingReceipt;
    return receipt.cpfcnpj === cpfcnpj && receipt.orderNumber && receipt.paymentId ? receipt : null;
  } catch (error) {
    console.log('Erro ao ler o comprovante do cartão:', error);
    return null;
  }
}

/** Tenta gravar na ordem um comprovante que ficou pendente; sem pendência não faz nada. */
export async function sendPendingReceipt(cpfcnpj: string): Promise<void> {
  const receipt = await readPendingReceipt(cpfcnpj);
  if (!receipt) return;
  const result = await updateOrder(receipt.orderNumber, {
    approved: true,
    paymentId: receipt.paymentId,
    authorizationCode: receipt.authorizationCode,
  });
  if (result.ok) await clearPendingReceipt();
  else console.log('Comprovante do cartão ainda pendente:', result.message);
}
