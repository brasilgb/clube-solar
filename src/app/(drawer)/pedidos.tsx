import { RequireClient } from '@/features/auth/require-client';
import { OrdersScreen } from '@/features/orders/screens/orders-screen';

export default function Pedidos() {
  return (
    <RequireClient>
      <OrdersScreen />
    </RequireClient>
  );
}
