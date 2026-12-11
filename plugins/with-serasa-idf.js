// Configura o build nativo do SerasaExperianIDFSDK (liveness FaceTec + captura de documentos).
// Os valores vêm do .env (local) ou das variáveis do EAS; nada disso vai para o git:
//   SERASA_MAVEN_USER / SERASA_MAVEN_PASSWORD  repositório Maven privado (Android)
//   SERASA_SDK_KEY_HOMOLOG / SERASA_SDK_KEY_PRODUCAO  chaves do SDK (debug usa homolog; release, produção)
//   SERASA_IOS_ENV  homolog (padrão) ou producao: qual pacote iOS entra no build
// No iOS, o pod install pede as credenciais do CodeCommit da Serasa (use o ~/.netrc, como na doc).
// Sem usuário, senha e chave, o módulo compila vazio e responde "não configurado".
const {
  withGradleProperties,
  withInfoPlist,
  withPodfile,
  withPodfileProperties,
  withProjectBuildGradle,
} = require('expo/config-plugins');

const MAVEN_URL = 'https://android.allowmecloud.com/sdk';
const PODS_SOURCE = 'https://git-codecommit.us-east-1.amazonaws.com/v1/repos/serasa-experian-idf-cocoapods';
const MARKER = '// serasa-idf';

function settings() {
  const env = process.env;
  const enabled = Boolean(env.SERASA_MAVEN_USER && env.SERASA_MAVEN_PASSWORD && env.SERASA_SDK_KEY_HOMOLOG);
  return {
    enabled,
    mavenUser: env.SERASA_MAVEN_USER ?? '',
    mavenPassword: env.SERASA_MAVEN_PASSWORD ?? '',
    keyHomolog: env.SERASA_SDK_KEY_HOMOLOG ?? '',
    keyProducao: env.SERASA_SDK_KEY_PRODUCAO ?? '',
    iosEnvironment: env.SERASA_IOS_ENV === 'producao' ? 'producao' : 'homolog',
  };
}

function setProperty(properties, key, value) {
  const existing = properties.find((item) => item.type === 'property' && item.key === key);
  if (existing) existing.value = value;
  else properties.push({ type: 'property', key, value });
}

const withAndroid = (config, s) => {
  config = withGradleProperties(config, (cfg) => {
    setProperty(cfg.modResults, 'serasaIdf.enabled', String(s.enabled));
    setProperty(cfg.modResults, 'serasaIdf.mavenUser', s.mavenUser);
    setProperty(cfg.modResults, 'serasaIdf.mavenPassword', s.mavenPassword);
    setProperty(cfg.modResults, 'serasaIdf.sdkKeyHomolog', s.keyHomolog);
    setProperty(cfg.modResults, 'serasaIdf.sdkKeyProducao', s.keyProducao);
    return cfg;
  });
  if (!s.enabled) return config;
  return withProjectBuildGradle(config, (cfg) => {
    if (cfg.modResults.contents.includes(MARKER)) return cfg;
    const repo = `
${MARKER}
allprojects {
  repositories {
    maven {
      url "${MAVEN_URL}"
      authentication { basic(BasicAuthentication) }
      credentials {
        username findProperty('serasaIdf.mavenUser') ?: ''
        password findProperty('serasaIdf.mavenPassword') ?: ''
      }
    }
  }
}
`;
    cfg.modResults.contents += repo;
    return cfg;
  });
};

const withIos = (config, s) => {
  config = withPodfileProperties(config, (cfg) => {
    cfg.modResults['serasaIdf.enabled'] = String(s.enabled);
    cfg.modResults['serasaIdf.environment'] = s.iosEnvironment;
    return cfg;
  });
  if (!s.enabled) return config;
  config = withInfoPlist(config, (cfg) => {
    cfg.modResults.SerasaIdfApiKeyHomolog = s.keyHomolog;
    cfg.modResults.SerasaIdfApiKeyProducao = s.keyProducao;
    // Textos do SDK em português mesmo com o app sem a localização declarada.
    cfg.modResults.CFBundleAllowMixedLocalizations = true;
    return cfg;
  });
  return withPodfile(config, (cfg) => {
    if (!cfg.modResults.contents.includes(PODS_SOURCE)) {
      // Com um source declarado, o CocoaPods deixa de usar o CDN público: os dois entram.
      cfg.modResults.contents = `source '${PODS_SOURCE}'\nsource 'https://cdn.cocoapods.org/'\n` + cfg.modResults.contents;
    }
    return cfg;
  });
};

module.exports = function withSerasaIdf(config) {
  const s = settings();
  if (!s.enabled) {
    console.warn('Credenciais da Serasa ausentes no .env: o build sai sem a captura de rosto e de documentos.');
  } else if (!s.keyProducao) {
    console.warn('SERASA_SDK_KEY_PRODUCAO não definida: o build de release não inicia o SDK da Serasa.');
  }
  return withIos(withAndroid(config, s), s);
};
