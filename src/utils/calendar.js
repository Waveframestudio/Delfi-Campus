import { getSafeExternalUrl } from './url';

function toIcsUtc(date) {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

export function getGoogleCalendarUrl(booking) {
  const start = new Date(booking.start_at);
  const end = new Date(start.getTime() + Number(booking.duration_min || 60) * 60 * 1000);
  const safeLink = getSafeExternalUrl(booking.meeting_link);

  const details = [
    `Clase de inglés en Delfi's Campus (${booking.level})`,
    `Plataforma: ${booking.platform}`,
    safeLink ? `Enlace: ${safeLink}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `Inglés: ${booking.class_title} — Delfi's Campus`,
    dates: `${toIcsUtc(start)}/${toIcsUtc(end)}`,
    details,
    location: safeLink || booking.platform,
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function downloadIcsFile(booking) {
  const start = new Date(booking.start_at);
  const end = new Date(start.getTime() + Number(booking.duration_min || 60) * 60 * 1000);
  const safeLink = getSafeExternalUrl(booking.meeting_link);

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Delfis Campus//ES',
    'BEGIN:VEVENT',
    `UID:${booking.id}@delfiscampus`,
    `DTSTAMP:${toIcsUtc(new Date())}`,
    `DTSTART:${toIcsUtc(start)}`,
    `DTEND:${toIcsUtc(end)}`,
    `SUMMARY:Inglés: ${booking.class_title} — Delfi's Campus`,
    `DESCRIPTION:Plataforma: ${booking.platform}${safeLink ? `\\nEnlace: ${safeLink}` : ''}`,
    `LOCATION:${safeLink || booking.platform}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `clase-delfis-campus-${booking.id.slice(0, 8)}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
