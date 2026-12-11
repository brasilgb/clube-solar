import { RequireClient } from '@/features/auth/require-client';
import { SignaturesScreen } from '@/features/signatures/screens/signatures-screen';

export default function AssinarDocumentos() {
  return (
    <RequireClient>
      <SignaturesScreen />
    </RequireClient>
  );
}
