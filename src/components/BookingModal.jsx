import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, CheckCircle2, Clock, Globe, LogIn, RefreshCw, Video, X } from 'lucide-react';
import { useAuth } from '../context/useAuth';
import { formatPrice } from '../utils/currency';
import { formatIsoTime, getUserTimeZone } from '../utils/dateTime';
import { generateAvailableSlots, groupSlotsByLocalDay } from '../utils/scheduleEngine';

export default function BookingModal({
  classItem,
  rules,
  exceptions,
  busyIntervals,
  settings,
  rescheduleBooking = null,
  defaultCurrency = 'USD',
  onClose,
  onConfirm,
}) {
  const { user, profile } = useAuth();
  const isReschedule = Boolean(rescheduleBooking);

  const availableSlots = useMemo(
    () =>
      generateAvailableSlots({
        classItem,
        rules,
        exceptions,
        busyIntervals,
        settings,
        excludeBookingStartAt: rescheduleBooking?.start_at ?? null,
      }),
    [classItem, rules, exceptions, busyIntervals, settings, rescheduleBooking]
  );

  const dayGroups = useMemo(() => groupSlotsByLocalDay(availableSlots), [availableSlots]);

  const [selectedStartAt, setSelectedStartAt] = useState(() => availableSlots[0]?.start_at || '');
  const [currency, setCurrency] = useState(rescheduleBooking?.currency || defaultCurrency);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const timeZone = getUserTimeZone();

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  const selectedPrice = currency === 'ARS' ? classItem.price_ars : classItem.price_usd;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user || !selectedStartAt) return;

    setSubmitting(true);
    try {
      await onConfirm({
        classItem,
        startAt: selectedStartAt,
        currency,
        notes: notes.trim(),
        rescheduleBookingId: rescheduleBooking?.id ?? null,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="booking-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <div>
            <span className="badge badge-indigo">
              {isReschedule ? 'Reprogramar clase' : classItem.level}
            </span>
            <h2 id="booking-modal-title" style={{ marginTop: 8 }}>
              {classItem.title}
            </h2>
            <p className="section-sub">
              {classItem.duration_min} min · {classItem.modality} · {classItem.platform} ·{' '}
              {formatPrice(selectedPrice, currency)}
            </p>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onClose}
            aria-label="Cerrar"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="stack">
          <div className="field">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <label>
                1. {isReschedule ? 'Elige el nuevo horario' : 'Elige un horario disponible'}
              </label>
              <span style={{ fontSize: '0.76rem', color: 'var(--ink-subtle)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <Globe size={12} /> {timeZone}
              </span>
            </div>

            {dayGroups.length === 0 ? (
              <div className="empty-state" style={{ padding: 20 }}>
                <Calendar size={22} />
                <span>No hay horarios disponibles en los próximos días. Vuelve a consultar pronto.</span>
              </div>
            ) : (
              <div className="stack" style={{ maxHeight: 240, overflowY: 'auto', paddingRight: 4 }}>
                {dayGroups.map((group) => (
                  <div key={group.key} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <strong style={{ fontSize: '0.82rem', textTransform: 'capitalize', color: 'var(--ink-muted)' }}>
                      {group.label}
                    </strong>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                      {group.items.map((slot) => (
                        <button
                          key={slot.start_at}
                          type="button"
                          className={`slot-btn ${selectedStartAt === slot.start_at ? 'selected' : ''}`}
                          style={{ padding: '7px 12px', minWidth: 96 }}
                          onClick={() => setSelectedStartAt(slot.start_at)}
                        >
                          <span style={{ fontSize: '0.85rem', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <Clock size={13} /> {formatIsoTime(slot.start_at)} hs
                          </span>
                          {slot.maxCapacity > 1 && (
                            <span style={{ fontSize: '0.72rem', color: 'var(--ink-subtle)' }}>
                              {slot.remainingSpots} cupo{slot.remainingSpots === 1 ? '' : 's'}
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {!isReschedule && (
            <div className="field">
              <label>2. Moneda de pago</label>
              <div className="nav-pills" style={{ width: 'fit-content' }}>
                <button
                  type="button"
                  className={`nav-pill ${currency === 'USD' ? 'active' : ''}`}
                  onClick={() => setCurrency('USD')}
                >
                  {formatPrice(classItem.price_usd, 'USD')}
                </button>
                <button
                  type="button"
                  className={`nav-pill ${currency === 'ARS' ? 'active' : ''}`}
                  onClick={() => setCurrency('ARS')}
                >
                  {formatPrice(classItem.price_ars, 'ARS')}
                </button>
              </div>
            </div>
          )}

          {!user ? (
            <div className="empty-state" style={{ padding: 18 }}>
              <strong>Inicia sesión para confirmar tu reserva</strong>
              <span style={{ fontSize: '0.85rem' }}>
                Así tus clases y enlaces quedan guardados de forma privada en tu cuenta.
              </span>
              <Link to="/login" className="btn btn-primary btn-sm" onClick={onClose}>
                <LogIn size={15} />
                Ingresar o crear cuenta
              </Link>
            </div>
          ) : (
            <>
              {!isReschedule && (
                <>
                  <div
                    style={{
                      background: 'var(--surface-muted)',
                      padding: '10px 14px',
                      borderRadius: 'var(--radius-sm)',
                      fontSize: '0.84rem',
                      color: 'var(--ink-muted)',
                    }}
                  >
                    Reservando como <strong>{profile?.full_name || user.email}</strong> ({user.email})
                  </div>

                  <div className="field">
                    <label htmlFor="student-notes">3. Objetivo o tema (opcional)</label>
                    <textarea
                      id="student-notes"
                      className="textarea"
                      rows={2}
                      placeholder="Ej. Quiero practicar para una entrevista en inglés..."
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                    />
                  </div>
                </>
              )}

              <div
                style={{
                  background: 'var(--surface-muted)',
                  padding: '10px 14px',
                  borderRadius: 'var(--radius-sm)',
                  fontSize: '0.8rem',
                  color: 'var(--ink-muted)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <Video size={16} color="var(--primary-ink)" />
                <span>
                  Puedes cancelar o reprogramar hasta {settings?.min_cancel_notice_hours ?? 24} hs antes del inicio.
                </span>
              </div>
            </>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 4 }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancelar
            </button>
            {user && (
              <button
                type="submit"
                className="btn btn-primary"
                disabled={submitting || !selectedStartAt || availableSlots.length === 0}
              >
                {isReschedule ? <RefreshCw size={16} /> : <CheckCircle2 size={16} />}
                {submitting
                  ? 'Procesando...'
                  : isReschedule
                    ? 'Confirmar nuevo horario'
                    : 'Confirmar reserva'}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
