/**
 * Motor de disponibilidad semanal recurrente con soporte de zonas horarias,
 * excepciones (feriados/vacaciones), solapamientos y cupos grupales.
 */

export const DAY_NAMES_ES = [
  'Domingo',
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
];

function getWallClockParts(date, timeZone) {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = Object.fromEntries(fmt.formatToParts(date).map((p) => [p.type, p.value]));
  const hour = parts.hour === '24' ? 0 : Number(parts.hour);
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour,
    minute: Number(parts.minute),
  };
}

/**
 * Convierte una fecha/hora de pared en `timeZone` a un objeto Date UTC exacto.
 */
export function zonedWallTimeToUtc(year, month, day, hour, minute, timeZone) {
  const desiredUtcMs = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
  let guess = new Date(desiredUtcMs);
  const actual = getWallClockParts(guess, timeZone);
  const actualUtcMs = Date.UTC(actual.year, actual.month - 1, actual.day, actual.hour, actual.minute, 0, 0);
  const diffMs = desiredUtcMs - actualUtcMs;
  guess = new Date(desiredUtcMs + diffMs);
  return guess;
}

function parseTimeToMinutes(timeStr) {
  if (!timeStr) return 0;
  const [hh, mm] = timeStr.split(':').map(Number);
  return hh * 60 + mm;
}

function formatDateYmd(year, month, day) {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * Genera los slots disponibles para una clase en los próximos `booking_horizon_days`.
 */
export function generateAvailableSlots({
  classItem,
  rules = [],
  exceptions = [],
  busyIntervals = [],
  settings = {},
  excludeBookingStartAt = null,
}) {
  if (!classItem) return [];

  const teacherTz = settings.timezone || 'America/Argentina/Buenos_Aires';
  const minNoticeHours = Number(settings.min_booking_notice_hours ?? 2);
  const horizonDays = Number(settings.booking_horizon_days ?? 21);
  const intervalMin = Number(settings.slot_interval_min ?? 60);
  const durationMin = Number(classItem.duration_min ?? 60);
  const isGroup = classItem.modality === 'Grupal Online';
  const maxCapacity = isGroup ? Number(classItem.capacity || 4) : 1;

  const nowMs = Date.now();
  const minStartMs = nowMs + minNoticeHours * 3600 * 1000;

  const todayParts = getWallClockParts(new Date(), teacherTz);
  const slots = [];

  for (let offset = 0; offset < horizonDays; offset += 1) {
    const baseDate = new Date(Date.UTC(todayParts.year, todayParts.month - 1, todayParts.day + offset));
    const year = baseDate.getUTCFullYear();
    const month = baseDate.getUTCMonth() + 1;
    const day = baseDate.getUTCDate();
    const dayOfWeek = baseDate.getUTCDay();
    const dateStr = formatDateYmd(year, month, day);

    const dayExceptions = exceptions.filter((ex) => ex.exception_date === dateStr);
    if (dayExceptions.some((ex) => !ex.start_time && !ex.end_time)) {
      continue; // Día completo bloqueado
    }

    const dayRules = rules.filter((r) => r.is_active && r.day_of_week === dayOfWeek);
    if (dayRules.length === 0) continue;

    for (const rule of dayRules) {
      const ruleStartMin = parseTimeToMinutes(rule.start_time);
      const ruleEndMin = parseTimeToMinutes(rule.end_time);

      for (let m = ruleStartMin; m + durationMin <= ruleEndMin; m += intervalMin) {
        const slotEndMin = m + durationMin;

        // Verificar excepciones parciales en el día
        const blockedByException = dayExceptions.some((ex) => {
          const exStart = parseTimeToMinutes(ex.start_time);
          const exEnd = parseTimeToMinutes(ex.end_time);
          return m < exEnd && slotEndMin > exStart;
        });
        if (blockedByException) continue;

        const hh = Math.floor(m / 60);
        const mm = m % 60;
        const startUtc = zonedWallTimeToUtc(year, month, day, hh, mm, teacherTz);
        const startMs = startUtc.getTime();
        const endMs = startMs + durationMin * 60 * 1000;

        if (startMs < minStartMs) continue;

        const startIso = startUtc.toISOString();
        if (excludeBookingStartAt && new Date(excludeBookingStartAt).getTime() === startMs) {
          continue;
        }

        // Verificar solapamientos con reservas activas
        let hasOtherOverlap = false;
        let sameGroupCount = 0;

        for (const b of busyIntervals) {
          const bStart = new Date(b.start_at).getTime();
          const bEnd = bStart + Number(b.duration_min || 60) * 60 * 1000;
          if (bStart < endMs && bEnd > startMs) {
            if (isGroup && b.class_id === classItem.id && bStart === startMs) {
              sameGroupCount += 1;
            } else {
              hasOtherOverlap = true;
              break;
            }
          }
        }

        if (hasOtherOverlap) continue;
        const remainingSpots = maxCapacity - sameGroupCount;
        if (remainingSpots <= 0) continue;

        slots.push({
          start_at: startIso,
          remainingSpots,
          maxCapacity,
        });
      }
    }
  }

  return slots.sort((a, b) => a.start_at.localeCompare(b.start_at));
}

/**
 * Agrupa slots por día calendario en la zona horaria local del usuario.
 */
export function groupSlotsByLocalDay(slots) {
  const groups = new Map();
  for (const slot of slots) {
    const d = new Date(slot.start_at);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const label = d.toLocaleDateString('es-ES', {
      weekday: 'long',
      day: 'numeric',
      month: 'short',
    });
    if (!groups.has(key)) {
      groups.set(key, { key, label, items: [] });
    }
    groups.get(key).items.push(slot);
  }
  return Array.from(groups.values());
}

export function canStudentModifyBooking(startAtIso, minCancelNoticeHours = 24) {
  const startMs = new Date(startAtIso).getTime();
  return startMs - Date.now() >= Number(minCancelNoticeHours) * 3600 * 1000;
}
