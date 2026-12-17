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
  const [rules, setRules] = useState([]);
  const [exceptions, setExceptions] = useState([]);
  const [busyIntervals, setBusyIntervals] = useState([]);
  const [settings, setSettings] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [loadingData, setLoadingData] = useState(true);
  const [currency, setCurrency] = useState('USD');
  const [bookingClass, setBookingClass] = useState(null);
  const [rescheduleBooking, setRescheduleBooking] = useState(null);
  const [toast, setToast] = useState('');

  const toastTimerRef = useRef(null);
  const navigate = useNavigate();

  const showToast = useCallback((msg) => {
    setToast(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => setToast(''), 3400);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const loadCampusData = useCallback(async () => {
    try {
      const now = new Date();
      const horizonEnd = new Date(now.getTime() + 90 * 24 * 3600 * 1000);

      const [classesRes, rulesRes, exceptionsRes, settingsRes, busyRes] = await Promise.all([
        supabase
          .from('classes')
          .select('*')
          .eq('is_active', true)
          .order('created_at', { ascending: true }),
        supabase
          .from('availability_rules')
          .select('*')
          .order('day_of_week', { ascending: true })
          .order('start_time', { ascending: true }),
        supabase
          .from('availability_exceptions')
          .select('*')
          .gte('exception_date', now.toISOString().slice(0, 10))
          .order('exception_date', { ascending: true }),
        supabase.from('teacher_settings').select('*').eq('id', 1).maybeSingle(),
        supabase.rpc('get_busy_intervals', {
          p_from: now.toISOString(),
          p_to: horizonEnd.toISOString(),
        }),
      ]);

      if (classesRes.error) throw classesRes.error;
      setClasses(classesRes.data || []);
      setRules(rulesRes.data || []);
      setExceptions(exceptionsRes.data || []);
      if (settingsRes.data) setSettings(settingsRes.data);
      setBusyIntervals(busyRes.data || []);

      if (user) {
        const { data: bookingsData, error: bookingsErr } = await supabase
          .from('bookings')
          .select('*, profiles:student_id(full_name, email)')
          .order('start_at', { ascending: false });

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

  const handleConfirmBooking = async ({
    classItem,
    startAt,
    currency: chosenCurrency,
    notes,
    rescheduleBookingId,
  }) => {
    if (rescheduleBookingId) {
      const { error } = await supabase.rpc('reschedule_booking', {
        p_booking_id: rescheduleBookingId,
        p_new_start_at: startAt,
      });

      if (error) {
        showToast(error.message || 'No se pudo reprogramar la clase.');
        return;
      }

      setRescheduleBooking(null);
      setBookingClass(null);
      await loadCampusData();
      showToast('¡Clase reprogramada con éxito!');
      return;
    }

    const { error } = await supabase.rpc('book_recurring_slot', {
      p_class_id: classItem.id,
      p_start_at: startAt,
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

  const handleOpenReschedule = (booking) => {
    const matchedClass = classes.find((c) => c.id === booking.class_id) || {
      id: booking.class_id,
      title: booking.class_title,
      level: booking.level,
      duration_min: booking.duration_min,
      modality: '1:1 Online',
      capacity: 1,
      platform: booking.platform,
      price_usd: booking.price_amount,
      price_ars: booking.price_amount,
    };
    setRescheduleBooking(booking);
    setBookingClass(matchedClass);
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

  const handleAddRule = async (ruleData) => {
    const { error } = await supabase.from('availability_rules').insert(ruleData);
    if (error) {
      showToast(error.message || 'No se pudo agregar la franja horaria.');
      return;
    }
    await loadCampusData();
    showToast('Franja semanal agregada.');
  };

  const handleToggleRule = async (ruleId, isActive) => {
    const { error } = await supabase
      .from('availability_rules')
      .update({ is_active: isActive })
      .eq('id', ruleId);

    if (error) {
      showToast(error.message || 'No se pudo actualizar la franja.');
      return;
    }
    await loadCampusData();
    showToast(isActive ? 'Franja activada.' : 'Franja pausada.');
  };

  const handleDeleteRule = async (ruleId) => {
    const { error } = await supabase.from('availability_rules').delete().eq('id', ruleId);
    if (error) {
      showToast(error.message || 'No se pudo eliminar la franja.');
      return;
    }
    await loadCampusData();
    showToast('Franja eliminada.');
  };

  const handleAddException = async (exData) => {
    const { error } = await supabase.from('availability_exceptions').insert(exData);
    if (error) {
      showToast(error.message || 'No se pudo agregar el bloqueo.');
      return;
    }
    await loadCampusData();
    showToast('Bloqueo guardado en la agenda.');
  };

  const handleDeleteException = async (exId) => {
    const { error } = await supabase.from('availability_exceptions').delete().eq('id', exId);
    if (error) {
      showToast(error.message || 'No se pudo eliminar el bloqueo.');
      return;
    }
    await loadCampusData();
    showToast('Bloqueo eliminado.');
  };

  const handleUpdateSettings = async (nextSettings) => {
    const { error } = await supabase
      .from('teacher_settings')
      .update({ ...nextSettings, updated_at: new Date().toISOString() })
      .eq('id', 1);

    if (error) {
      showToast(error.message || 'No se pudieron guardar las reglas.');
      return;
    }
    await loadCampusData();
    showToast('Reglas de agenda actualizadas.');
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
                  rules={rules}
                  exceptions={exceptions}
                  busyIntervals={busyIntervals}
                  settings={settings}
                  bookings={bookings}
                  currency={currency}
                  onChangeCurrency={setCurrency}
                  loadingData={loadingData}
                  onOpenBooking={(cls) => {
                    setRescheduleBooking(null);
                    setBookingClass(cls);
                  }}
                  onOpenReschedule={handleOpenReschedule}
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
                    rules={rules}
                    exceptions={exceptions}
                    busyIntervals={busyIntervals}
                    settings={settings}
                    bookings={bookings}
                    currency={currency}
                    onChangeCurrency={setCurrency}
                    loadingData={loadingData}
                    onOpenBooking={(cls) => {
                      setRescheduleBooking(null);
                      setBookingClass(cls);
                    }}
                    onOpenReschedule={handleOpenReschedule}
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
                    rules={rules}
                    exceptions={exceptions}
                    settings={settings}
                    bookings={bookings}
                    onAddClass={handleAddClass}
                    onDeleteClass={handleDeleteClass}
                    onAddRule={handleAddRule}
                    onToggleRule={handleToggleRule}
                    onDeleteRule={handleDeleteRule}
                    onAddException={handleAddException}
                    onDeleteException={handleDeleteException}
                    onUpdateSettings={handleUpdateSettings}
                    onOpenReschedule={handleOpenReschedule}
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
          rules={rules}
          exceptions={exceptions}
          busyIntervals={busyIntervals}
          settings={settings}
          rescheduleBooking={rescheduleBooking}
          defaultCurrency={currency}
          onClose={() => {
            setBookingClass(null);
            setRescheduleBooking(null);
          }}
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
