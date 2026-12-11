import { configureReanimatedLogger, ReanimatedLogLevel } from 'react-native-reanimated';

// Avisos que vêm de dentro das bibliotecas, sem nada a corrigir no app, e que enchem o terminal
// durante o desenvolvimento. Em produção nenhum deles é emitido.
const IGNORED_WARNINGS = [
  // NativeWind (react-native-css-interop) importa o ImageBackground do React Native.
  'ImageBackground is deprecated',
  // Menu lateral do expo-router (ver abaixo), caso o aviso escape do registrador do Reanimated.
  'Dependencies should only be used on the web',
];

if (__DEV__) {
  // O menu lateral do expo-router passa listas de dependências aos hooks do Reanimated, que só
  // servem na web: "[Reanimated] Dependencies should only be used on the web…". Erros continuam.
  configureReanimatedLogger({ level: ReanimatedLogLevel.error, strict: false });

  const warn = console.warn;
  console.warn = (...args: unknown[]) => {
    const first = typeof args[0] === 'string' ? args[0] : '';
    if (IGNORED_WARNINGS.some((text) => first.includes(text))) return;
    warn(...args);
  };
}
