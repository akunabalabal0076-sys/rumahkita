export function uid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function todayISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function offsetDaysISO(deltaDays) {
  const d = new Date();
  d.setDate(d.getDate() + deltaDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function currentMonthISO() {
  return todayISO().slice(0, 7);
}

export function formatRupiah(amount) {
  const num = Number(amount) || 0;
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatKm(km) {
  const num = Number(km) || 0;
  return `${new Intl.NumberFormat('id-ID').format(num)} km`;
}

export function formatDate(isoDate) {
  if (!isoDate) return '-';
  const parts = isoDate.slice(0, 10).split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatDayName(isoDate) {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(date);
}

export function formatMonthLabel(monthIso) {
  if (!monthIso) return '';
  const [y, m] = monthIso.split('-').map(Number);
  const date = new Date(y, (m || 1) - 1, 1);
  return new Intl.DateTimeFormat('id-ID', {
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function daysUntil(isoDate) {
  if (!isoDate) return null;
  const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return null;
  const target = new Date(y, m - 1, d);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target - today) / (1000 * 60 * 60 * 24));
}

export function relativeDueLabel(isoDate) {
  const diff = daysUntil(isoDate);
  if (diff === null) return '';
  if (diff < 0) return `Terlewat ${Math.abs(diff)} hari`;
  if (diff === 0) return 'Hari ini';
  if (diff === 1) return 'Besok';
  if (diff <= 7) return `${diff} hari lagi`;
  return formatDate(isoDate);
}

export const DAYS_OF_WEEK = [
  { key: 'Senin', short: 'Sen', jsDay: 1 },
  { key: 'Selasa', short: 'Sel', jsDay: 2 },
  { key: 'Rabu', short: 'Rab', jsDay: 3 },
  { key: 'Kamis', short: 'Kam', jsDay: 4 },
  { key: 'Jumat', short: 'Jum', jsDay: 5 },
  { key: 'Sabtu', short: 'Sab', jsDay: 6 },
  { key: 'Minggu', short: 'Min', jsDay: 0 },
];

export function todayDayKey() {
  const jsDay = new Date().getDay();
  return DAYS_OF_WEEK.find((d) => d.jsDay === jsDay)?.key || 'Senin';
}
