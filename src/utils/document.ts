// CPF (11 dígitos) ou CNPJ (14 caracteres). Desde julho de 2026 o CNPJ pode ser
// alfanumérico: as 12 primeiras posições aceitam 0-9 e A-Z; os 2 dígitos
// verificadores continuam numéricos.

const CPF_LENGTH = 11;
const CNPJ_LENGTH = 14;
const CNPJ_BASE_LENGTH = 12;

export type DocumentKind = 'cpf' | 'cnpj';

/** Mantém só letras e números, em maiúsculas, até 14 caracteres. */
export function documentChars(value: string): string {
  return value.toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, CNPJ_LENGTH);
}

/** Com letra ou mais de 11 caracteres é CNPJ; caso contrário, CPF. */
export function documentKind(value: string): DocumentKind {
  const chars = documentChars(value);
  return chars.length > CPF_LENGTH || /[A-Z]/.test(chars) ? 'cnpj' : 'cpf';
}

export function expectedLength(kind: DocumentKind): number {
  return kind === 'cpf' ? CPF_LENGTH : CNPJ_LENGTH;
}

export function formatDocument(value: string): string {
  const chars = documentChars(value);
  if (documentKind(chars) === 'cpf') {
    return chars
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
  }
  return chars
    .replace(/^(\w{2})(\w)/, '$1.$2')
    .replace(/^(\w{2})\.(\w{3})(\w)/, '$1.$2.$3')
    .replace(/\.(\w{3})(\w)/, '.$1/$2')
    .replace(/\/(\w{4})(\w)/, '/$1-$2');
}

function isRepeated(chars: string): boolean {
  return /^(\w)\1+$/.test(chars);
}

export function isValidCpf(value: string): boolean {
  const digits = documentChars(value);
  if (!/^\d{11}$/.test(digits) || isRepeated(digits)) return false;

  for (const length of [9, 10]) {
    const sum = [...digits.slice(0, length)].reduce(
      (total, digit, index) => total + Number(digit) * (length + 1 - index),
      0,
    );
    const check = (sum * 10) % 11;
    if (Number(digits[length]) !== (check === 10 ? 0 : check)) return false;
  }
  return true;
}

/** Valor de cada caractere no cálculo do DV: código ASCII menos 48 ('0' = 0, 'A' = 17). */
function cnpjCharValue(char: string): number {
  return char.charCodeAt(0) - 48;
}

export function isValidCnpj(value: string): boolean {
  const chars = documentChars(value);
  const pattern = new RegExp(`^[0-9A-Z]{${CNPJ_BASE_LENGTH}}\\d{2}$`);
  if (!pattern.test(chars) || isRepeated(chars)) return false;

  for (const length of [12, 13]) {
    const sum = [...chars.slice(0, length)].reduce((total, char, index) => {
      const weight = ((length - index - 1) % 8) + 2;
      return total + cnpjCharValue(char) * weight;
    }, 0);
    const rest = sum % 11;
    if (Number(chars[length]) !== (rest < 2 ? 0 : 11 - rest)) return false;
  }
  return true;
}

export function isValidDocument(value: string): boolean {
  return documentKind(value) === 'cpf' ? isValidCpf(value) : isValidCnpj(value);
}

// Esconde o meio do documento, ex.: "123.***.***-01" (CPF) ou o CNPJ equivalente.
export function maskDocument(value: string): string {
  const formatted = formatDocument(value);
  const chars = documentChars(value);
  if (chars.length < 6) return formatted;
  let seen = 0;
  return formatted.replace(/[0-9A-Z]/g, (char) => {
    seen += 1;
    return seen <= 3 || seen > chars.length - 2 ? char : '*';
  });
}

/** "MARIA DA SILVA" → "Maria da Silva". */
export function formatPersonName(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .map((word, index) => (index > 0 && ['da', 'de', 'do', 'das', 'dos', 'e'].includes(word) ? word : word.charAt(0).toUpperCase() + word.slice(1)))
    .join(' ');
}

/** Erro para mostrar no campo: só quando o documento já está completo e é inválido. */
export function documentError(value: string): string | undefined {
  const chars = documentChars(value);
  const kind = documentKind(value);
  if (chars.length < expectedLength(kind) || isValidDocument(value)) return undefined;
  return `Revise o número do ${kind === 'cpf' ? 'CPF' : 'CNPJ'} digitado.`;
}
