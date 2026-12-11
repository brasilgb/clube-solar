import { RequireClient } from '@/features/auth/require-client';
import { ChangePasswordScreen } from '@/features/account/screens/change-password-screen';

export default function AlterarSenha() {
  return (
    <RequireClient>
      <ChangePasswordScreen />
    </RequireClient>
  );
}
