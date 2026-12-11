/** Tamanho aceito pelo servidor para a senha do app. */
export const PASSWORD_MIN = 6;
export const PASSWORD_MAX = 12;

export function isValidPassword(value: string): boolean {
  return value.length >= PASSWORD_MIN && value.length <= PASSWORD_MAX;
}
