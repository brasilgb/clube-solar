import { RequireClient } from '@/features/auth/require-client';
import { CashbackScreen } from '@/features/cashback/screens/cashback-screen';

export default function Cashback() {
  return (
    <RequireClient>
      <CashbackScreen />
    </RequireClient>
  );
}
