import { useEffect, useState } from 'react';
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

const STORAGE_KEYS = {
  classes: 'speakflow_classes_v1',
  slots: 'speakflow_slots_v1',
  bookings: 'speakflow_bookings_v1',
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
  const [role, setRole] = useState('student'); // 'student' | 'teacher'
  const [studentTab, setStudentTab] = useState('catalog'); // 'catalog' | 'my-classes'
  const [classes, setClasses] = useState(() => loadState(STORAGE_KEYS.classes, INITIAL_CLASSES));
  const [slots, setSlots] = useState(() => loadState(STORAGE_KEYS.slots, INITIAL_SLOTS));
  const [bookings, setBookings] = useState(() => loadState(STORAGE_KEYS.bookings, INITIAL_BOOKINGS));
  const [bookingClass, setBookingClass] = useState(null);
  const [toast, setToast] = useState('');

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.classes, JSON.stringify(classes));
  }, [classes]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.slots, JSON.stringify(slots));
  }, [slots]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.bookings, JSON.stringify(bookings));
  }, [bookings]);

  const showToast = (msg) => {
    setToast(msg);
    window.clearTimeout(window.__speakflowToast);
    window.__speakflowToast = window.setTimeout(() => setToast(''), 3000);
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
      meetingLink: classItem.defaultLink || '',
      status: 'Confirmada',
      notes,
    };

    setBookings((prev) => [newBooking, ...prev]);
    setSlots((prev) =>
      prev.map((s) => (s.id === slot.id ? { ...s, available: false } : s))
    );
    setBookingClass(null);
    setStudentTab('my-classes');
    showToast('¡Clase reservada! Ya tienes disponible tu enlace en Mis Clases.');
  };

  const handleCancelBooking = (bookingId) => {
    const target = bookings.find((b) => b.id === bookingId);
    setBookings((prev) =>
      prev.map((b) => (b.id === bookingId ? { ...b, status: 'Cancelada' } : b))
    );
    if (target?.slotId) {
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
      setSlots((prev) =>
        prev.map((s) =>
          s.id === target.slotId ? { ...s, available: status === 'Cancelada' } : s
        )
      );
    }
    showToast(`Estado actualizado a ${status}.`);
  };

  const handleUpdateBookingLink = (bookingId, meetingLink) => {
    setBookings((prev) =>
      prev.map((b) => (b.id === bookingId ? { ...b, meetingLink: meetingLink.trim() } : b))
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

  const handleResetDemo = () => {
    setClasses(INITIAL_CLASSES);
    setSlots(INITIAL_SLOTS);
    setBookings(INITIAL_BOOKINGS);
    showToast('Datos de ejemplo restaurados.');
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="container topbar-inner">
          <div className="brand">
            <div className="brand-mark">
              <GraduationCap size={19} />
            </div>
            <span>SpeakFlow</span>
          </div>

          {role === 'student' && (
            <nav className="nav-pills" aria-label="Navegación de alumnos">
              <button
                type="button"
                className={`nav-pill ${studentTab === 'catalog' ? 'active' : ''}`}
                onClick={() => setStudentTab('catalog')}
              >
                <BookOpen size={15} />
                Clases
              </button>
              <button
                type="button"
                className={`nav-pill ${studentTab === 'my-classes' ? 'active' : ''}`}
                onClick={() => setStudentTab('my-classes')}
              >
                <Calendar size={15} />
                Mis Clases ({bookings.filter((b) => b.status !== 'Cancelada').length})
              </button>
            </nav>
          )}

          <div className="role-switch">
            <div className="nav-pills" aria-label="Cambiar vista">
              <button
                type="button"
                className={`nav-pill ${role === 'student' ? 'active' : ''}`}
                onClick={() => setRole('student')}
              >
                Vista Alumno
              </button>
              <button
                type="button"
                className={`nav-pill ${role === 'teacher' ? 'active' : ''}`}
                onClick={() => setRole('teacher')}
              >
                <LayoutDashboard size={15} />
                Panel Profesora
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="main">
        <div className="container">
          {role === 'student' ? (
            <StudentView
              activeTab={studentTab}
              onChangeTab={setStudentTab}
              classes={classes}
              slots={slots}
              bookings={bookings}
              onOpenBooking={setBookingClass}
              onCancelBooking={handleCancelBooking}
              onCopyLink={handleCopyLink}
            />
          ) : (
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
              onResetDemo={handleResetDemo}
            />
          )}
        </div>
      </main>

      <footer className="footer">
        <div className="container footer-inner">
          <span>
            SpeakFlow · Clases de inglés online con {TEACHER_PROFILE.name}
          </span>
          <span>Datos guardados localmente en el navegador (listo para conectar a Supabase/Firebase)</span>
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

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
