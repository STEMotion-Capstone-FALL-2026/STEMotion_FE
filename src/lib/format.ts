/** The one way dates, lengths and numbers are written. A clip's length and size live in utils/fileInfo. */
const valid = (iso?: string | number | null) => {
  if (iso == null || iso === '') return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
};
const two = (n: number) => String(n).padStart(2, '0');

/** 25/12/2026 */
export const formatDate = (iso?: string | number | null): string => {
  const d = valid(iso);
  return d ? `${two(d.getDate())}/${two(d.getMonth() + 1)}/${d.getFullYear()}` : '';
};
/** 20:43 */
export const formatHour = (iso?: string | number | null): string => {
  const d = valid(iso);
  return d ? `${two(d.getHours())}:${two(d.getMinutes())}` : '';
};
/** 25/12/2026, 20:43 */
export const formatDateTime = (iso?: string | number | null): string => {
  const d = valid(iso);
  return d ? `${formatDate(iso)}, ${formatHour(iso)}` : '';
};
/** The length of one scene: "18 giây". A whole clip is written 0:46 (formatDuration). */
export const formatSeconds = (seconds: number): string => `${Number(seconds.toFixed(1)).toLocaleString('vi-VN')} giây`;
/** 7.200 */
export const formatNumber = (n?: number | null): string => (n ?? 0).toLocaleString('vi-VN');
/** 83,8% */
export const formatPercent = (n: number): string => `${n.toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%`;
/** 20,00 USD; a single AI call costs far less than a cent, so a table of calls asks for more digits. */
export const formatUsd = (n: number, digits = 2): string => `${n.toLocaleString('vi-VN', { minimumFractionDigits: digits, maximumFractionDigits: digits })} USD`;
