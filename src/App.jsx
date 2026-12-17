import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { BookOpen, Calendar, GraduationCap, LayoutDashboard, LogIn, LogOut } from 'lucide-react';
import { supabase } from './lib/supabase';
import { useAuth } from './context/useAuth';
import { TEACHER_PROFILE } from './data/initialData';
import StudentView from './components/StudentView';
import TeacherPanel from './components/TeacherPanel';
import BookingModal from './components/BookingModal';
import ProtectedRoute from './components/ProtectedRoute';
import LoginPage from './pages/LoginPage';
import { getSafeExternalUrl } from './utils/url';

export default function App() {
  const { user, profile, isTeacher, signOut } = useAuth();
  const [classes, setClasses] = useState([]);
  const [slots, setSlots] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loadingData, setLoadingData] = useState(true);
  const [currency, setCurrency] = useState('USD');
  const [bookingClass, setBookingClass] = useState(null);
  const [toast, setToast] = useState('');

  const toastTimerRef = useRef(null);
  const navigate = useNavigate();

  const showToast = useCallback((msg) => {
    setToast(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => setToast(''), 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const loadCampusData = useCallback(async () => {
    setLoadingData(true);
    try {
      const [classesRes, slotsRes] = await Promise.all([
        supabase
          .from('classes')
          .select('*')
          .eq('is_active', true)
          .order('created_at', { ascending: true }),
        supabase
          .from('slots')
          .select('*')
          .order('start_at', { ascending: true }),
      ]);

      if (classesRes.error) throw classesRes.error;
      if (slotsRes.error) throw slotsRes.error;

      setClasses(classesRes.data || []);
      setSlots(slotsRes.data || []);

      if (user) {
        const bookingsQuery = supabase
          .from('bookings')
          .select('*, profiles:student_id(full_name, email)')
          .order('start_at', { ascending: false });

        const { data: bookingsData, error: bookingsErr } = await bookingsQuery;
        if (bookingsErr) throw bookingsErr;
        setBookings(bookingsData || []);
      } else {
        setBookings([]);
      }
    } catch (err) {
      console.error('Error cargando datos de Supabase:', err);
      showToast('No se pudieron cargar los datos del campus.');
    } finally {
      setLoadingData(false);
    }
  }, [user, showToast]);

  useEffect(() => {
    let active = true;
    (async () => {
      if (active) {
        await loadCampusData();
      }
    })();
    return () => {
      active = false;
    };
  }, [loadCampusData]);

  const handleConfirmBooking = async ({ classItem, slot, currency: chosenCurrency, notes }) => {
    const { error } = await supabase.rpc('book_class_slot', {
      p_class_id: classItem.id,
      p_slot_id: slot.id,
      p_currency: chosenCurrency,
      p_student_notes: notes,
    });

    if (error) {
      showToast(error.message || 'No se pudo completar la reserva.');
      return;
    }

    setBookingClass(null);
    await loadCampusData();
    navigate('/mis-clases');
    showToast('¡Clase reservada! Ya tienes disponible tu enlace en Mis Clases.');
  };

  const handleCancelBooking = async (bookingId) => {
    const { error } = await supabase.rpc('cancel_booking', {
      p_booking_id: bookingId,
    });

    if (error) {
      showToast(error.message || 'No se pudo cancelar la reserva.');
      return;
    }

    await loadCampusData();
    showToast('Reserva cancelada y horario liberado.');
  };

  const handleUpdateBookingStatus = async (bookingId, status) => {
    if (status === 'Cancelada') {
      await handleCancelBooking(bookingId);
      return;
    }

    const { error } = await supabase
      .from('bookings')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', bookingId);

    if (error) {
      showToast(error.message || 'No se pudo actualizar el estado.');
      return;
    }

    await loadCampusData();
    showToast(`Estado actualizado a ${status}.`);
  };

  const handleUpdateBookingLink = async (bookingId, meetingLink) => {
    const trimmed = meetingLink.trim();
    if (trimmed && !getSafeExternalUrl(trimmed)) {
      showToast('Ingresa una URL válida que comience con https:// o http://.');
      return;
    }

    const { error } = await supabase
      .from('bookings')
      .update({ meeting_link: trimmed, updated_at: new Date().toISOString() })
      .eq('id', bookingId);

    if (error) {
      showToast(error.message || 'No se pudo actualizar el enlace.');
      return;
    }

    await loadCampusData();
    showToast('Enlace de videollamada actualizado.');
  };

  const handleAddClass = async (classData) => {
    const { error } = await supabase.from('classes').insert(classData);
    if (error) {
      showToast(error.message || 'No se pudo publicar la clase.');
      return;
    }
    await loadCampusData();
    showToast('Nueva clase publicada en el catálogo.');
  };

  const handleDeleteClass = async (classId) => {
    const { error } = await supabase
      .from('classes')
      .update({ is_active: false, updated_at: new Date().toISOString() })
      .eq('id', classId);

    if (error) {
      showToast(error.message || 'No se pudo ocultar la clase.');
      return;
    }
    await loadCampusData();
    showToast('Clase ocultada del catálogo.');
  };

  const handleAddSlot = async ({ start_at, capacity }) => {
    const { error } = await supabase.from('slots').insert({ start_at, capacity });
    if (error) {
      showToast(error.message || 'No se pudo agregar el horario.');
      return;
    }
    await loadCampusData();
    showToast('Horario disponible agregado.');
  };

  const handleDeleteSlot = async (slotId) => {
    const { error } = await supabase.from('slots').delete().eq('id', slotId);
    if (error) {
      showToast(error.message || 'No se pudo eliminar el horario.');
      return;
    }
    await loadCampusData();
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

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
    showToast('Sesión cerrada.');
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
            {isTeacher && (
              <NavLink
                to="/profesor"
                className={({ isActive }) => `nav-pill ${isActive ? 'active' : ''}`}
              >
                <LayoutDashboard size={15} />
                Panel Profesora
              </NavLink>
            )}
          </nav>

          <div className="role-switch">
            {user ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ fontSize: '0.84rem', color: 'var(--ink-muted)', fontWeight: 600 }}>
                  {profile?.full_name || user.email}
                </span>
                <button type="button" className="btn btn-secondary btn-sm" onClick={handleSignOut}>
                  <LogOut size={14} />
                  Salir
                </button>
              </div>
            ) : (
              <Link to="/login" className="btn btn-primary btn-sm">
                <LogIn size={14} />
                Ingresar
              </Link>
            )}
          </div>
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
                  currency={currency}
                  onChangeCurrency={setCurrency}
                  loadingData={loadingData}
                  onOpenBooking={setBookingClass}
                  onCancelBooking={handleCancelBooking}
                  onCopyLink={handleCopyLink}
                />
              }
            />
            <Route
              path="/mis-clases"
              element={
                <ProtectedRoute>
                  <StudentView
                    mode="my-classes"
                    classes={classes}
                    slots={slots}
                    bookings={bookings}
                    currency={currency}
                    onChangeCurrency={setCurrency}
                    loadingData={loadingData}
                    onOpenBooking={setBookingClass}
                    onCancelBooking={handleCancelBooking}
                    onCopyLink={handleCopyLink}
                  />
                </ProtectedRoute>
              }
            />
            <Route
              path="/profesor"
              element={
                <ProtectedRoute requireTeacher>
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
                </ProtectedRoute>
              }
            />
            <Route path="/login" element={<LoginPage onNotify={showToast} />} />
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
          defaultCurrency={currency}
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
