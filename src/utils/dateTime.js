/**
 * Utilidades de fecha y hora con soporte de zona horaria del navegador.
 */

export function getUserTimeZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Argentina/Buenos_Aires';
  } catch {
    return 'America/Argentina/Buenos_Aires';
  }
}

export function formatLocalDate(dateStr, style = 'long') {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  if (Number.isNaN(date.getTime())) return dateStr;

  return date.toLocaleDateString('es-ES', {
    weekday: style === 'long' ? 'long' : 'short',
    day: 'numeric',
    month: style === 'long' ? 'long' : 'short',
  });
}

export function getTomorrowDateString() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function isSlotInFuture(dateStr, timeStr) {
  if (!dateStr || !timeStr) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, min] = timeStr.split(':').map(Number);
  const slotDate = new Date(y, m - 1, d, hh, min, 0, 0);
  return slotDate.getTime() > Date.now();
}
