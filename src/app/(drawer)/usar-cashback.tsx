import { RequireClient } from '@/features/auth/require-client';
import { UseCashbackScreen } from '@/features/cashback/screens/use-cashback-screen';

export default function UsarCashback() {
  return (
    <RequireClient>
      <UseCashbackScreen />
    </RequireClient>
  );
}
