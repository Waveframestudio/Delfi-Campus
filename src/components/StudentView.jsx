import { useState } from 'react';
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

function formatDate(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
}

export default function StudentView({
  activeTab,
  onChangeTab,
  classes,
  slots,
  bookings,
  onOpenBooking,
  onCancelBooking,
  onCopyLink,
}) {
  const [selectedCategory, setSelectedCategory] = useState('Todas');
  const categories = ['Todas', ...Array.from(new Set(classes.map((c) => c.category)))];

  const filteredClasses =
    selectedCategory === 'Todas'
      ? classes
      : classes.filter((c) => c.category === selectedCategory);

  const availableSlotsCount = slots.filter((s) => s.available).length;
  const activeBookings = bookings.filter((b) => b.status !== 'Cancelada');

  if (activeTab === 'my-classes') {
    return (
      <section>
        <div className="section-head">
          <div>
            <h2>Mis Clases Reservadas</h2>
            <p className="section-sub">
              Accede directamente a tus videollamadas por Zoom o Google Meet desde aquí.
            </p>
          </div>
          <button type="button" className="btn btn-primary" onClick={() => onChangeTab('catalog')}>
            <Calendar size={16} />
            Reservar nueva clase
          </button>
        </div>

        {bookings.length === 0 ? (
          <div className="empty-state">
            <Calendar size={28} />
            <strong>Todavía no tienes clases reservadas</strong>
            <span>Explora el catálogo y elige el horario que mejor te quede.</span>
            <button type="button" className="btn btn-primary" onClick={() => onChangeTab('catalog')}>
              Ver clases disponibles
            </button>
          </div>
        ) : (
          <div className="stack">
            {bookings.map((booking) => {
              const isCancelled = booking.status === 'Cancelada';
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
                        <Calendar size={14} /> {formatDate(booking.date)}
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
                    {!isCancelled && booking.meetingLink && (
                      <>
                        <a
                          href={booking.meetingLink}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-success btn-sm"
                        >
                          <Video size={15} />
                          Unirse por {booking.platform}
                          <ExternalLink size={13} />
                        </a>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => onCopyLink(booking.meetingLink)}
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
                        onClick={() => onCancelBooking(booking.id)}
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
            <button type="button" className="btn btn-secondary" onClick={() => onChangeTab('my-classes')}>
              Mis clases ({activeBookings.length})
            </button>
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
