import { RequireClient } from '@/features/auth/require-client';
import { PaymentMethodScreen } from '@/features/payment/screens/payment-method-screen';

export default function Pagamento() {
  return (
    <RequireClient>
      <PaymentMethodScreen />
    </RequireClient>
  );
}
