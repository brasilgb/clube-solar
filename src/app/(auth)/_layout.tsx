import { Stack } from 'expo-router';

import { stackScreenOptions } from '@/constants/navigation';

/** Telas de entrada: login, recuperação de senha, primeiro acesso e cadastro. */
export default function AuthLayout() {
  return <Stack screenOptions={stackScreenOptions} />;
}
