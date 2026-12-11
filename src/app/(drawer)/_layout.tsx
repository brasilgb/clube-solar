import { Drawer } from 'expo-router/drawer';

import { palette } from '@/constants/palette';
import { useAuth } from '@/features/auth/auth-context';
import { DrawerMenu } from '@/features/menu/drawer-menu';

// O início (index) é a âncora do app e serve aos dois públicos; as telas do cliente pedem login,
// e as públicas (lojas, contato) aparecem para todos.
export default function DrawerLayout() {
  const { status } = useAuth();
  const signedIn = status === 'signedIn';

  return (
    <Drawer
      // O voltar do Android volta à tela anterior (cartão -> forma de pagamento -> carnê), não ao início.
      backBehavior="history"
      drawerContent={(props) => (
        <DrawerMenu {...props} route={props.state.routeNames[props.state.index]} variant={signedIn ? 'client' : 'visitor'} />
      )}
      screenOptions={{
        headerShown: false,
        drawerStyle: { width: '86%' },
        // Fundo do app atrás de cada tela: enquanto ela monta, não aparece um clarão branco.
        sceneStyle: { backgroundColor: palette.background },
      }}>
      <Drawer.Screen name="index" />
      {/* Telas do cliente: a proteção fica em cada rota (RequireClient). Mudar a lista de telas
          no login reconstruía o drawer e deixava a tela em branco. */}
      <Drawer.Screen name="conta" />
      <Drawer.Screen name="crediario" />
      <Drawer.Screen name="crediario-documentos" />
      <Drawer.Screen name="alterar-senha" />
      <Drawer.Screen name="carne" />
      <Drawer.Screen name="cashback" />
      <Drawer.Screen name="usar-cashback" />
      <Drawer.Screen name="pedidos" />
      <Drawer.Screen name="pagamento" />
      <Drawer.Screen name="pagamento-cartao" />
      <Drawer.Screen name="pagamento-pix" />
      <Drawer.Screen name="lojas" />
      <Drawer.Screen name="duvidas" />
      <Drawer.Screen name="privacidade" />
      <Drawer.Screen name="excluir-conta" />
      <Drawer.Screen name="assinar-documentos" />
      {/* Tela estática e leve: já fica montada para abrir na hora. */}
      <Drawer.Screen name="contato" options={{ lazy: false }} />
    </Drawer>
  );
}
