import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { BookOpen, Calendar, GraduationCap, LayoutDashboard } from 'lucide-react';
import {
  INITIAL_BOOKINGS,
  INITIAL_CLASSES,
  INITIAL_SLOTS,
  TEACHER_PROFILE,
} from './data/initialData';
import StudentView from './components/StudentView';
import TeacherPanel from './components/TeacherPanel';
import BookingModal from './components/BookingModal';
import { isSlotInFuture } from './utils/dateTime';
import { getSafeExternalUrl } from './utils/url';

const STORAGE_KEYS = {
  classes: 'delfis_campus_classes_v1',
  slots: 'delfis_campus_slots_v1',
  bookings: 'delfis_campus_bookings_v1',
};

function loadState(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [classes, setClasses] = useState(() => loadState(STORAGE_KEYS.classes, INITIAL_CLASSES));
  const [slots, setSlots] = useState(() => loadState(STORAGE_KEYS.slots, INITIAL_SLOTS));
  const [bookings, setBookings] = useState(() => loadState(STORAGE_KEYS.bookings, INITIAL_BOOKINGS));
  const [bookingClass, setBookingClass] = useState(null);
  const [toast, setToast] = useState('');

  const toastTimerRef = useRef(null);
  const navigate = useNavigate();
  const location = useLocation();
  const isTeacherRoute = location.pathname.startsWith('/profesor');

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.classes, JSON.stringify(classes));
  }, [classes]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.slots, JSON.stringify(slots));
  }, [slots]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.bookings, JSON.stringify(bookings));
  }, [bookings]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = (msg) => {
    setToast(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => setToast(''), 3000);
  };

  const handleConfirmBooking = ({ classItem, slot, studentName, studentEmail, notes }) => {
    const newBooking = {
      id: `bk-${Date.now()}`,
      classId: classItem.id,
      classTitle: classItem.title,
      level: classItem.level,
      price: classItem.price,
      duration: classItem.duration,
      studentName,
      studentEmail,
      date: slot.date,
      time: slot.time,
      slotId: slot.id,
      platform: classItem.platform,
      meetingLink: getSafeExternalUrl(classItem.defaultLink),
      status: 'Confirmada',
      notes,
    };

    setBookings((prev) => [newBooking, ...prev]);
    setSlots((prev) =>
      prev.map((s) => (s.id === slot.id ? { ...s, available: false } : s))
    );
    setBookingClass(null);
    navigate('/mis-clases');
    showToast('¡Clase reservada! Ya tienes disponible tu enlace en Mis Clases.');
  };

  const handleCancelBooking = (bookingId) => {
    const target = bookings.find((b) => b.id === bookingId);
    setBookings((prev) =>
      prev.map((b) => (b.id === bookingId ? { ...b, status: 'Cancelada' } : b))
    );
    if (target?.slotId && isSlotInFuture(target.date, target.time)) {
      setSlots((prev) =>
        prev.map((s) => (s.id === target.slotId ? { ...s, available: true } : s))
      );
    }
    showToast('Reserva cancelada y horario liberado.');
  };

  const handleUpdateBookingStatus = (bookingId, status) => {
    const target = bookings.find((b) => b.id === bookingId);
    setBookings((prev) =>
      prev.map((b) => (b.id === bookingId ? { ...b, status } : b))
    );
    if (target?.slotId) {
      const canRelease = status === 'Cancelada' && isSlotInFuture(target.date, target.time);
      setSlots((prev) =>
        prev.map((s) => (s.id === target.slotId ? { ...s, available: canRelease } : s))
      );
    }
    showToast(`Estado actualizado a ${status}.`);
  };

  const handleUpdateBookingLink = (bookingId, meetingLink) => {
    const trimmed = meetingLink.trim();
    if (trimmed && !getSafeExternalUrl(trimmed)) {
      showToast('Ingresa una URL válida que comience con https:// o http://.');
      return;
    }
    setBookings((prev) =>
      prev.map((b) => (b.id === bookingId ? { ...b, meetingLink: trimmed } : b))
    );
    showToast('Enlace de videollamada actualizado.');
  };

  const handleAddClass = (classData) => {
    const item = { id: `cls-${Date.now()}`, ...classData };
    setClasses((prev) => [item, ...prev]);
    showToast('Nueva clase publicada en el catálogo.');
  };

  const handleDeleteClass = (classId) => {
    setClasses((prev) => prev.filter((c) => c.id !== classId));
    showToast('Clase eliminada del catálogo.');
  };

  const handleAddSlot = ({ date, time }) => {
    const newSlot = { id: `slot-${Date.now()}`, date, time, available: true };
    setSlots((prev) =>
      [...prev, newSlot].sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
    );
    showToast('Horario disponible agregado.');
  };

  const handleDeleteSlot = (slotId) => {
    setSlots((prev) => prev.filter((s) => s.id !== slotId));
    showToast('Horario eliminado.');
  };

  const handleCopyLink = async (link) => {
    try {
      await navigator.clipboard.writeText(link);
      showToast('Enlace copiado al portapapeles.');
    } catch {
      showToast('No se pudo copiar automáticamente.');
    }
  };

  const activeBookingsCount = bookings.filter((b) => b.status !== 'Cancelada').length;

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="container topbar-inner">
          <Link to="/" className="brand">
            <div className="brand-mark">
              <GraduationCap size={19} />
            </div>
            <span>Delfi&apos;s Campus</span>
          </Link>

          <nav className="nav-pills" aria-label="Navegación principal">
            <NavLink
              to="/"
              end
              className={({ isActive }) => `nav-pill ${isActive ? 'active' : ''}`}
            >
              <BookOpen size={15} />
              Clases
            </NavLink>
            <NavLink
              to="/mis-clases"
              className={({ isActive }) => `nav-pill ${isActive ? 'active' : ''}`}
            >
              <Calendar size={15} />
              Mis Clases ({activeBookingsCount})
            </NavLink>
          </nav>

          {isTeacherRoute && (
            <Link to="/" className="btn btn-secondary btn-sm">
              Volver al campus
            </Link>
          )}
        </div>
      </header>

      <main className="main">
        <div className="container">
          <Routes>
            <Route
              path="/"
              element={
                <StudentView
                  mode="catalog"
                  classes={classes}
                  slots={slots}
                  bookings={bookings}
                  onOpenBooking={setBookingClass}
                  onCancelBooking={handleCancelBooking}
                  onCopyLink={handleCopyLink}
                />
              }
            />
            <Route
              path="/mis-clases"
              element={
                <StudentView
                  mode="my-classes"
                  classes={classes}
                  slots={slots}
                  bookings={bookings}
                  onOpenBooking={setBookingClass}
                  onCancelBooking={handleCancelBooking}
                  onCopyLink={handleCopyLink}
                />
              }
            />
            <Route
              path="/profesor"
              element={
                <TeacherPanel
                  classes={classes}
                  slots={slots}
                  bookings={bookings}
                  onAddClass={handleAddClass}
                  onDeleteClass={handleDeleteClass}
                  onAddSlot={handleAddSlot}
                  onDeleteSlot={handleDeleteSlot}
                  onUpdateBookingLink={handleUpdateBookingLink}
                  onUpdateBookingStatus={handleUpdateBookingStatus}
                />
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </main>

      <footer className="footer">
        <div className="container footer-inner">
          <span>
            Delfi&apos;s Campus · Clases de inglés online con {TEACHER_PROFILE.name}
          </span>
          <Link
            to="/profesor"
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--ink-muted)' }}
          >
            <LayoutDashboard size={14} />
            Acceso profesora
          </Link>
        </div>
      </footer>

      {bookingClass && (
        <BookingModal
          classItem={bookingClass}
          slots={slots}
          onClose={() => setBookingClass(null)}
          onConfirm={handleConfirmBooking}
        />
      )}

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}
