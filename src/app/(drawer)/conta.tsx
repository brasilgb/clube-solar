import { RequireClient } from '@/features/auth/require-client';
import { AccountScreen } from '@/features/account/screens/account-screen';

export default function Conta() {
  return (
    <RequireClient>
      <AccountScreen />
    </RequireClient>
  );
}
