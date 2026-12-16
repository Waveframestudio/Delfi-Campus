import { useEffect, useState } from 'react';
import { Calendar, CheckCircle2, Clock, Globe, Video, X } from 'lucide-react';
import { formatLocalDate, getUserTimeZone, isSlotInFuture } from '../utils/dateTime';

export default function BookingModal({ classItem, slots, onClose, onConfirm }) {
  const availableSlots = slots.filter((s) => s.available && isSlotInFuture(s.date, s.time));
  const [selectedSlotId, setSelectedSlotId] = useState(availableSlots[0]?.id || '');
  const [studentName, setStudentName] = useState('');
  const [studentEmail, setStudentEmail] = useState('');
  const [notes, setNotes] = useState('');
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

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!selectedSlotId || !studentName.trim() || !studentEmail.trim()) return;
    const slot = availableSlots.find((s) => s.id === selectedSlotId);
    if (!slot) return;

    onConfirm({
      classItem,
      slot,
      studentName: studentName.trim(),
      studentEmail: studentEmail.trim(),
      notes: notes.trim(),
    });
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
              {classItem.duration} min · {classItem.modality} · {classItem.platform} · ${classItem.price} USD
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
                {availableSlots.map((slot) => (
                  <button
                    key={slot.id}
                    type="button"
                    className={`slot-btn ${selectedSlotId === slot.id ? 'selected' : ''}`}
                    onClick={() => setSelectedSlotId(slot.id)}
                  >
                    <strong style={{ textTransform: 'capitalize' }}>
                      {formatLocalDate(slot.date, 'short')}
                    </strong>
                    <span style={{ fontSize: '0.82rem', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <Clock size={13} /> {slot.time} hs
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="form-grid">
            <div className="field">
              <label htmlFor="student-name">2. Tu nombre</label>
              <input
                id="student-name"
                className="input"
                type="text"
                placeholder="Ej. Sofía Gómez"
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="student-email">Tu email</label>
              <input
                id="student-email"
                className="input"
                type="email"
                placeholder="sofia@email.com"
                value={studentEmail}
                onChange={(e) => setStudentEmail(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="student-notes">Objetivo o tema (opcional)</label>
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

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 4 }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancelar
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={!selectedSlotId || availableSlots.length === 0}
            >
              <CheckCircle2 size={16} />
              Confirmar reserva
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
