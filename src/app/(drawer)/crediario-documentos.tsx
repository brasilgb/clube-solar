import { RequireClient } from '@/features/auth/require-client';
import { CrediaryDocumentsScreen } from '@/features/crediary/screens/crediary-documents-screen';

export default function CrediarioDocumentos() {
  return (
    <RequireClient>
      <CrediaryDocumentsScreen />
    </RequireClient>
  );
}
