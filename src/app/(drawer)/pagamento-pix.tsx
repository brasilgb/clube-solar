import { RequireClient } from '@/features/auth/require-client';
import { PixPaymentScreen } from '@/features/payment/screens/pix-payment-screen';

export default function PagamentoPix() {
  return (
    <RequireClient>
      <PixPaymentScreen />
    </RequireClient>
  );
}
