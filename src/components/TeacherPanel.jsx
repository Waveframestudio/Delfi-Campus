import { useState } from 'react';
import {
  BookOpenCheck,
  Calendar,
  CalendarOff,
  Check,
  Clock,
  Edit3,
  ExternalLink,
  FileText,
  Link2,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  UserX,
  Users,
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

const EMPTY_CLASS_FORM = {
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
};

export default function TeacherPanel({
  classes,
  rules,
  exceptions,
  settings,
  bookings,
  students = [],
  onAddClass,
  onUpdateClass,
  onToggleClassActive,
  onAddRule,
  onToggleRule,
  onDeleteRule,
  onAddException,
  onDeleteException,
  onUpdateSettings,
  onOpenReschedule,
  onUpdateBookingLink,
  onUpdateBookingStatus,
  onUpdateBookingFeedback,
  onAddMaterial,
  onDeleteMaterial,
  onUpdateStudentProfile,
}) {
  const [section, setSection] = useState('bookings');

  // Booking filters & expandable feedback
  const [statusFilter, setStatusFilter] = useState('Todas');
  const [bookingSearch, setBookingSearch] = useState('');
  const [expandedBookingId, setExpandedBookingId] = useState(null);
  const [feedbackDrafts, setFeedbackDrafts] = useState({});
  const [materialDrafts, setMaterialDrafts] = useState({});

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

  // Public profile form
  const [profileDraft, setProfileDraft] = useState({
    teacher_name: settings?.teacher_name || 'Delfina',
    teacher_initials: settings?.teacher_initials || 'DC',
    teacher_headline: settings?.teacher_headline || 'Profesora de Inglés certificada (TEFL)',
    teacher_bio:
      settings?.teacher_bio ||
      'Clases dinámicas y 100% enfocadas en que hables con confianza desde la primera sesión.',
    teacher_experience: settings?.teacher_experience || '+6 años de experiencia',
    teacher_platform_note: settings?.teacher_platform_note || 'Clases en vivo por Google Meet o Zoom',
  });

  // Class create/edit form
  const [editingClassId, setEditingClassId] = useState(null);
  const [classForm, setClassForm] = useState(EMPTY_CLASS_FORM);

  // Student CRM drafts
  const [studentDrafts, setStudentDrafts] = useState({});

  const [linkDrafts, setLinkDrafts] = useState({});
  const [confirmToggleClass, setConfirmToggleClass] = useState(null);
  const [confirmCancelBookingId, setConfirmCancelBookingId] = useState(null);

  const activeBookings = bookings.filter((b) => b.status !== 'Cancelada');
  const activeRules = rules.filter((r) => r.is_active);
  const estimatedUsd = activeBookings
    .filter((b) => b.currency === 'USD')
    .reduce((sum, b) => sum + Number(b.price_amount || 0), 0);

  const filteredBookings = bookings.filter((b) => {
    const matchStatus = statusFilter === 'Todas' || b.status === statusFilter;
    const q = bookingSearch.trim().toLowerCase();
    const sName = (b.profiles?.full_name || '').toLowerCase();
    const sEmail = (b.profiles?.email || '').toLowerCase();
    const matchSearch =
      !q ||
      sName.includes(q) ||
      sEmail.includes(q) ||
      b.class_title.toLowerCase().includes(q);
    return matchStatus && matchSearch;
  });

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

  const handleSavePublicProfile = async (e) => {
    e.preventDefault();
    await onUpdateSettings({
      teacher_name: profileDraft.teacher_name.trim(),
      teacher_initials: profileDraft.teacher_initials.trim().slice(0, 3).toUpperCase(),
      teacher_headline: profileDraft.teacher_headline.trim(),
      teacher_bio: profileDraft.teacher_bio.trim(),
      teacher_experience: profileDraft.teacher_experience.trim(),
      teacher_platform_note: profileDraft.teacher_platform_note.trim(),
    });
  };

  const handleSubmitClass = async (e) => {
    e.preventDefault();
    if (!classForm.title.trim()) return;
    const payload = {
      title: classForm.title.trim(),
      level: classForm.level.trim() || 'B1 - B2',
      category: classForm.category,
      duration_min: Number(classForm.duration_min) || 50,
      price_usd: Number(classForm.price_usd) || 15,
      price_ars: Number(classForm.price_ars) || 18000,
      modality: classForm.modality,
      capacity: classForm.modality === 'Grupal Online' ? 4 : 1,
      platform: classForm.platform,
      default_link: getSafeExternalUrl(classForm.default_link),
      description:
        classForm.description.trim() ||
        'Clase personalizada en vivo con práctica guiada y material de apoyo.',
    };

    if (editingClassId) {
      await onUpdateClass(editingClassId, payload);
      setEditingClassId(null);
    } else {
      await onAddClass(payload);
    }
    setClassForm(EMPTY_CLASS_FORM);
  };

  const startEditClass = (item) => {
    setEditingClassId(item.id);
    setClassForm({
      title: item.title,
      level: item.level,
      category: item.category,
      duration_min: item.duration_min,
      price_usd: item.price_usd,
      price_ars: item.price_ars,
      modality: item.modality,
      capacity: item.capacity,
      platform: item.platform,
      default_link: item.default_link || '',
      description: item.description || '',
    });
  };

  return (
    <section>
      <div className="section-head">
        <div>
          <h2>Panel de Profesora</h2>
          <p className="section-sub">
            Administra reservas, agenda semanal, clases, alumnos y tu perfil público.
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
          <span className="stat-label">Alumnos registrados</span>
          <span className="stat-value">{students.length}</span>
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
          Catálogo ({classes.length})
        </button>
        <button
          type="button"
          className={`filter-chip ${section === 'students' ? 'active' : ''}`}
          onClick={() => setSection('students')}
        >
          Alumnos ({students.length})
        </button>
        <button
          type="button"
          className={`filter-chip ${section === 'profile' ? 'active' : ''}`}
          onClick={() => setSection('profile')}
        >
          Perfil público
        </button>
      </div>

      {section === 'bookings' && (
        <div className="stack">
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'space-between' }}>
            <div className="filter-row">
              {['Todas', 'Confirmada', 'Completada', 'No asistió', 'Cancelada'].map((st) => (
                <button
                  key={st}
                  type="button"
                  className={`filter-chip ${statusFilter === st ? 'active' : ''}`}
                  onClick={() => setStatusFilter(st)}
                >
                  {st}
                </button>
              ))}
            </div>
            <input
              className="input"
              style={{ maxWidth: 260 }}
              type="search"
              placeholder="Buscar alumno o clase..."
              value={bookingSearch}
              onChange={(e) => setBookingSearch(e.target.value)}
            />
          </div>

          {filteredBookings.length === 0 ? (
            <div className="empty-state">
              <Calendar size={26} />
              <strong>No hay reservas para mostrar</strong>
              <span>Prueba cambiando los filtros o espera nuevas reservas de alumnos.</span>
            </div>
          ) : (
            filteredBookings.map((booking) => {
              const draft = linkDrafts[booking.id] ?? booking.meeting_link ?? '';
              const safeMeetingUrl = getSafeExternalUrl(booking.meeting_link);
              const studentName = booking.profiles?.full_name || 'Alumno';
              const studentEmail = booking.profiles?.email || '';
              const isExpanded = expandedBookingId === booking.id;
              const fbDraft = feedbackDrafts[booking.id] ?? {
                teacher_feedback: booking.teacher_feedback || '',
                homework: booking.homework || '',
              };
              const matDraft = materialDrafts[booking.id] ?? {
                title: '',
                url: '',
                material_type: 'link',
              };
              const materials = booking.class_materials || [];

              return (
                <article key={booking.id} className="card">
                  <div className="booking-card" style={{ padding: 0, border: 'none' }}>
                    <div className="booking-info">
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                        <span
                          className={`badge ${
                            booking.status === 'Cancelada' || booking.status === 'No asistió'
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
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setExpandedBookingId(isExpanded ? null : booking.id)}
                      >
                        <BookOpenCheck size={14} />
                        {isExpanded ? 'Ocultar seguimiento' : 'Feedback y material'}
                      </button>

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
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => onUpdateBookingStatus(booking.id, 'No asistió')}
                          >
                            <UserX size={14} /> No asistió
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

                  {isExpanded && (
                    <div
                      style={{
                        background: 'var(--surface-muted)',
                        padding: 14,
                        borderRadius: 'var(--radius-sm)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 12,
                      }}
                    >
                      <div className="form-grid">
                        <div className="field">
                          <label>Feedback post-clase</label>
                          <textarea
                            className="textarea"
                            rows={2}
                            placeholder="Puntos fuertes, vocabulario nuevo, pronunciación..."
                            value={fbDraft.teacher_feedback}
                            onChange={(e) =>
                              setFeedbackDrafts((prev) => ({
                                ...prev,
                                [booking.id]: { ...fbDraft, teacher_feedback: e.target.value },
                              }))
                            }
                          />
                        </div>
                        <div className="field">
                          <label>Tarea (Homework)</label>
                          <textarea
                            className="textarea"
                            rows={2}
                            placeholder="Ej. Leer artículo y preparar 5 preguntas..."
                            value={fbDraft.homework}
                            onChange={(e) =>
                              setFeedbackDrafts((prev) => ({
                                ...prev,
                                [booking.id]: { ...fbDraft, homework: e.target.value },
                              }))
                            }
                          />
                        </div>
                      </div>
                      <div>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => onUpdateBookingFeedback(booking.id, fbDraft)}
                        >
                          <Save size={14} /> Guardar feedback y tarea
                        </button>
                      </div>

                      <div style={{ borderTop: '1px solid var(--border)', paddingTop: 10 }}>
                        <strong style={{ fontSize: '0.84rem' }}>Materiales adjuntos ({materials.length})</strong>
                        {materials.length > 0 && (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, margin: '8px 0' }}>
                            {materials.map((mat) => (
                              <div key={mat.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                <a
                                  href={getSafeExternalUrl(mat.url)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="btn btn-secondary btn-sm"
                                >
                                  <FileText size={13} /> {mat.title}
                                </a>
                                <button
                                  type="button"
                                  className="btn btn-danger-ghost btn-sm"
                                  style={{ padding: 4 }}
                                  onClick={() => onDeleteMaterial(mat.id)}
                                  aria-label="Quitar material"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                        <div className="form-grid" style={{ alignItems: 'end', marginTop: 8 }}>
                          <div className="field">
                            <label>Título del material</label>
                            <input
                              className="input"
                              placeholder="Ej. Guía Phrasal Verbs"
                              value={matDraft.title}
                              onChange={(e) =>
                                setMaterialDrafts((prev) => ({
                                  ...prev,
                                  [booking.id]: { ...matDraft, title: e.target.value },
                                }))
                              }
                            />
                          </div>
                          <div className="field">
                            <label>URL (Drive, PDF, Notion, Video)</label>
                            <input
                              className="input"
                              type="url"
                              placeholder="https://..."
                              value={matDraft.url}
                              onChange={(e) =>
                                setMaterialDrafts((prev) => ({
                                  ...prev,
                                  [booking.id]: { ...matDraft, url: e.target.value },
                                }))
                              }
                            />
                          </div>
                          <div>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={async () => {
                                if (!matDraft.title.trim() || !matDraft.url.trim()) return;
                                await onAddMaterial(booking.id, matDraft);
                                setMaterialDrafts((prev) => ({
                                  ...prev,
                                  [booking.id]: { title: '', url: '', material_type: 'link' },
                                }));
                              }}
                            >
                              <Plus size={14} /> Adjuntar material
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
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
              Define en qué días y franjas horarias das clases cada semana.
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
          <form onSubmit={handleSubmitClass} className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ fontSize: '1rem' }}>
                {editingClassId ? 'Editando clase del catálogo' : 'Nueva clase para el catálogo'}
              </h3>
              {editingClassId && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setEditingClassId(null);
                    setClassForm(EMPTY_CLASS_FORM);
                  }}
                >
                  Cancelar edición
                </button>
              )}
            </div>

            <div className="form-grid">
              <div className="field">
                <label>Título de la clase</label>
                <input
                  className="input"
                  placeholder="Ej. Preparación IELTS"
                  value={classForm.title}
                  onChange={(e) => setClassForm({ ...classForm, title: e.target.value })}
                  required
                />
              </div>
              <div className="field">
                <label>Nivel</label>
                <input
                  className="input"
                  placeholder="Ej. B2 - C1"
                  value={classForm.level}
                  onChange={(e) => setClassForm({ ...classForm, level: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Categoría</label>
                <select
                  className="select"
                  value={classForm.category}
                  onChange={(e) => setClassForm({ ...classForm, category: e.target.value })}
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
                  value={classForm.modality}
                  onChange={(e) => setClassForm({ ...classForm, modality: e.target.value })}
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
                  value={classForm.duration_min}
                  onChange={(e) => setClassForm({ ...classForm, duration_min: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Precio (USD)</label>
                <input
                  className="input"
                  type="number"
                  min={1}
                  value={classForm.price_usd}
                  onChange={(e) => setClassForm({ ...classForm, price_usd: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Precio (ARS)</label>
                <input
                  className="input"
                  type="number"
                  min={100}
                  value={classForm.price_ars}
                  onChange={(e) => setClassForm({ ...classForm, price_ars: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Plataforma</label>
                <select
                  className="select"
                  value={classForm.platform}
                  onChange={(e) => setClassForm({ ...classForm, platform: e.target.value })}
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
                value={classForm.default_link}
                onChange={(e) => setClassForm({ ...classForm, default_link: e.target.value })}
              />
            </div>

            <div className="field">
              <label>Descripción</label>
              <textarea
                className="textarea"
                rows={2}
                placeholder="Describe qué van a practicar en esta clase..."
                value={classForm.description}
                onChange={(e) => setClassForm({ ...classForm, description: e.target.value })}
              />
            </div>

            <div>
              <button type="submit" className="btn btn-primary">
                {editingClassId ? <Save size={16} /> : <Plus size={16} />}
                {editingClassId ? 'Guardar cambios' : 'Publicar clase'}
              </button>
            </div>
          </form>

          <div className="grid-3">
            {classes.map((item) => (
              <article
                key={item.id}
                className="card"
                style={{ opacity: item.is_active ? 1 : 0.65 }}
              >
                <div className="class-top">
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <span className="badge badge-indigo">{item.level}</span>
                    {!item.is_active && <span className="badge badge-neutral">Pausada</span>}
                  </div>
                  <div style={{ display: 'flex', gap: 4 }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => startEditClass(item)}
                    >
                      <Edit3 size={13} /> Editar
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger-ghost btn-sm"
                      onClick={() => setConfirmToggleClass(item)}
                    >
                      {item.is_active ? 'Pausar' : 'Activar'}
                    </button>
                  </div>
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

      {section === 'students' && (
        <div className="stack">
          {students.length === 0 ? (
            <div className="empty-state">
              <Users size={26} />
              <strong>Aún no hay alumnos registrados</strong>
              <span>Cuando los alumnos creen su cuenta, aparecerán aquí para su seguimiento.</span>
            </div>
          ) : (
            students.map((st) => {
              const stBookings = bookings.filter((b) => b.student_id === st.id);
              const completedCount = stBookings.filter((b) => b.status === 'Completada').length;
              const draft = studentDrafts[st.id] ?? {
                level: st.level || 'A1',
                teacher_notes: st.teacher_notes || '',
              };
              return (
                <article key={st.id} className="card">
                  <div className="booking-card" style={{ padding: 0, border: 'none' }}>
                    <div className="booking-info">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <strong>{st.full_name || 'Sin nombre'}</strong>
                        <span className="badge badge-indigo">{st.level || 'Sin nivel'}</span>
                        <span className="badge badge-neutral">
                          {stBookings.length} reserva{stBookings.length === 1 ? '' : 's'} ({completedCount} completadas)
                        </span>
                      </div>
                      <span style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>{st.email}</span>
                    </div>
                  </div>
                  <div className="form-grid" style={{ alignItems: 'end' }}>
                    <div className="field">
                      <label>Nivel CEFR asignado</label>
                      <select
                        className="select"
                        value={draft.level}
                        onChange={(e) =>
                          setStudentDrafts((prev) => ({
                            ...prev,
                            [st.id]: { ...draft, level: e.target.value },
                          }))
                        }
                      >
                        <option value="A1">A1</option>
                        <option value="A2">A2</option>
                        <option value="B1">B1</option>
                        <option value="B2">B2</option>
                        <option value="C1">C1</option>
                        <option value="C2">C2</option>
                      </select>
                    </div>
                    <div className="field" style={{ gridColumn: 'span 2' }}>
                      <label>Notas privadas de seguimiento</label>
                      <input
                        className="input"
                        placeholder="Objetivos, puntos a reforzar, intereses..."
                        value={draft.teacher_notes}
                        onChange={(e) =>
                          setStudentDrafts((prev) => ({
                            ...prev,
                            [st.id]: { ...draft, teacher_notes: e.target.value },
                          }))
                        }
                      />
                    </div>
                    <div>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => onUpdateStudentProfile(st.id, draft)}
                      >
                        <Save size={14} /> Guardar ficha
                      </button>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}

      {section === 'profile' && (
        <form onSubmit={handleSavePublicProfile} className="card">
          <h3 style={{ fontSize: '1rem' }}>Perfil público en la portada del campus</h3>
          <p className="section-sub">
            Estos datos se muestran en la tarjeta de bienvenida de la página principal.
          </p>
          <div className="form-grid">
            <div className="field">
              <label>Nombre visible</label>
              <input
                className="input"
                value={profileDraft.teacher_name}
                onChange={(e) => setProfileDraft({ ...profileDraft, teacher_name: e.target.value })}
                required
              />
            </div>
            <div className="field">
              <label>Iniciales (avatar)</label>
              <input
                className="input"
                maxLength={3}
                value={profileDraft.teacher_initials}
                onChange={(e) => setProfileDraft({ ...profileDraft, teacher_initials: e.target.value })}
                required
              />
            </div>
            <div className="field">
              <label>Título / Certificación</label>
              <input
                className="input"
                value={profileDraft.teacher_headline}
                onChange={(e) => setProfileDraft({ ...profileDraft, teacher_headline: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Experiencia</label>
              <input
                className="input"
                value={profileDraft.teacher_experience}
                onChange={(e) => setProfileDraft({ ...profileDraft, teacher_experience: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Nota de plataformas</label>
              <input
                className="input"
                value={profileDraft.teacher_platform_note}
                onChange={(e) =>
                  setProfileDraft({ ...profileDraft, teacher_platform_note: e.target.value })
                }
              />
            </div>
          </div>
          <div className="field">
            <label>Biografía</label>
            <textarea
              className="textarea"
              rows={3}
              value={profileDraft.teacher_bio}
              onChange={(e) => setProfileDraft({ ...profileDraft, teacher_bio: e.target.value })}
            />
          </div>
          <div>
            <button type="submit" className="btn btn-primary">
              <Save size={15} /> Guardar perfil público
            </button>
          </div>
        </form>
      )}

      <ConfirmModal
        open={Boolean(confirmToggleClass)}
        title={
          confirmToggleClass?.is_active
            ? '¿Pausar esta clase del catálogo?'
            : '¿Reactivar esta clase en el catálogo?'
        }
        description={
          confirmToggleClass
            ? confirmToggleClass.is_active
              ? `Se ocultará "${confirmToggleClass.title}" del catálogo público. Las reservas existentes conservarán su historial.`
              : `"${confirmToggleClass.title}" volverá a mostrarse en el catálogo público.`
            : ''
        }
        confirmLabel={confirmToggleClass?.is_active ? 'Sí, pausar' : 'Sí, activar'}
        danger={Boolean(confirmToggleClass?.is_active)}
        onCancel={() => setConfirmToggleClass(null)}
        onConfirm={() => {
          if (confirmToggleClass) {
            onToggleClassActive(confirmToggleClass.id, !confirmToggleClass.is_active);
            setConfirmToggleClass(null);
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
