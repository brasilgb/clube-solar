import { onlyDigits } from '@/utils/masks';

/** Bandeiras aceitas pela Cielo, com o nome que ela espera no campo `Brand`. */
export type CardBrand = 'Visa' | 'Master' | 'Elo' | 'Amex' | 'Hipercard' | 'Diners' | 'Discover' | 'JCB';

const ELO_PREFIXES = [
  '401178', '401179', '431274', '438935', '451416', '457393', '457631', '457632', '504175', '506699',
  '506770', '506771', '506772', '506773', '506774', '506775', '506776', '506777', '506778', '509',
  '627780', '636297', '636368', '650', '651652', '655',
];

export function cardBrand(number: string): CardBrand | null {
  const digits = onlyDigits(number);
  if (!digits) return null;
  if (ELO_PREFIXES.some((prefix) => digits.startsWith(prefix))) return 'Elo';
  if (/^(606282|3841)/.test(digits)) return 'Hipercard';
  if (/^3[47]/.test(digits)) return 'Amex';
  if (/^3(0[0-5]|[68])/.test(digits)) return 'Diners';
  if (/^35(2[89]|[3-8])/.test(digits)) return 'JCB';
  if (/^(6011|65|64[4-9])/.test(digits)) return 'Discover';
  if (/^(5[1-5]|2(2[2-9]|[3-6]\d|7[01]|720))/.test(digits)) return 'Master';
  if (/^4/.test(digits)) return 'Visa';
  return null;
}

/** "4111111111111111" -> "4111 1111 1111 1111" (até 19 dígitos). */
export function formatCardNumber(value: string): string {
  return onlyDigits(value)
    .slice(0, 19)
    .replace(/(\d{4})(?=\d)/g, '$1 ');
}

/** "1229" -> "12/29". */
export function formatExpiry(value: string): string {
  const digits = onlyDigits(value).slice(0, 4);
  return digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
}

/** Dígito verificador do número do cartão (algoritmo de Luhn). */
function passesLuhn(digits: string): boolean {
  let sum = 0;
  for (let i = 0; i < digits.length; i += 1) {
    let digit = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
  }
  return sum % 10 === 0;
}

/** O servidor exige 16 dígitos ou mais. */
export function isValidCardNumber(value: string): boolean {
  const digits = onlyDigits(value);
  return digits.length >= 16 && digits.length <= 19 && passesLuhn(digits);
}

/** "MM/AA" ainda não vencida (vale até o fim do mês). */
export function isValidExpiry(value: string, today = new Date()): boolean {
  const digits = onlyDigits(value);
  if (digits.length !== 4) return false;
  const month = Number(digits.slice(0, 2));
  const year = 2000 + Number(digits.slice(2));
  if (month < 1 || month > 12) return false;
  return year * 12 + month >= today.getFullYear() * 12 + today.getMonth() + 1;
}

export function isValidCvv(value: string): boolean {
  return /^\d{3,4}$/.test(value);
}

/** "12/29" -> "12/2029", formato de validade da Cielo. */
export function cieloExpiry(value: string): string {
  const digits = onlyDigits(value);
  return `${digits.slice(0, 2)}/20${digits.slice(2, 4)}`;
}

export function lastDigits(value: string): string {
  return onlyDigits(value).slice(-4);
}
