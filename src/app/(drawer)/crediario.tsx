import { RequireClient } from '@/features/auth/require-client';
import { CrediaryScreen } from '@/features/crediary/screens/crediary-screen';

export default function Crediario() {
  return (
    <RequireClient>
      <CrediaryScreen />
    </RequireClient>
  );
}
