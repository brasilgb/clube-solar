import { RequireClient } from '@/features/auth/require-client';
import { DataDeletionScreen } from '@/features/privacy/screens/data-deletion-screen';

export default function ExcluirConta() {
  return (
    <RequireClient>
      <DataDeletionScreen />
    </RequireClient>
  );
}
