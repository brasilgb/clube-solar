/** Mesmo dia, `months` meses antes; num mês mais curto, cai no último dia (31/05 − 3 meses = 28/02). */
export function monthsAgo(date: Date, months: number): Date {
  const result = new Date(date.getFullYear(), date.getMonth() - months, 1);
  const lastDay = new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate();
  result.setDate(Math.min(date.getDate(), lastDay));
  return result;
}
