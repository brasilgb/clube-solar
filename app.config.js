// Complementa o app.json com valores que não podem ficar no git.
// A chave do Google Maps vem da variável GOOGLE_MAPS_API_KEY (defina no .env local
// e nas variáveis de ambiente do EAS para builds na nuvem).
const fs = require('fs');
const path = require('path');

// Arquivos do Firebase (push) do pacote com.loja.solar (os mesmos do solar-app), baixados do console do
// Firebase. Sem eles o build sai sem push: o app detecta e segue normalmente.
const ANDROID_FIREBASE_FILE = './google-services.json';
const IOS_FIREBASE_FILE = './GoogleService-Info.plist';

function existing(file) {
  return fs.existsSync(path.join(process.cwd(), file)) ? file : undefined;
}

module.exports = ({ config }) => {
  const androidFirebase = existing(ANDROID_FIREBASE_FILE);
  const iosFirebase = existing(IOS_FIREBASE_FILE);
  if (!androidFirebase || !iosFirebase) {
    console.warn('Arquivos do Firebase ausentes: o build sai sem notificações push na plataforma que não tiver o arquivo.');
  }

  const googleMapsApiKey = process.env.GOOGLE_MAPS_API_KEY;
  if (!googleMapsApiKey) {
    console.warn('GOOGLE_MAPS_API_KEY não definida: o mapa do Localizador de Lojas ficará em branco no Android.');
  }

  return {
    ...config,
    android: { ...config.android, ...(androidFirebase ? { googleServicesFile: androidFirebase } : {}) },
    ios: { ...config.ios, ...(iosFirebase ? { googleServicesFile: iosFirebase } : {}) },
    plugins: [
      ...(config.plugins ?? []),
      ['react-native-maps', { androidGoogleMapsApiKey: googleMapsApiKey ?? '' }],
      // Os plugins do Firebase exigem o arquivo da plataforma: só entram quando há arquivo.
      ...(androidFirebase || iosFirebase ? ['@react-native-firebase/app', '@react-native-firebase/messaging'] : []),
      // SDK da Serasa (rosto e documentos): credenciais e chaves no .env (veja o plugin).
      './plugins/with-serasa-idf',
    ],
  };
};
