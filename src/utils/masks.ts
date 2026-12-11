const digits = (value: string) => value.replace(/\D/g, '');

/** "51999999999" → "(51) 99999-9999". */
export function formatPhone(value: string): string {
  const d = digits(value).slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : '';
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

/** Celular com DDD: 11 dígitos começando por 9 depois do DDD. */
export function isValidMobile(value: string): boolean {
  return /^[1-9]{2}9\d{8}$/.test(digits(value));
}

/** "01011990" → "01/01/1990". */
export function formatDate(value: string): string {
  const d = digits(value).slice(0, 8);
  return d.replace(/^(\d{2})(\d)/, '$1/$2').replace(/^(\d{2})\/(\d{2})(\d)/, '$1/$2/$3');
}

/** Data de nascimento válida (DD/MM/AAAA), entre 120 anos atrás e 16 anos atrás. */
export function isValidBirthDate(value: string): boolean {
  const d = digits(value);
  if (d.length !== 8) return false;
  const day = Number(d.slice(0, 2));
  const month = Number(d.slice(2, 4));
  const year = Number(d.slice(4));
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return false;
  const now = new Date();
  const age = now.getFullYear() - year - (now < new Date(now.getFullYear(), month - 1, day) ? 1 : 0);
  return age >= 16 && age <= 120;
}

/** "95750000" → "95750-000". */
export function formatCep(value: string): string {
  return digits(value).slice(0, 8).replace(/^(\d{5})(\d)/, '$1-$2');
}

/** Valor em reais a partir dos dígitos: "123456" → "1.234,56". Um número é tratado como reais. */
export function formatMoney(value: string | number): string {
  const d = digits(typeof value === 'number' ? value.toFixed(2) : value).replace(/^0+(?=\d{3})/, '');
  if (d.length < 3) return d;
  return `${d.slice(0, -2).replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${d.slice(-2)}`;
}

export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}

export { digits as onlyDigits };
