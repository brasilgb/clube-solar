import { useAuth } from '@/features/auth/auth-context';
import { LoggedHomeScreen } from '@/features/home/screens/logged-home-screen';
import { VisitorHomeScreen } from '@/features/home/screens/visitor-home-screen';

// O início é uma rota só: mostra a home do cliente ou a de visitante. Sem redirecionar,
// a troca acontece no mesmo quadro (nada de tela em branco ao logar ou ao tocar em "Início").
export default function Index() {
  const { status } = useAuth();
  return status === 'signedIn' ? <LoggedHomeScreen /> : <VisitorHomeScreen />;
}
