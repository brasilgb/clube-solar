// Entrada do app. Os avisos são configurados antes de o expo-router carregar as telas: os que
// calamos aqui são disparados já na importação das bibliotecas.
import './src/dev-warnings';
import 'expo-router/entry';

import { pushNativeAvailable } from './src/features/notifications/native';

// Push em segundo plano. Só com os módulos nativos no build: sem eles, importar o Notifee derruba o app.
if (pushNativeAvailable) {
  require('./src/features/notifications/background');
}
