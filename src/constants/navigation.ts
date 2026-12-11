import { DefaultTheme, type Theme } from 'expo-router';

import { palette } from '@/constants/palette';

/** Tema de navegação com o fundo do app, para os navegadores não mostrarem cinza/branco entre telas. */
export const navigationTheme: Theme = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, background: palette.background },
};

/**
 * Opções das pilhas de telas. O "fade" troca uma tela pela outra sem expor o fundo do
 * navegador, que é o que aparecia como tela em branco durante a animação de deslizar.
 */
export const stackScreenOptions = {
  headerShown: false,
  animation: 'fade',
  contentStyle: { backgroundColor: palette.background },
} as const;
