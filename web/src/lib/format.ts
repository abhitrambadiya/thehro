export function formatCurrency(value: number, decimals = 0): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatNumber(value: number, decimals = 0): string {
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatPercent(value: number, decimals = 1): string {
  return `${value.toFixed(decimals)}%`;
}

export function formatSqlHeader(column: string): string {
  return column
    .replace(/_pct$/i, ' (%)')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export function formatSqlCell(column: string, value: string | number | null): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'string') return value;
  if (column.endsWith('_pct')) return `${value.toFixed(1)}%`;
  if (column.includes('monthly_charges')) return formatCurrency(value, 2);
  if (Number.isInteger(value)) return formatNumber(value);
  return formatNumber(value, 2);
}
