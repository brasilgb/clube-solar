import { RequireClient } from '@/features/auth/require-client';
import { InstallmentsScreen } from '@/features/installments/screens/installments-screen';

export default function Carne() {
  return (
    <RequireClient>
      <InstallmentsScreen />
    </RequireClient>
  );
}
