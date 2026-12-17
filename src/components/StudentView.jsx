import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  BadgeCheck,
  BookOpenCheck,
  Calendar,
  CalendarPlus,
  ChevronDown,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileText,
  GraduationCap,
  HelpCircle,
  MessageSquare,
  RefreshCw,
  Search,
  Star,
  Ticket,
  Upload,
  Users,
  Video,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/useAuth';
import { TEACHER_PROFILE } from '../data/initialData';
import { downloadIcsFile, getGoogleCalendarUrl } from '../utils/calendar';
import { formatPrice } from '../utils/currency';
import { formatIsoDate, formatIsoTime, isIsoInFuture } from '../utils/dateTime';
import { canStudentModifyBooking, generateAvailableSlots } from '../utils/scheduleEngine';
import { uploadPaymentProof } from '../utils/storage';
import { getSafeExternalUrl } from '../utils/url';
import CefrGuideModal from './CefrGuideModal';
import ConfirmModal from './ConfirmModal';

export default function StudentView({
  mode = 'catalog',
  classes,
  packs = [],
  studentPacks = [],
  rules,
  exceptions,
  busyIntervals,
  settings,
  bookings,
  currency,
  onChangeCurrency,
  loadingData,
  onOpenBooking,
  onOpenPack,
  onOpenReschedule,
  onCancelBooking,
  onAttachBookingProof,
  onCopyLink,
}) {
  const { user } = useAuth();
  const [selectedCategory, setSelectedCategory] = useState('Todas');
  const [selectedModality, setSelectedModality] = useState('Todas');
  const [searchTerm, setSearchTerm] = useState('');
  const [bookingTab, setBookingTab] = useState('upcoming');
  const [confirmCancelId, setConfirmCancelId] = useState(null);
  const [cefrOpen, setCefrOpen] = useState(false);

  const teacherProfile = {
    name: settings?.teacher_name || TEACHER_PROFILE.name,
    initials: settings?.teacher_initials || TEACHER_PROFILE.initials,
    headline: settings?.teacher_headline || TEACHER_PROFILE.headline,
    bio: settings?.teacher_bio || TEACHER_PROFILE.bio,
    experience: settings?.teacher_experience || TEACHER_PROFILE.experience,
    platformNote: settings?.teacher_platform_note || TEACHER_PROFILE.platformNote,
  };

  const categories = ['Todas', ...Array.from(new Set(classes.map((c) => c.category)))];

  const filteredClasses = classes.filter((c) => {
    const matchCategory = selectedCategory === 'Todas' || c.category === selectedCategory;
    const matchModality = selectedModality === 'Todas' || c.modality === selectedModality;
    const q = searchTerm.trim().toLowerCase();
    const matchSearch =
      !q ||
      c.title.toLowerCase().includes(q) ||
      c.level.toLowerCase().includes(q) ||
      c.description.toLowerCase().includes(q);
    return matchCategory && matchModality && matchSearch;
  });

  const nextAvailableSlots = useMemo(() => {
    if (classes.length === 0) return [];
    return generateAvailableSlots({
      classItem: classes[0],
      rules,
      exceptions,
      busyIntervals,
      settings: { ...settings, booking_horizon_days: 7 },
    });
  }, [classes, rules, exceptions, busyIntervals, settings]);

  const upcomingBookings = bookings.filter(
    (b) => b.status !== 'Cancelada' && b.status !== 'Completada' && isIsoInFuture(b.start_at)
  );
  const historyBookings = bookings.filter(
    (b) => b.status === 'Completada' || (b.status !== 'Cancelada' && !isIsoInFuture(b.start_at))
  );
  const cancelledBookings = bookings.filter((b) => b.status === 'Cancelada');

  const visibleBookings =
    bookingTab === 'upcoming'
      ? upcomingBookings
      : bookingTab === 'history'
        ? historyBookings
        : cancelledBookings;

  const bookingToCancel = bookings.find((b) => b.id === confirmCancelId);
  const minCancelHours = Number(settings?.min_cancel_notice_hours ?? 24);

  if (mode === 'my-classes') {
    return (
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
      >
        <div className="section-head">
          <div>
            <h2>Mis Clases</h2>
            <p className="section-sub">
              Accede a tus videollamadas, revisa tus créditos de packs, materiales y comprobantes.
            </p>
          </div>
          <Link to="/" className="btn btn-primary">
            <Calendar size={16} />
            Reservar nueva clase
          </Link>
        </div>

        {studentPacks.length > 0 && (
          <div className="card" style={{ marginBottom: 20, background: 'var(--surface-muted)' }}>
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Ticket size={16} color="var(--primary-ink)" />
              Mis Packs de Clases
            </strong>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              {studentPacks.map((sp) => (
                <div
                  key={sp.id}
                  className="card"
                  style={{ padding: '10px 14px', gap: 4, minWidth: 210 }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
                    <strong style={{ fontSize: '0.9rem' }}>{sp.pack_name}</strong>
                    <span
                      className={`badge ${
                        sp.payment_status === 'Pagada'
                          ? 'badge-green'
                          : sp.payment_status === 'Rechazada'
                            ? 'badge-red'
                            : 'badge-amber'
                      }`}
                    >
                      {sp.payment_status}
                    </span>
                  </div>
                  <span style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
                    {sp.credits_remaining} de {sp.credits_total} créditos disponibles ·{' '}
                    {formatPrice(sp.price_amount, sp.currency)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="filter-row" style={{ marginBottom: 18 }}>
          <button
            type="button"
            className={`filter-chip ${bookingTab === 'upcoming' ? 'active' : ''}`}
            onClick={() => setBookingTab('upcoming')}
          >
            Próximas ({upcomingBookings.length})
          </button>
          <button
            type="button"
            className={`filter-chip ${bookingTab === 'history' ? 'active' : ''}`}
            onClick={() => setBookingTab('history')}
          >
            Historial ({historyBookings.length})
          </button>
          <button
            type="button"
            className={`filter-chip ${bookingTab === 'cancelled' ? 'active' : ''}`}
            onClick={() => setBookingTab('cancelled')}
          >
            Canceladas ({cancelledBookings.length})
          </button>
        </div>

        {loadingData ? (
          <div className="empty-state">
            <strong>Cargando tus clases...</strong>
          </div>
        ) : visibleBookings.length === 0 ? (
          <div className="empty-state">
            <Calendar size={28} />
            <strong>
              {bookingTab === 'upcoming'
                ? 'No tienes próximas clases agendadas'
                : bookingTab === 'history'
                  ? 'Aún no tienes clases en tu historial'
                  : 'No tienes clases canceladas'}
            </strong>
            <span>Explora el catálogo y elige el horario que mejor te quede.</span>
            <Link to="/" className="btn btn-primary">
              Ver clases disponibles
            </Link>
          </div>
        ) : (
          <div className="stack">
            {visibleBookings.map((booking) => {
              const isCancelled = booking.status === 'Cancelada';
              const isCompleted = booking.status === 'Completada';
              const isFuture = isIsoInFuture(booking.start_at);
              const canModify =
                !isCancelled &&
                !isCompleted &&
                isFuture &&
                canStudentModifyBooking(booking.start_at, minCancelHours);
              const safeMeetingUrl = getSafeExternalUrl(booking.meeting_link);
              const materials = booking.class_materials || [];

              return (
                <article key={booking.id} className="card">
                  <div className="booking-card" style={{ padding: 0, border: 'none' }}>
                    <div className="booking-info">
                      <div className="meta-line">
                        <span
                          className={`badge ${
                            isCancelled
                              ? 'badge-red'
                              : booking.status === 'Confirmada' || isCompleted
                                ? 'badge-green'
                                : 'badge-amber'
                          }`}
                        >
                          {booking.status}
                        </span>
                        <span>{booking.level}</span>
                        <span>·</span>
                        <span>{booking.platform}</span>
                        <span>·</span>
                        <span>
                          Pago {booking.payment_status.toLowerCase()} ({booking.payment_method}) ·{' '}
                          {booking.payment_method === 'Pack'
                            ? '1 crédito'
                            : formatPrice(booking.price_amount, booking.currency)}
                        </span>
                      </div>

                      <h3 style={{ fontSize: '1.08rem', marginTop: 2 }}>{booking.class_title}</h3>

                      <div className="teacher-meta">
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, textTransform: 'capitalize' }}>
                          <Calendar size={14} /> {formatIsoDate(booking.start_at, 'long')}
                        </span>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                          <Clock size={14} /> {formatIsoTime(booking.start_at)} hs ({booking.duration_min} min)
                        </span>
                      </div>

                      {booking.student_notes && (
                        <p style={{ fontSize: '0.84rem', color: 'var(--ink-subtle)' }}>
                          Tu objetivo: “{booking.student_notes}”
                        </p>
                      )}

                      {!isCancelled && !isCompleted && isFuture && !canModify && (
                        <p style={{ fontSize: '0.78rem', color: 'var(--ink-subtle)' }}>
                          Dentro de las {minCancelHours} hs previas: cambios solo coordinando con la profesora.
                        </p>
                      )}
                    </div>

                    <div className="booking-actions">
                      {!isCancelled &&
                        booking.payment_status === 'Pendiente' &&
                        booking.payment_method !== 'Pack' &&
                        user && (
                          <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
                            <Upload size={14} />
                            Subir comprobante
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp,application/pdf"
                              style={{ display: 'none' }}
                              onChange={async (e) => {
                                const file = e.target.files?.[0];
                                if (!file) return;
                                const path = await uploadPaymentProof(user.id, file);
                                await onAttachBookingProof(booking.id, path);
                              }}
                            />
                          </label>
                        )}

                      {!isCancelled && isFuture && booking.platform === 'Aula SpeakFlow' && (
                        <Link to={`/aula/${booking.id}`} className="btn btn-success btn-sm">
                          <Video size={15} />
                          Entrar al Aula SpeakFlow
                        </Link>
                      )}

                      {!isCancelled && isFuture && booking.platform !== 'Aula SpeakFlow' && safeMeetingUrl && (
                        <>
                          <a
                            href={safeMeetingUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-success btn-sm"
                          >
                            <Video size={15} />
                            Unirse por {booking.platform}
                            <ExternalLink size={13} />
                          </a>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => onCopyLink(safeMeetingUrl)}
                          >
                            <Copy size={14} />
                            Copiar
                          </button>
                        </>
                      )}
                      {!isCancelled && isFuture && (
                        <>
                          <a
                            href={getGoogleCalendarUrl(booking)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-secondary btn-sm"
                          >
                            <CalendarPlus size={14} />
                            Google Calendar
                          </a>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => downloadIcsFile(booking)}
                          >
                            <Download size={14} />
                            .ics
                          </button>
                        </>
                      )}
                      {canModify && (
                        <>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => onOpenReschedule(booking)}
                          >
                            <RefreshCw size={14} />
                            Reprogramar
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger-ghost btn-sm"
                            onClick={() => setConfirmCancelId(booking.id)}
                          >
                            <XCircle size={15} />
                            Cancelar
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {(booking.teacher_feedback || booking.homework || materials.length > 0) && (
                    <div
                      style={{
                        borderTop: '1px solid var(--border)',
                        paddingTop: 12,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 8,
                      }}
                    >
                      {booking.teacher_feedback && (
                        <div style={{ fontSize: '0.86rem', color: 'var(--ink)' }}>
                          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                            <MessageSquare size={14} color="var(--primary-ink)" /> Feedback de la profesora:
                          </strong>{' '}
                          {booking.teacher_feedback}
                        </div>
                      )}
                      {booking.homework && (
                        <div style={{ fontSize: '0.86rem', color: 'var(--ink)' }}>
                          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                            <BookOpenCheck size={14} color="var(--primary-ink)" /> Tarea (Homework):
                          </strong>{' '}
                          {booking.homework}
                        </div>
                      )}
                      {materials.length > 0 && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                          <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--ink-muted)' }}>
                            Materiales:
                          </span>
                          {materials.map((mat) => {
                            const safeMatUrl = getSafeExternalUrl(mat.url);
                            if (!safeMatUrl) return null;
                            return (
                              <a
                                key={mat.id}
                                href={safeMatUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="btn btn-secondary btn-sm"
                              >
                                <FileText size={13} />
                                {mat.title}
                                <ExternalLink size={11} />
                              </a>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}

        <ConfirmModal
          open={Boolean(confirmCancelId)}
          title="¿Cancelar esta reserva?"
          description={
            bookingToCancel
              ? `Se cancelará tu clase "${bookingToCancel.class_title}" del ${formatIsoDate(bookingToCancel.start_at, 'short')} a las ${formatIsoTime(bookingToCancel.start_at)} hs y se liberará el horario.`
              : ''
          }
          confirmLabel="Sí, cancelar clase"
          onCancel={() => setConfirmCancelId(null)}
          onConfirm={() => {
            if (confirmCancelId) {
              onCancelBooking(confirmCancelId);
              setConfirmCancelId(null);
            }
          }}
        />
      </motion.section>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
    >
      <section className="hero">
        <div>
          <h1>Habla inglés con soltura, en clases diseñadas para ti.</h1>
          <p>
            Sesiones 1:1 y grupos reducidos en vivo por Google Meet o Zoom. Elige tu horario en tu
            propia zona horaria y comienza hoy.
          </p>

          <div className="hero-trust">
            <span>
              <BadgeCheck size={15} color="var(--primary-ink)" /> Profesora certificada TEFL
            </span>
            <span>
              <Clock size={15} color="var(--primary-ink)" /> {nextAvailableSlots.length} turnos libres esta semana
            </span>
            <span>
              <Video size={15} color="var(--primary-ink)" /> Google Meet / Zoom
            </span>
          </div>

          <div className="hero-actions">
            <a href="#catalogo" className="btn btn-primary">
              Ver programas
            </a>
            <button type="button" className="btn btn-secondary" onClick={() => setCefrOpen(true)}>
              <HelpCircle size={15} />
              ¿Cuál es mi nivel?
            </button>
          </div>

          {classes.length > 0 && nextAvailableSlots.length > 0 && (
            <div className="quick-slots-box">
              <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--ink-muted)' }}>
                Próximos horarios disponibles ({classes[0].title}):
              </span>
              <div className="quick-slots-row">
                {nextAvailableSlots.slice(0, 3).map((slot) => (
                  <button
                    key={slot.start_at}
                    type="button"
                    className="quick-slot-chip"
                    onClick={() => onOpenBooking(classes[0], slot.start_at)}
                  >
                    <Calendar size={13} color="var(--primary-ink)" />
                    <span style={{ textTransform: 'capitalize' }}>
                      {formatIsoDate(slot.start_at, 'short')}
                    </span>
                    <span>· {formatIsoTime(slot.start_at)} hs</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <aside className="teacher-card">
          <div className="teacher-header">
            <div className="avatar">{teacherProfile.initials}</div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <strong style={{ fontSize: '1.08rem' }}>{teacherProfile.name}</strong>
                <BadgeCheck size={16} color="var(--primary-ink)" aria-label="Perfil verificado" />
              </div>
              <div style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
                {teacherProfile.headline}
              </div>
            </div>
          </div>
          <p style={{ fontSize: '0.89rem', color: 'var(--ink-muted)', lineHeight: 1.55 }}>
            {teacherProfile.bio}
          </p>
          <div className="meta-line" style={{ paddingTop: 10, borderTop: '1px solid var(--border)' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <GraduationCap size={14} /> {teacherProfile.experience}
            </span>
            <span>·</span>
            <span>{teacherProfile.platformNote}</span>
          </div>
          {classes.length > 0 && (
            <button
              type="button"
              className="btn btn-primary"
              style={{ width: '100%' }}
              onClick={() => onOpenBooking(classes[0])}
            >
              Reservar primera clase
            </button>
          )}
        </aside>
      </section>

      <section id="catalogo">
        <div className="section-head">
          <div>
            <h2>Programas y Clases</h2>
            <p className="section-sub">Elige el enfoque ideal para tu objetivo y nivel.</p>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <div className="nav-pills" aria-label="Seleccionar moneda">
              <button
                type="button"
                className={`nav-pill ${currency === 'USD' ? 'active' : ''}`}
                onClick={() => onChangeCurrency('USD')}
              >
                USD
              </button>
              <button
                type="button"
                className={`nav-pill ${currency === 'ARS' ? 'active' : ''}`}
                onClick={() => onChangeCurrency('ARS')}
              >
                ARS
              </button>
            </div>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            gap: 10,
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 18,
          }}
        >
          <div className="filter-row">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`filter-chip ${selectedCategory === cat ? 'active' : ''}`}
                onClick={() => setSelectedCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <select
              className="select"
              style={{ width: 'auto' }}
              value={selectedModality}
              onChange={(e) => setSelectedModality(e.target.value)}
              aria-label="Filtrar por modalidad"
            >
              <option value="Todas">Todas las modalidades</option>
              <option value="1:1 Online">1:1 Online</option>
              <option value="Grupal Online">Grupal Online</option>
            </select>

            <div style={{ position: 'relative' }}>
              <Search
                size={14}
                style={{
                  position: 'absolute',
                  left: 10,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--ink-subtle)',
                }}
              />
              <input
                className="input"
                style={{ paddingLeft: 30, minWidth: 200 }}
                type="search"
                placeholder="Buscar clase o nivel..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>
        </div>

        {loadingData ? (
          <div className="empty-state">
            <strong>Cargando catálogo de clases...</strong>
          </div>
        ) : filteredClasses.length === 0 ? (
          <div className="empty-state">
            <strong>No hay clases que coincidan con tu búsqueda</strong>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setSelectedCategory('Todas');
                setSelectedModality('Todas');
                setSearchTerm('');
              }}
            >
              Limpiar filtros
            </button>
          </div>
        ) : (
          <div className="grid-3">
            {filteredClasses.map((item) => {
              const displayPrice = currency === 'ARS' ? item.price_ars : item.price_usd;
              return (
                <article key={item.id} className="card card-hover">
                  <div className="meta-line" style={{ justifyContent: 'space-between' }}>
                    <span className="badge badge-indigo">{item.level}</span>
                    <span>{item.platform}</span>
                  </div>

                  <div>
                    <h3 className="class-title">{item.title}</h3>
                  </div>

                  <p className="class-desc">{item.description}</p>

                  <div className="class-meta">
                    <span>
                      <Clock size={14} /> {item.duration_min} min
                    </span>
                    <span>
                      <Users size={14} /> {item.modality}
                    </span>
                  </div>

                  <div className="class-footer">
                    <div className="price">
                      {formatPrice(displayPrice, currency)} <small>/ clase</small>
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => onOpenBooking(item)}
                    >
                      Reservar
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {packs.length > 0 && (
        <section style={{ marginTop: 42 }}>
          <div className="section-head">
            <div>
              <h2>Packs de Clases con Descuento</h2>
              <p className="section-sub">
                Compra créditos por adelantado con MercadoPago, PayPal o transferencia y úsalos cuando quieras.
              </p>
            </div>
          </div>

          <div className="grid-3">
            {packs.map((pack) => {
              const displayPrice = currency === 'ARS' ? pack.price_ars : pack.price_usd;
              return (
                <article key={pack.id} className="card card-hover" style={{ background: 'var(--surface-muted)' }}>
                  <div className="meta-line" style={{ justifyContent: 'space-between' }}>
                    <span>{pack.credits_count} créditos de clase</span>
                    {pack.discount_label && (
                      <span className="badge badge-amber">{pack.discount_label}</span>
                    )}
                  </div>
                  <h3 className="class-title">{pack.name}</h3>
                  <p className="class-desc">{pack.description}</p>
                  <div className="class-footer">
                    <div className="price">{formatPrice(displayPrice, currency)}</div>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => onOpenPack(pack)}
                    >
                      <Ticket size={14} /> Adquirir pack
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      <section className="trust-section">
        <div className="section-head">
          <div>
            <h2>¿Cómo funciona SpeakFlow?</h2>
            <p className="section-sub">Empieza a practicar inglés en 3 simples pasos.</p>
          </div>
        </div>
        <div className="grid-3">
          <div className="card">
            <div className="step-num">1</div>
            <h3 style={{ fontSize: '1.02rem' }}>Elige programa y horario</h3>
            <p className="class-desc">
              Selecciona la clase que mejor se adapte a tu objetivo y elige un turno en tu zona horaria.
            </p>
          </div>
          <div className="card">
            <div className="step-num">2</div>
            <h3 style={{ fontSize: '1.02rem' }}>Paga fácil en USD o ARS</h3>
            <p className="class-desc">
              Abona por MercadoPago, PayPal o transferencia bancaria, o usa créditos de un pack con descuento.
            </p>
          </div>
          <div className="card">
            <div className="step-num">3</div>
            <h3 style={{ fontSize: '1.02rem' }}>Conéctate y recibe feedback</h3>
            <p className="class-desc">
              Entra directo desde Mis Clases por Google Meet o Zoom y accede a tus tareas y materiales.
            </p>
          </div>
        </div>
      </section>

      <section className="trust-section">
        <div className="section-head">
          <div>
            <h2>Lo que dicen los alumnos</h2>
            <p className="section-sub">Experiencias reales de quienes ya practican con {teacherProfile.name}.</p>
          </div>
        </div>
        <div className="grid-3">
          {[
            {
              name: 'Martín R.',
              goal: 'Entrevista laboral en IT',
              quote:
                'En cuatro clases de Business English gané la seguridad que necesitaba para responder entrevistas técnicas en inglés.',
            },
            {
              name: 'Lucía M.',
              goal: 'Club de Conversación (B1)',
              quote:
                'Las clases son súper dinámicas y prácticas. El feedback y los materiales después de cada sesión marcan la diferencia.',
            },
            {
              name: 'Valentina G.',
              goal: 'Inglés desde cero (A1)',
              quote:
                'Tenía miedo de hablar, pero desde el primer día me sentí cómoda. Poder reprogramar fácil desde el campus es un plus.',
            },
          ].map((rev) => (
            <article key={rev.name} className="card" style={{ background: 'var(--surface-muted)' }}>
              <div style={{ display: 'flex', gap: 3, color: 'var(--accent)' }} aria-label="5 de 5 estrellas">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star key={i} size={14} fill="currentColor" />
                ))}
              </div>
              <p className="class-desc">“{rev.quote}”</p>
              <div style={{ fontSize: '0.84rem' }}>
                <strong>{rev.name}</strong> · <span style={{ color: 'var(--ink-muted)' }}>{rev.goal}</span>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="trust-section">
        <div className="section-head">
          <div>
            <h2>Preguntas frecuentes</h2>
            <p className="section-sub">Resolvemos tus dudas antes de reservar.</p>
          </div>
        </div>
        <div className="stack">
          {[
            {
              q: '¿Qué necesito para tomar las clases?',
              a: 'Solo conexión a internet, micrófono/cámara y una cuenta gratuita en Google Meet o Zoom. El enlace aparece en tu sección Mis Clases.',
            },
            {
              q: '¿Puedo cancelar o reprogramar si surge un imprevisto?',
              a: `Sí. Desde Mis Clases puedes reprogramar o cancelar sin cargo hasta ${minCancelHours} horas antes del inicio de tu clase.`,
            },
            {
              q: '¿En qué moneda puedo pagar?',
              a: 'Aceptamos pesos argentinos (ARS) vía MercadoPago o transferencia bancaria, y dólares estadounidenses (USD) vía PayPal.',
            },
            {
              q: '¿Qué pasa si no sé cuál es mi nivel de inglés?',
              a: 'Puedes consultar nuestra guía de niveles CEFR arriba o reservar una primera clase 1:1 donde evaluamos tu nivel en vivo.',
            },
          ].map((item) => (
            <details key={item.q} className="faq-item">
              <summary>
                <span>{item.q}</span>
                <ChevronDown size={16} color="var(--ink-muted)" />
              </summary>
              <p>{item.a}</p>
            </details>
          ))}
        </div>
      </section>

      <CefrGuideModal
        open={cefrOpen}
        onClose={() => setCefrOpen(false)}
        onSelectLevelFilter={(cat) => setSelectedCategory(cat)}
      />
    </motion.div>
  );
}
