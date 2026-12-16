import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  Clock,
  Copy,
  ExternalLink,
  GraduationCap,
  Sparkles,
  Users,
  Video,
  XCircle,
} from 'lucide-react';
import { TEACHER_PROFILE } from '../data/initialData';
import { formatLocalDate, isSlotInFuture } from '../utils/dateTime';
import { getSafeExternalUrl } from '../utils/url';
import ConfirmModal from './ConfirmModal';

export default function StudentView({
  mode = 'catalog',
  classes,
  slots,
  bookings,
  onOpenBooking,
  onCancelBooking,
  onCopyLink,
}) {
  const [selectedCategory, setSelectedCategory] = useState('Todas');
  const [confirmCancelId, setConfirmCancelId] = useState(null);

  const categories = ['Todas', ...Array.from(new Set(classes.map((c) => c.category)))];

  const filteredClasses =
    selectedCategory === 'Todas'
      ? classes
      : classes.filter((c) => c.category === selectedCategory);

  const availableSlotsCount = slots.filter(
    (s) => s.available && isSlotInFuture(s.date, s.time)
  ).length;
  const activeBookings = bookings.filter((b) => b.status !== 'Cancelada');

  const bookingToCancel = bookings.find((b) => b.id === confirmCancelId);

  if (mode === 'my-classes') {
    return (
      <section>
        <div className="section-head">
          <div>
            <h2>Mis Clases Reservadas</h2>
            <p className="section-sub">
              Accede directamente a tus videollamadas por Zoom o Google Meet desde aquí.
            </p>
          </div>
          <Link to="/" className="btn btn-primary">
            <Calendar size={16} />
            Reservar nueva clase
          </Link>
        </div>

        {bookings.length === 0 ? (
          <div className="empty-state">
            <Calendar size={28} />
            <strong>Todavía no tienes clases reservadas</strong>
            <span>Explora el catálogo y elige el horario que mejor te quede.</span>
            <Link to="/" className="btn btn-primary">
              Ver clases disponibles
            </Link>
          </div>
        ) : (
          <div className="stack">
            {bookings.map((booking) => {
              const isCancelled = booking.status === 'Cancelada';
              const safeMeetingUrl = getSafeExternalUrl(booking.meetingLink);

              return (
                <article key={booking.id} className="booking-card">
                  <div className="booking-info">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span
                        className={`badge ${
                          isCancelled
                            ? 'badge-red'
                            : booking.status === 'Confirmada'
                              ? 'badge-green'
                              : 'badge-amber'
                        }`}
                      >
                        {booking.status}
                      </span>
                      <span className="badge badge-indigo">{booking.level}</span>
                      <span className="badge badge-neutral">{booking.platform}</span>
                    </div>

                    <h3 style={{ fontSize: '1.05rem', marginTop: 2 }}>{booking.classTitle}</h3>

                    <div className="teacher-meta">
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, textTransform: 'capitalize' }}>
                        <Calendar size={14} /> {formatLocalDate(booking.date, 'long')}
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <Clock size={14} /> {booking.time} hs ({booking.duration} min)
                      </span>
                      <span>Alumno: {booking.studentName}</span>
                    </div>

                    {booking.notes && (
                      <p style={{ fontSize: '0.84rem', color: 'var(--ink-subtle)' }}>
                        Nota: “{booking.notes}”
                      </p>
                    )}
                  </div>

                  <div className="booking-actions">
                    {!isCancelled && safeMeetingUrl && (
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
                          Copiar enlace
                        </button>
                      </>
                    )}
                    {!isCancelled && (
                      <button
                        type="button"
                        className="btn btn-danger-ghost btn-sm"
                        onClick={() => setConfirmCancelId(booking.id)}
                      >
                        <XCircle size={15} />
                        Cancelar
                      </button>
                    )}
                  </div>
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
              ? `Se cancelará tu clase "${bookingToCancel.classTitle}" del ${formatLocalDate(bookingToCancel.date, 'short')} a las ${bookingToCancel.time} hs y se liberará el horario.`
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
      </section>
    );
  }

  return (
    <>
      <section className="hero">
        <div>
          <span className="badge badge-amber">
            <Sparkles size={13} />
            {availableSlotsCount} horarios disponibles esta semana
          </span>
          <h1 className="serif">Aprende inglés a tu ritmo, hablando desde el día uno.</h1>
          <p>
            Reserva tus clases online en segundos, elige el enfoque que necesitas y conéctate directo
            por Zoom o Google Meet sin complicaciones.
          </p>
          <div className="hero-actions">
            <a href="#catalogo" className="btn btn-primary">
              Explorar clases
            </a>
            <Link to="/mis-clases" className="btn btn-secondary">
              Mis clases ({activeBookings.length})
            </Link>
          </div>
        </div>

        <aside className="teacher-card">
          <div className="teacher-header">
            <div className="avatar">{TEACHER_PROFILE.initials}</div>
            <div>
              <strong>{TEACHER_PROFILE.name}</strong>
              <div style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
                {TEACHER_PROFILE.headline}
              </div>
            </div>
          </div>
          <p style={{ fontSize: '0.87rem', color: 'var(--ink-muted)' }}>{TEACHER_PROFILE.bio}</p>
          <div className="teacher-meta">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <GraduationCap size={14} /> {TEACHER_PROFILE.experience}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Video size={14} /> {TEACHER_PROFILE.platformNote}
            </span>
          </div>
        </aside>
      </section>

      <section id="catalogo">
        <div className="section-head">
          <div>
            <h2>Catálogo de Clases</h2>
            <p className="section-sub">Elige el programa ideal para tu nivel y reserva tu horario.</p>
          </div>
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
        </div>

        <div className="grid-3">
          {filteredClasses.map((item) => (
            <article key={item.id} className="card card-hover">
              <div className="class-top">
                <span className="badge badge-indigo">{item.level}</span>
                <span className="badge badge-neutral">{item.platform}</span>
              </div>

              <div>
                <h3 className="class-title">{item.title}</h3>
              </div>

              <p className="class-desc">{item.description}</p>

              <div className="class-meta">
                <span>
                  <Clock size={14} /> {item.duration} min
                </span>
                <span>
                  <Users size={14} /> {item.modality}
                </span>
              </div>

              <div className="class-footer">
                <div className="price">
                  ${item.price} <small>USD / clase</small>
                </div>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => onOpenBooking(item)}>
                  Reservar clase
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}
