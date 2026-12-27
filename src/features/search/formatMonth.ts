export function formatMonth(date: string): string {
  const [year, month] = date.split('-');
  return `${year}년 ${Number(month)}월`;
}
