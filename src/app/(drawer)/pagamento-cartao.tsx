import { RequireClient } from '@/features/auth/require-client';
import { CardPaymentScreen } from '@/features/payment/screens/card-payment-screen';

export default function PagamentoCartao() {
  return (
    <RequireClient>
      <CardPaymentScreen />
    </RequireClient>
  );
}
