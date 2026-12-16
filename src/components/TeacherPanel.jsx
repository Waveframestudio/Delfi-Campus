import { useState } from 'react';
import {
  Calendar,
  Check,
  Clock,
  ExternalLink,
  Link2,
  Plus,
  Trash2,
  Video,
} from 'lucide-react';
import { formatLocalDate, getTomorrowDateString } from '../utils/dateTime';
import { getSafeExternalUrl } from '../utils/url';
import ConfirmModal from './ConfirmModal';

export default function TeacherPanel({
  classes,
  slots,
  bookings,
  onAddClass,
  onDeleteClass,
  onAddSlot,
  onDeleteSlot,
  onUpdateBookingLink,
  onUpdateBookingStatus,
}) {
  const [section, setSection] = useState('bookings');

  // New slot form
  const [slotDate, setSlotDate] = useState(getTomorrowDateString);
  const [slotTime, setSlotTime] = useState('15:00');

  // New class form
  const [newClass, setNewClass] = useState({
    title: '',
    level: 'B1 - B2',
    category: 'Conversación',
    duration: 50,
    price: 18,
    modality: '1:1 Online',
    capacity: 1,
    platform: 'Google Meet',
    defaultLink: 'https://meet.google.com/',
    description: '',
  });

  // Inline link edits per booking
  const [linkDrafts, setLinkDrafts] = useState({});

  // Confirm dialogs
  const [confirmDeleteClassId, setConfirmDeleteClassId] = useState(null);
  const [confirmCancelBookingId, setConfirmCancelBookingId] = useState(null);

  const activeBookings = bookings.filter((b) => b.status !== 'Cancelada');
  const availableSlots = slots.filter((s) => s.available);
  const estimatedRevenue = activeBookings.reduce((sum, b) => sum + Number(b.price || 0), 0);

  const classToDelete = classes.find((c) => c.id === confirmDeleteClassId);
  const bookingToCancel = bookings.find((b) => b.id === confirmCancelBookingId);

  const handleCreateSlot = (e) => {
    e.preventDefault();
    if (!slotDate || !slotTime) return;
    onAddSlot({ date: slotDate, time: slotTime });
  };

  const handleCreateClass = (e) => {
    e.preventDefault();
    if (!newClass.title.trim()) return;
    onAddClass({
      ...newClass,
      title: newClass.title.trim(),
      description:
        newClass.description.trim() ||
        'Clase personalizada en vivo con práctica guiada y material de apoyo.',
      duration: Number(newClass.duration) || 50,
      price: Number(newClass.price) || 15,
      capacity: newClass.modality === 'Grupal Online' ? 4 : 1,
      defaultLink: getSafeExternalUrl(newClass.defaultLink),
    });
    setNewClass({
      title: '',
      level: 'B1 - B2',
      category: 'Conversación',
      duration: 50,
      price: 18,
      modality: '1:1 Online',
      capacity: 1,
      platform: 'Google Meet',
      defaultLink: 'https://meet.google.com/',
      description: '',
    });
  };

  return (
    <section>
      <div className="section-head">
        <div>
          <h2>Panel de Profesora</h2>
          <p className="section-sub">
            Administra tus reservas, enlaces de Zoom/Google Meet, horarios y catálogo de clases.
          </p>
        </div>
      </div>

      <div className="grid-4">
        <div className="stat-card">
          <span className="stat-label">Reservas activas</span>
          <span className="stat-value">{activeBookings.length}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Horarios libres</span>
          <span className="stat-value">{availableSlots.length}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Clases en catálogo</span>
          <span className="stat-value">{classes.length}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Ingresos estimados</span>
          <span className="stat-value">${estimatedRevenue} USD</span>
        </div>
      </div>

      <div className="filter-row" style={{ marginBottom: 20 }}>
        <button
          type="button"
          className={`filter-chip ${section === 'bookings' ? 'active' : ''}`}
          onClick={() => setSection('bookings')}
        >
          Reservas ({bookings.length})
        </button>
        <button
          type="button"
          className={`filter-chip ${section === 'slots' ? 'active' : ''}`}
          onClick={() => setSection('slots')}
        >
          Disponibilidad ({slots.length})
        </button>
        <button
          type="button"
          className={`filter-chip ${section === 'classes' ? 'active' : ''}`}
          onClick={() => setSection('classes')}
        >
          Catálogo de clases ({classes.length})
        </button>
      </div>

      {section === 'bookings' && (
        <div className="stack">
          {bookings.length === 0 ? (
            <div className="empty-state">
              <Calendar size={26} />
              <strong>Aún no hay reservas</strong>
              <span>Cuando un alumno reserve una clase, aparecerá aquí para que gestiones su enlace.</span>
            </div>
          ) : (
            bookings.map((booking) => {
              const draft = linkDrafts[booking.id] ?? booking.meetingLink ?? '';
              const safeMeetingUrl = getSafeExternalUrl(booking.meetingLink);

              return (
                <article key={booking.id} className="card">
                  <div className="booking-card" style={{ padding: 0, border: 'none' }}>
                    <div className="booking-info">
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                        <span
                          className={`badge ${
                            booking.status === 'Cancelada'
                              ? 'badge-red'
                              : booking.status === 'Confirmada'
                                ? 'badge-green'
                                : 'badge-amber'
                          }`}
                        >
                          {booking.status}
                        </span>
                        <span className="badge badge-indigo">{booking.classTitle}</span>
                        <span className="badge badge-neutral">${booking.price} USD</span>
                      </div>

                      <div className="teacher-meta">
                        <strong>{booking.studentName}</strong>
                        <span>({booking.studentEmail})</span>
                        <span style={{ textTransform: 'capitalize' }}>
                          {formatLocalDate(booking.date, 'short')} · {booking.time} hs
                        </span>
                      </div>
                      {booking.notes && (
                        <p style={{ fontSize: '0.84rem', color: 'var(--ink-subtle)' }}>
                          Nota del alumno: “{booking.notes}”
                        </p>
                      )}
                    </div>

                    <div className="booking-actions">
                      {booking.status !== 'Confirmada' && (
                        <button
                          type="button"
                          className="btn btn-success btn-sm"
                          onClick={() => onUpdateBookingStatus(booking.id, 'Confirmada')}
                        >
                          <Check size={14} /> Confirmar
                        </button>
                      )}
                      {booking.status !== 'Cancelada' && (
                        <button
                          type="button"
                          className="btn btn-danger-ghost btn-sm"
                          onClick={() => setConfirmCancelBookingId(booking.id)}
                        >
                          Cancelar
                        </button>
                      )}
                    </div>
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      gap: 8,
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      paddingTop: 12,
                      borderTop: '1px solid var(--border)',
                    }}
                  >
                    <Link2 size={15} color="var(--primary)" />
                    <input
                      className="input"
                      style={{ flex: 1, minWidth: 220 }}
                      type="url"
                      placeholder="https://meet.google.com/... o https://zoom.us/j/..."
                      value={draft}
                      onChange={(e) =>
                        setLinkDrafts((prev) => ({ ...prev, [booking.id]: e.target.value }))
                      }
                    />
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => onUpdateBookingLink(booking.id, draft)}
                    >
                      Guardar enlace
                    </button>
                    {safeMeetingUrl && (
                      <a
                        href={safeMeetingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-secondary btn-sm"
                      >
                        <Video size={14} /> Abrir <ExternalLink size={12} />
                      </a>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}

      {section === 'slots' && (
        <div className="stack">
          <form onSubmit={handleCreateSlot} className="card">
            <h3 style={{ fontSize: '1rem' }}>Agregar horario disponible</h3>
            <div className="form-grid" style={{ alignItems: 'end' }}>
              <div className="field">
                <label htmlFor="slot-date">Fecha</label>
                <input
                  id="slot-date"
                  className="input"
                  type="date"
                  value={slotDate}
                  onChange={(e) => setSlotDate(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="slot-time">Hora</label>
                <input
                  id="slot-time"
                  className="input"
                  type="time"
                  value={slotTime}
                  onChange={(e) => setSlotTime(e.target.value)}
                  required
                />
              </div>
              <div>
                <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
                  <Plus size={16} /> Agregar horario
                </button>
              </div>
            </div>
          </form>

          <div className="slots-grid">
            {slots.map((slot) => (
              <div
                key={slot.id}
                className="card"
                style={{
                  padding: 14,
                  gap: 8,
                  opacity: slot.available ? 1 : 0.65,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className={`badge ${slot.available ? 'badge-green' : 'badge-neutral'}`}>
                    {slot.available ? 'Disponible' : 'Reservado'}
                  </span>
                  {slot.available && (
                    <button
                      type="button"
                      className="btn btn-danger-ghost btn-sm"
                      style={{ padding: 4 }}
                      onClick={() => onDeleteSlot(slot.id)}
                      aria-label="Eliminar horario"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
                <strong style={{ textTransform: 'capitalize' }}>{formatLocalDate(slot.date, 'short')}</strong>
                <span style={{ fontSize: '0.84rem', color: 'var(--ink-muted)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <Clock size={13} /> {slot.time} hs
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {section === 'classes' && (
        <div className="stack">
          <form onSubmit={handleCreateClass} className="card">
            <h3 style={{ fontSize: '1rem' }}>Nueva clase para el catálogo</h3>
            <div className="form-grid">
              <div className="field">
                <label>Título de la clase</label>
                <input
                  className="input"
                  placeholder="Ej. Preparación IELTS"
                  value={newClass.title}
                  onChange={(e) => setNewClass({ ...newClass, title: e.target.value })}
                  required
                />
              </div>
              <div className="field">
                <label>Nivel</label>
                <input
                  className="input"
                  placeholder="Ej. B2 - C1"
                  value={newClass.level}
                  onChange={(e) => setNewClass({ ...newClass, level: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Categoría</label>
                <select
                  className="select"
                  value={newClass.category}
                  onChange={(e) => setNewClass({ ...newClass, category: e.target.value })}
                >
                  <option value="Conversación">Conversación</option>
                  <option value="General">General</option>
                  <option value="Business">Business</option>
                  <option value="Exámenes">Exámenes</option>
                </select>
              </div>
              <div className="field">
                <label>Modalidad</label>
                <select
                  className="select"
                  value={newClass.modality}
                  onChange={(e) => setNewClass({ ...newClass, modality: e.target.value })}
                >
                  <option value="1:1 Online">1:1 Online</option>
                  <option value="Grupal Online">Grupal Online</option>
                </select>
              </div>
              <div className="field">
                <label>Duración (min)</label>
                <input
                  className="input"
                  type="number"
                  min={20}
                  max={180}
                  value={newClass.duration}
                  onChange={(e) => setNewClass({ ...newClass, duration: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Precio (USD)</label>
                <input
                  className="input"
                  type="number"
                  min={1}
                  value={newClass.price}
                  onChange={(e) => setNewClass({ ...newClass, price: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Plataforma</label>
                <select
                  className="select"
                  value={newClass.platform}
                  onChange={(e) => setNewClass({ ...newClass, platform: e.target.value })}
                >
                  <option value="Google Meet">Google Meet</option>
                  <option value="Zoom">Zoom</option>
                </select>
              </div>
            </div>

            <div className="field">
              <label>Enlace predeterminado de Zoom / Google Meet</label>
              <input
                className="input"
                type="url"
                placeholder="https://meet.google.com/..."
                value={newClass.defaultLink}
                onChange={(e) => setNewClass({ ...newClass, defaultLink: e.target.value })}
              />
            </div>

            <div className="field">
              <label>Descripción</label>
              <textarea
                className="textarea"
                rows={2}
                placeholder="Describe qué van a practicar en esta clase..."
                value={newClass.description}
                onChange={(e) => setNewClass({ ...newClass, description: e.target.value })}
              />
            </div>

            <div>
              <button type="submit" className="btn btn-primary">
                <Plus size={16} /> Publicar clase
              </button>
            </div>
          </form>

          <div className="grid-3">
            {classes.map((item) => (
              <article key={item.id} className="card">
                <div className="class-top">
                  <span className="badge badge-indigo">{item.level}</span>
                  <button
                    type="button"
                    className="btn btn-danger-ghost btn-sm"
                    onClick={() => setConfirmDeleteClassId(item.id)}
                  >
                    <Trash2 size={14} /> Eliminar
                  </button>
                </div>
                <h3 className="class-title">{item.title}</h3>
                <p className="class-desc">{item.description}</p>
                <div className="class-meta">
                  <span>${item.price} USD</span>
                  <span>{item.duration} min</span>
                  <span>{item.platform}</span>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(confirmDeleteClassId)}
        title="¿Eliminar esta clase del catálogo?"
        description={
          classToDelete
            ? `Se eliminará "${classToDelete.title}" del catálogo público. Las reservas existentes conservarán su historial.`
            : ''
        }
        confirmLabel="Sí, eliminar"
        onCancel={() => setConfirmDeleteClassId(null)}
        onConfirm={() => {
          if (confirmDeleteClassId) {
            onDeleteClass(confirmDeleteClassId);
            setConfirmDeleteClassId(null);
          }
        }}
      />

      <ConfirmModal
        open={Boolean(confirmCancelBookingId)}
        title="¿Cancelar la reserva del alumno?"
        description={
          bookingToCancel
            ? `Se cancelará la clase "${bookingToCancel.classTitle}" de ${bookingToCancel.studentName} y el horario volverá a quedar disponible.`
            : ''
        }
        confirmLabel="Sí, cancelar reserva"
        onCancel={() => setConfirmCancelBookingId(null)}
        onConfirm={() => {
          if (confirmCancelBookingId) {
            onUpdateBookingStatus(confirmCancelBookingId, 'Cancelada');
            setConfirmCancelBookingId(null);
          }
        }}
      />
    </section>
  );
}
