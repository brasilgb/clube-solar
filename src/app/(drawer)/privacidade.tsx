import { RequireClient } from '@/features/auth/require-client';
import { PrivacyScreen } from '@/features/privacy/screens/privacy-screen';

export default function Privacidade() {
  return (
    <RequireClient>
      <PrivacyScreen />
    </RequireClient>
  );
}
