import { useState } from 'react';
import {
  Calendar,
  CalendarOff,
  Check,
  Clock,
  ExternalLink,
  Link2,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  Video,
} from 'lucide-react';
import { formatPrice } from '../utils/currency';
import {
  formatIsoDate,
  formatIsoTime,
  getTomorrowDateString,
} from '../utils/dateTime';
import { DAY_NAMES_ES } from '../utils/scheduleEngine';
import { getSafeExternalUrl } from '../utils/url';
import ConfirmModal from './ConfirmModal';

export default function TeacherPanel({
  classes,
  rules,
  exceptions,
  settings,
  bookings,
  onAddClass,
  onDeleteClass,
  onAddRule,
  onToggleRule,
  onDeleteRule,
  onAddException,
  onDeleteException,
  onUpdateSettings,
  onOpenReschedule,
  onUpdateBookingLink,
  onUpdateBookingStatus,
}) {
  const [section, setSection] = useState('bookings');

  // Weekly rule form
  const [ruleDay, setRuleDay] = useState(1);
  const [ruleStart, setRuleStart] = useState('09:00');
  const [ruleEnd, setRuleEnd] = useState('13:00');

  // Exception / block form
  const [exDate, setExDate] = useState(getTomorrowDateString);
  const [exFullDay, setExFullDay] = useState(true);
  const [exStart, setExStart] = useState('14:00');
  const [exEnd, setExEnd] = useState('18:00');
  const [exReason, setExReason] = useState('');

  // Settings form
  const [settingsDraft, setSettingsDraft] = useState({
    timezone: settings?.timezone || 'America/Argentina/Buenos_Aires',
    min_booking_notice_hours: settings?.min_booking_notice_hours ?? 2,
    min_cancel_notice_hours: settings?.min_cancel_notice_hours ?? 24,
    booking_horizon_days: settings?.booking_horizon_days ?? 21,
    slot_interval_min: settings?.slot_interval_min ?? 60,
  });

  // New class form
  const [newClass, setNewClass] = useState({
    title: '',
    level: 'B1 - B2',
    category: 'Conversación',
    duration_min: 50,
    price_usd: 18,
    price_ars: 22000,
    modality: '1:1 Online',
    capacity: 1,
    platform: 'Google Meet',
    default_link: 'https://meet.google.com/',
    description: '',
  });

  const [linkDrafts, setLinkDrafts] = useState({});
  const [confirmDeleteClassId, setConfirmDeleteClassId] = useState(null);
  const [confirmCancelBookingId, setConfirmCancelBookingId] = useState(null);

  const activeBookings = bookings.filter((b) => b.status !== 'Cancelada');
  const activeRules = rules.filter((r) => r.is_active);
  const estimatedUsd = activeBookings
    .filter((b) => b.currency === 'USD')
    .reduce((sum, b) => sum + Number(b.price_amount || 0), 0);

  const classToDelete = classes.find((c) => c.id === confirmDeleteClassId);
  const bookingToCancel = bookings.find((b) => b.id === confirmCancelBookingId);

  const handleCreateRule = async (e) => {
    e.preventDefault();
    if (!ruleStart || !ruleEnd || ruleEnd <= ruleStart) return;
    await onAddRule({
      day_of_week: Number(ruleDay),
      start_time: ruleStart,
      end_time: ruleEnd,
    });
  };

  const handleCreateException = async (e) => {
    e.preventDefault();
    if (!exDate) return;
    await onAddException({
      exception_date: exDate,
      start_time: exFullDay ? null : exStart,
      end_time: exFullDay ? null : exEnd,
      reason: exReason.trim(),
    });
    setExReason('');
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    await onUpdateSettings({
      timezone: settingsDraft.timezone,
      min_booking_notice_hours: Number(settingsDraft.min_booking_notice_hours),
      min_cancel_notice_hours: Number(settingsDraft.min_cancel_notice_hours),
      booking_horizon_days: Number(settingsDraft.booking_horizon_days),
      slot_interval_min: Number(settingsDraft.slot_interval_min),
    });
  };

  const handleCreateClass = async (e) => {
    e.preventDefault();
    if (!newClass.title.trim()) return;
    await onAddClass({
      title: newClass.title.trim(),
      level: newClass.level.trim() || 'B1 - B2',
      category: newClass.category,
      duration_min: Number(newClass.duration_min) || 50,
      price_usd: Number(newClass.price_usd) || 15,
      price_ars: Number(newClass.price_ars) || 18000,
      modality: newClass.modality,
      capacity: newClass.modality === 'Grupal Online' ? 4 : 1,
      platform: newClass.platform,
      default_link: getSafeExternalUrl(newClass.default_link),
      description:
        newClass.description.trim() ||
        'Clase personalizada en vivo con práctica guiada y material de apoyo.',
    });
    setNewClass({
      title: '',
      level: 'B1 - B2',
      category: 'Conversación',
      duration_min: 50,
      price_usd: 18,
      price_ars: 22000,
      modality: '1:1 Online',
      capacity: 1,
      platform: 'Google Meet',
      default_link: 'https://meet.google.com/',
      description: '',
    });
  };

  return (
    <section>
      <div className="section-head">
        <div>
          <h2>Panel de Profesora</h2>
          <p className="section-sub">
            Administra tus reservas, agenda semanal recurrente, bloqueos y catálogo de clases.
          </p>
        </div>
      </div>

      <div className="grid-4">
        <div className="stat-card">
          <span className="stat-label">Reservas activas</span>
          <span className="stat-value">{activeBookings.length}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Bloques semanales activos</span>
          <span className="stat-value">{activeRules.length}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Clases en catálogo</span>
          <span className="stat-value">{classes.length}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Ingresos USD activos</span>
          <span className="stat-value">${estimatedUsd} USD</span>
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
          className={`filter-chip ${section === 'schedule' ? 'active' : ''}`}
          onClick={() => setSection('schedule')}
        >
          Agenda y bloqueos ({rules.length})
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
              const draft = linkDrafts[booking.id] ?? booking.meeting_link ?? '';
              const safeMeetingUrl = getSafeExternalUrl(booking.meeting_link);
              const studentName = booking.profiles?.full_name || 'Alumno';
              const studentEmail = booking.profiles?.email || '';

              return (
                <article key={booking.id} className="card">
                  <div className="booking-card" style={{ padding: 0, border: 'none' }}>
                    <div className="booking-info">
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                        <span
                          className={`badge ${
                            booking.status === 'Cancelada'
                              ? 'badge-red'
                              : booking.status === 'Confirmada' || booking.status === 'Completada'
                                ? 'badge-green'
                                : 'badge-amber'
                          }`}
                        >
                          {booking.status}
                        </span>
                        <span className="badge badge-indigo">{booking.class_title}</span>
                        <span className="badge badge-neutral">
                          {formatPrice(booking.price_amount, booking.currency)}
                        </span>
                      </div>

                      <div className="teacher-meta">
                        <strong>{studentName}</strong>
                        {studentEmail && <span>({studentEmail})</span>}
                        <span style={{ textTransform: 'capitalize' }}>
                          {formatIsoDate(booking.start_at, 'short')} · {formatIsoTime(booking.start_at)} hs
                        </span>
                      </div>
                      {booking.student_notes && (
                        <p style={{ fontSize: '0.84rem', color: 'var(--ink-subtle)' }}>
                          Nota del alumno: “{booking.student_notes}”
                        </p>
                      )}
                    </div>

                    <div className="booking-actions">
                      {booking.status !== 'Completada' && booking.status !== 'Cancelada' && (
                        <>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => onOpenReschedule(booking)}
                          >
                            <RefreshCw size={14} /> Reprogramar
                          </button>
                          <button
                            type="button"
                            className="btn btn-success btn-sm"
                            onClick={() => onUpdateBookingStatus(booking.id, 'Completada')}
                          >
                            <Check size={14} /> Completada
                          </button>
                        </>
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
                    <Link2 size={15} color="var(--primary-ink)" />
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

      {section === 'schedule' && (
        <div className="stack">
          <form onSubmit={handleCreateRule} className="card">
            <h3 style={{ fontSize: '1rem' }}>Horarios semanales recurrentes</h3>
            <p className="section-sub">
              Define en qué días y franjas horarias das clases cada semana. El sistema calcula los turnos libres automáticamente.
            </p>
            <div className="form-grid" style={{ alignItems: 'end' }}>
              <div className="field">
                <label htmlFor="rule-day">Día de la semana</label>
                <select
                  id="rule-day"
                  className="select"
                  value={ruleDay}
                  onChange={(e) => setRuleDay(e.target.value)}
                >
                  {DAY_NAMES_ES.map((name, idx) => (
                    <option key={name} value={idx}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="rule-start">Desde</label>
                <input
                  id="rule-start"
                  className="input"
                  type="time"
                  value={ruleStart}
                  onChange={(e) => setRuleStart(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="rule-end">Hasta</label>
                <input
                  id="rule-end"
                  className="input"
                  type="time"
                  value={ruleEnd}
                  onChange={(e) => setRuleEnd(e.target.value)}
                  required
                />
              </div>
              <div>
                <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
                  <Plus size={16} /> Agregar franja
                </button>
              </div>
            </div>

            <div className="slots-grid">
              {rules.map((rule) => (
                <div
                  key={rule.id}
                  className="card"
                  style={{
                    padding: 12,
                    gap: 6,
                    opacity: rule.is_active ? 1 : 0.6,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong>{DAY_NAMES_ES[rule.day_of_week]}</strong>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ padding: '3px 8px', fontSize: '0.75rem' }}
                        onClick={() => onToggleRule(rule.id, !rule.is_active)}
                      >
                        {rule.is_active ? 'Pausar' : 'Activar'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger-ghost btn-sm"
                        style={{ padding: 4 }}
                        onClick={() => onDeleteRule(rule.id)}
                        aria-label="Eliminar franja"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                  <span style={{ fontSize: '0.84rem', color: 'var(--ink-muted)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <Clock size={13} /> {rule.start_time.slice(0, 5)} – {rule.end_time.slice(0, 5)} hs
                  </span>
                </div>
              ))}
            </div>
          </form>

          <form onSubmit={handleCreateException} className="card">
            <h3 style={{ fontSize: '1rem' }}>Bloqueos puntuales (feriados, vacaciones, ausencias)</h3>
            <div className="form-grid" style={{ alignItems: 'end' }}>
              <div className="field">
                <label htmlFor="ex-date">Fecha</label>
                <input
                  id="ex-date"
                  className="input"
                  type="date"
                  value={exDate}
                  onChange={(e) => setExDate(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="ex-type">Tipo de bloqueo</label>
                <select
                  id="ex-type"
                  className="select"
                  value={exFullDay ? 'full' : 'partial'}
                  onChange={(e) => setExFullDay(e.target.value === 'full')}
                >
                  <option value="full">Día completo</option>
                  <option value="partial">Franja horaria</option>
                </select>
              </div>
              {!exFullDay && (
                <>
                  <div className="field">
                    <label htmlFor="ex-start">Desde</label>
                    <input
                      id="ex-start"
                      className="input"
                      type="time"
                      value={exStart}
                      onChange={(e) => setExStart(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="ex-end">Hasta</label>
                    <input
                      id="ex-end"
                      className="input"
                      type="time"
                      value={exEnd}
                      onChange={(e) => setExEnd(e.target.value)}
                    />
                  </div>
                </>
              )}
              <div className="field">
                <label htmlFor="ex-reason">Motivo (opcional)</label>
                <input
                  id="ex-reason"
                  className="input"
                  placeholder="Ej. Feriado"
                  value={exReason}
                  onChange={(e) => setExReason(e.target.value)}
                />
              </div>
              <div>
                <button type="submit" className="btn btn-secondary" style={{ width: '100%' }}>
                  <CalendarOff size={15} /> Bloquear fecha
                </button>
              </div>
            </div>

            {exceptions.length > 0 && (
              <div className="slots-grid">
                {exceptions.map((ex) => (
                  <div key={ex.id} className="card" style={{ padding: 12, gap: 6 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong>{ex.exception_date}</strong>
                      <button
                        type="button"
                        className="btn btn-danger-ghost btn-sm"
                        style={{ padding: 4 }}
                        onClick={() => onDeleteException(ex.id)}
                        aria-label="Eliminar bloqueo"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                    <span style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
                      {ex.start_time && ex.end_time
                        ? `${ex.start_time.slice(0, 5)} – ${ex.end_time.slice(0, 5)} hs`
                        : 'Día completo'}
                      {ex.reason ? ` · ${ex.reason}` : ''}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </form>

          <form onSubmit={handleSaveSettings} className="card">
            <h3 style={{ fontSize: '1rem' }}>Reglas de reserva y zona horaria base</h3>
            <div className="form-grid" style={{ alignItems: 'end' }}>
              <div className="field">
                <label htmlFor="set-tz">Zona horaria de la profesora</label>
                <input
                  id="set-tz"
                  className="input"
                  value={settingsDraft.timezone}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, timezone: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="set-book">Anticipación mín. reserva (hs)</label>
                <input
                  id="set-book"
                  className="input"
                  type="number"
                  min={0}
                  max={168}
                  value={settingsDraft.min_booking_notice_hours}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, min_booking_notice_hours: e.target.value })
                  }
                />
              </div>
              <div className="field">
                <label htmlFor="set-cancel">Anticipación mín. cancelar/reprogramar (hs)</label>
                <input
                  id="set-cancel"
                  className="input"
                  type="number"
                  min={0}
                  max={168}
                  value={settingsDraft.min_cancel_notice_hours}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, min_cancel_notice_hours: e.target.value })
                  }
                />
              </div>
              <div className="field">
                <label htmlFor="set-horizon">Días visibles hacia adelante</label>
                <input
                  id="set-horizon"
                  className="input"
                  type="number"
                  min={1}
                  max={90}
                  value={settingsDraft.booking_horizon_days}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, booking_horizon_days: e.target.value })
                  }
                />
              </div>
              <div>
                <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
                  <Save size={15} /> Guardar reglas
                </button>
              </div>
            </div>
          </form>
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
                  value={newClass.duration_min}
                  onChange={(e) => setNewClass({ ...newClass, duration_min: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Precio (USD)</label>
                <input
                  className="input"
                  type="number"
                  min={1}
                  value={newClass.price_usd}
                  onChange={(e) => setNewClass({ ...newClass, price_usd: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Precio (ARS)</label>
                <input
                  className="input"
                  type="number"
                  min={100}
                  value={newClass.price_ars}
                  onChange={(e) => setNewClass({ ...newClass, price_ars: e.target.value })}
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
                value={newClass.default_link}
                onChange={(e) => setNewClass({ ...newClass, default_link: e.target.value })}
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
                  <span>{formatPrice(item.price_usd, 'USD')}</span>
                  <span>{formatPrice(item.price_ars, 'ARS')}</span>
                  <span>{item.duration_min} min</span>
                  <span>{item.platform}</span>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(confirmDeleteClassId)}
        title="¿Desactivar esta clase del catálogo?"
        description={
          classToDelete
            ? `Se ocultará "${classToDelete.title}" del catálogo público. Las reservas existentes conservarán su historial.`
            : ''
        }
        confirmLabel="Sí, ocultar clase"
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
            ? `Se cancelará la clase "${bookingToCancel.class_title}" y se liberará el cupo correspondiente.`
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
