// All human-facing dates and money go through Intl, using the viewer's own
// locale (navigator default) — never hand-built formats.

const money = new Intl.NumberFormat(undefined, {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const moneyCompact = new Intl.NumberFormat(undefined, {
  style: 'currency',
  currency: 'INR',
  notation: 'compact',
  maximumFractionDigits: 1,
});

const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const dateOnly = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });
const monthYear = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' });
const monthShort = new Intl.DateTimeFormat(undefined, { month: 'short' });

export function fmtMoney(amount) {
  return money.format(Number(amount) || 0);
}

export function fmtMoneyCompact(amount) {
  return moneyCompact.format(Number(amount) || 0);
}

export function fmtDate(iso) {
  return iso ? dateTime.format(new Date(iso)) : '—';
}

export function fmtDateShort(iso) {
  return iso ? dateOnly.format(new Date(iso)) : '—';
}

// `YYYY-MM-DD` strings from the API are calendar dates, not instants. Parsing
// them as local dates avoids the off-by-one-day shift `new Date('2026-06-28')`
// causes west of UTC.
export function parseDay(day) {
  if (!day) return null;
  const [y, m, d] = String(day).split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function fmtDay(day) {
  const d = parseDay(day);
  return d ? dateOnly.format(d) : '—';
}

export function fmtMonth(date) {
  return monthYear.format(date);
}

export function fmtMonthShort(date) {
  return monthShort.format(date);
}

export function monthKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

// Humanise SCREAMING_SNAKE enums for copy that isn't covered by <Badge>.
export function humanize(value) {
  if (!value) return '';
  const s = String(value).toLowerCase().replaceAll('_', ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}
