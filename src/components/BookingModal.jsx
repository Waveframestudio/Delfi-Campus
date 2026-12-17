import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, CheckCircle2, Clock, Globe, LogIn, Video, X } from 'lucide-react';
import { useAuth } from '../context/useAuth';
import { formatPrice } from '../utils/currency';
import { formatIsoDate, formatIsoTime, getUserTimeZone, isIsoInFuture } from '../utils/dateTime';

export default function BookingModal({
  classItem,
  slots,
  defaultCurrency = 'USD',
  onClose,
  onConfirm,
}) {
  const { user, profile } = useAuth();
  const availableSlots = slots.filter(
    (s) =>
      !s.is_blocked &&
      isIsoInFuture(s.start_at) &&
      s.booked_count < Math.min(s.capacity, classItem.capacity || 1)
  );

  const [selectedSlotId, setSelectedSlotId] = useState(availableSlots[0]?.id || '');
  const [currency, setCurrency] = useState(defaultCurrency);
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
    if (!user || !selectedSlotId) return;
    const slot = availableSlots.find((s) => s.id === selectedSlotId);
    if (!slot) return;

    setSubmitting(true);
    try {
      await onConfirm({
        classItem,
        slot,
        currency,
        notes: notes.trim(),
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
            <span className="badge badge-indigo">{classItem.level}</span>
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
              <label>1. Elige un horario disponible</label>
              <span style={{ fontSize: '0.76rem', color: 'var(--ink-subtle)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <Globe size={12} /> {timeZone}
              </span>
            </div>
            {availableSlots.length === 0 ? (
              <div className="empty-state" style={{ padding: 20 }}>
                <Calendar size={22} />
                <span>No hay horarios disponibles en este momento. Vuelve pronto o consulta por nuevos turnos.</span>
              </div>
            ) : (
              <div className="slots-grid">
                {availableSlots.map((slot) => {
                  const maxSpots = Math.min(slot.capacity, classItem.capacity || 1);
                  const remaining = maxSpots - slot.booked_count;
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      className={`slot-btn ${selectedSlotId === slot.id ? 'selected' : ''}`}
                      onClick={() => setSelectedSlotId(slot.id)}
                    >
                      <strong style={{ textTransform: 'capitalize' }}>
                        {formatIsoDate(slot.start_at, 'short')}
                      </strong>
                      <span style={{ fontSize: '0.82rem', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <Clock size={13} /> {formatIsoTime(slot.start_at)} hs
                        {maxSpots > 1 && ` · ${remaining} cupo${remaining === 1 ? '' : 's'}`}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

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

              <div
                style={{
                  background: 'var(--surface-muted)',
                  padding: '10px 14px',
                  borderRadius: 'var(--radius-sm)',
                  fontSize: '0.82rem',
                  color: 'var(--ink-muted)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <Video size={16} color="var(--primary)" />
                Al confirmar verás el enlace directo de {classItem.platform} en “Mis Clases”.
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
                disabled={submitting || !selectedSlotId || availableSlots.length === 0}
              >
                <CheckCircle2 size={16} />
                {submitting ? 'Reservando...' : 'Confirmar reserva'}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
