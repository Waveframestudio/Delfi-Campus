import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { BookOpen, Calendar, GraduationCap, LayoutDashboard, LogIn, LogOut } from 'lucide-react';
import { supabase } from './lib/supabase';
import { useAuth } from './context/useAuth';
import { TEACHER_PROFILE } from './data/initialData';
import StudentView from './components/StudentView';
import TeacherPanel from './components/TeacherPanel';
import BookingModal from './components/BookingModal';
import PackModal from './components/PackModal';
import ProtectedRoute from './components/ProtectedRoute';
import LoginPage from './pages/LoginPage';
import LegalPage from './pages/LegalPage';
import ClassroomPage from './pages/ClassroomPage';
import { sendBookingNotification } from './utils/notifications';
import { getSafeExternalUrl } from './utils/url';

const CURRENT_YEAR = new Date().getFullYear();

export default function App() {
  const { user, profile, isTeacher, isDevPreview, signOut } = useAuth();
  const [classes, setClasses] = useState([]);
  const [packs, setPacks] = useState([]);
  const [studentPacks, setStudentPacks] = useState([]);
  const [rules, setRules] = useState([]);
  const [exceptions, setExceptions] = useState([]);
  const [busyIntervals, setBusyIntervals] = useState([]);
  const [settings, setSettings] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [students, setStudents] = useState([]);
  const [loadingData, setLoadingData] = useState(true);
  const [currency, setCurrency] = useState('USD');
  const [bookingClass, setBookingClass] = useState(null);
  const [initialBookingStartAt, setInitialBookingStartAt] = useState('');
  const [selectedPack, setSelectedPack] = useState(null);
  const [rescheduleBooking, setRescheduleBooking] = useState(null);
  const [toast, setToast] = useState('');

  const toastTimerRef = useRef(null);
  const navigate = useNavigate();
  const location = useLocation();
  const isTeacherRoute = location.pathname.startsWith('/profesor');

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

      let classesQuery = supabase
        .from('classes')
        .select('*')
        .order('created_at', { ascending: true });
      let packsQuery = supabase
        .from('class_packs')
        .select('*')
        .order('credits_count', { ascending: true });

      if (!isTeacher) {
        classesQuery = classesQuery.eq('is_active', true);
        packsQuery = packsQuery.eq('is_active', true);
      }

      const [classesRes, packsRes, rulesRes, exceptionsRes, settingsRes, busyRes] = await Promise.all([
        classesQuery,
        packsQuery,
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
      setPacks(packsRes.data || []);
      setRules(rulesRes.data || []);
      setExceptions(exceptionsRes.data || []);
      if (settingsRes.data) setSettings(settingsRes.data);
      setBusyIntervals(busyRes.data || []);

      if (user && !isDevPreview) {
        const [bookingsRes, studentPacksRes] = await Promise.all([
          supabase
            .from('bookings')
            .select('*, profiles:student_id(full_name, email), class_materials(*)')
            .order('start_at', { ascending: false }),
          supabase
            .from('student_packs')
            .select('*, profiles:student_id(full_name, email)')
            .order('created_at', { ascending: false }),
        ]);

        if (bookingsRes.error) throw bookingsRes.error;
        setBookings(bookingsRes.data || []);
        setStudentPacks(studentPacksRes.data || []);

        if (isTeacher) {
          const { data: studentsData } = await supabase
            .from('profiles')
            .select('*')
            .eq('role', 'student')
            .order('created_at', { ascending: false });
          setStudents(studentsData || []);
        } else {
          setStudents([]);
        }
      } else if (isDevPreview) {
        const sampleStart = new Date(Date.now() + 2 * 24 * 3600 * 1000).toISOString();
        const samplePast = new Date(Date.now() - 3 * 24 * 3600 * 1000).toISOString();
        setBookings([
          {
            id: 'preview-bk-1',
            class_id: classesRes.data?.[0]?.id || 'cls-1',
            student_id: 'dev-student-1',
            class_title: classesRes.data?.[0]?.title || 'Club de Conversación',
            level: 'B1 - B2',
            duration_min: 50,
            price_amount: 15,
            currency: 'USD',
            payment_method: 'Transferencia',
            payment_status: 'En revisión',
            start_at: sampleStart,
            platform: 'Aula SpeakFlow',
            meeting_link: '',
            status: 'Confirmada',
            student_notes: 'Quiero practicar fluidez para entrevistas.',
            teacher_feedback: '',
            homework: '',
            created_at: new Date().toISOString(),
            profiles: { full_name: 'Sofía Gómez', email: 'sofia@ejemplo.com' },
            class_materials: [],
          },
          {
            id: 'preview-bk-2',
            class_id: classesRes.data?.[0]?.id || 'cls-1',
            student_id: 'dev-student-1',
            class_title: 'Business English & Entrevistas',
            level: 'B2 - C1',
            duration_min: 60,
            price_amount: 29000,
            currency: 'ARS',
            payment_method: 'MercadoPago',
            payment_status: 'Pagada',
            start_at: samplePast,
            platform: 'Zoom',
            meeting_link: 'https://zoom.us/j/98765432100',
            status: 'Completada',
            student_notes: '',
            teacher_feedback: 'Excelente pronunciación y uso de phrasal verbs.',
            homework: 'Preparar presentación de 3 minutos sobre tu proyecto.',
            created_at: samplePast,
            profiles: { full_name: 'Sofía Gómez', email: 'sofia@ejemplo.com' },
            class_materials: [
              { id: 'mat-1', title: 'Guía Entrevistas IT', url: 'https://meet.google.com', material_type: 'link' },
            ],
          },
        ]);
        setStudentPacks([
          {
            id: 'preview-pack-1',
            student_id: 'dev-student-1',
            pack_name: 'Pack 4 Clases',
            credits_total: 4,
            credits_remaining: 3,
            price_amount: 54,
            currency: 'USD',
            payment_method: 'PayPal',
            payment_status: 'Pagada',
            created_at: new Date().toISOString(),
            profiles: { full_name: 'Sofía Gómez', email: 'sofia@ejemplo.com' },
          },
        ]);
        setStudents([
          {
            id: 'dev-student-1',
            full_name: 'Sofía Gómez',
            email: 'sofia@ejemplo.com',
            level: 'B1',
            teacher_notes: 'Enfocada en entrevistas laborales.',
          },
        ]);
      } else {
        setBookings([]);
        setStudentPacks([]);
        setStudents([]);
      }
    } catch (err) {
      console.error('Error cargando datos de Supabase:', err);
      showToast('No se pudieron cargar los datos del campus.');
    } finally {
      setLoadingData(false);
    }
  }, [user, isTeacher, isDevPreview, showToast]);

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
    paymentMethod,
    proofPath,
    studentPackId,
    rescheduleBookingId,
  }) => {
    if (isDevPreview) {
      if (rescheduleBookingId) {
        setBookings((prev) =>
          prev.map((b) => (b.id === rescheduleBookingId ? { ...b, start_at: startAt } : b))
        );
        setRescheduleBooking(null);
        setBookingClass(null);
        showToast('Clase reprogramada (simulación Preview).');
        return;
      }

      const newPreviewBooking = {
        id: `preview-bk-${Date.now()}`,
        class_id: classItem.id,
        student_id: user?.id || 'dev-student-1',
        class_title: classItem.title,
        level: classItem.level,
        duration_min: classItem.duration_min,
        price_amount:
          paymentMethod === 'Pack'
            ? 0
            : chosenCurrency === 'ARS'
              ? classItem.price_ars
              : classItem.price_usd,
        currency: chosenCurrency,
        payment_method: paymentMethod || 'Transferencia',
        payment_status: paymentMethod === 'Pack' ? 'Pagada' : 'Pendiente',
        start_at: startAt,
        platform: classItem.platform,
        meeting_link: classItem.default_link || '',
        status: 'Confirmada',
        student_notes: notes,
        teacher_feedback: '',
        homework: '',
        created_at: new Date().toISOString(),
        profiles: { full_name: profile?.full_name || 'Alumno Preview', email: user?.email || '' },
        class_materials: [],
      };
      setBookings((prev) => [newPreviewBooking, ...prev]);
      setBookingClass(null);
      navigate('/mis-clases');
      showToast('Reserva simulada en Modo Preview.');
      return;
    }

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
      void sendBookingNotification({
        event: 'booking_rescheduled',
        toEmail: user?.email,
        studentName: profile?.full_name,
        classTitle: classItem.title,
        startAt,
      });
      return;
    }

    const { error } = await supabase.rpc('book_recurring_slot', {
      p_class_id: classItem.id,
      p_start_at: startAt,
      p_currency: chosenCurrency,
      p_student_notes: notes,
      p_payment_method: paymentMethod || 'Transferencia',
      p_proof_path: proofPath || '',
      p_student_pack_id: studentPackId || null,
    });

    if (error) {
      showToast(error.message || 'No se pudo completar la reserva.');
      return;
    }

    setBookingClass(null);
    await loadCampusData();
    navigate('/mis-clases');
    showToast('¡Clase reservada! Ya tienes disponible tu enlace en Mis Clases.');
    void sendBookingNotification({
      event: 'booking_confirmed',
      toEmail: user?.email,
      studentName: profile?.full_name,
      classTitle: classItem.title,
      startAt,
    });
  };

  const handleConfirmPack = async ({ pack, currency: chosenCurrency, paymentMethod, proofPath }) => {
    const { error } = await supabase.rpc('request_pack_purchase', {
      p_pack_id: pack.id,
      p_currency: chosenCurrency,
      p_payment_method: paymentMethod,
      p_proof_path: proofPath || '',
    });

    if (error) {
      showToast(error.message || 'No se pudo solicitar el pack.');
      return;
    }

    setSelectedPack(null);
    await loadCampusData();
    navigate('/mis-clases');
    showToast('Solicitud de pack enviada. Cuando la profesora apruebe el pago podrás usar tus créditos.');
  };

  const handleAttachBookingProof = async (bookingId, proofPath) => {
    const { error } = await supabase
      .from('bookings')
      .update({
        proof_path: proofPath,
        payment_status: 'En revisión',
        updated_at: new Date().toISOString(),
      })
      .eq('id', bookingId);

    if (error) {
      showToast(error.message || 'No se pudo adjuntar el comprobante.');
      return;
    }
    await loadCampusData();
    showToast('Comprobante enviado para revisión.');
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
    if (isDevPreview) {
      setBookings((prev) =>
        prev.map((b) => (b.id === bookingId ? { ...b, status: 'Cancelada' } : b))
      );
      showToast('Reserva cancelada (simulación Preview).');
      return;
    }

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

    if (isDevPreview) {
      setBookings((prev) => prev.map((b) => (b.id === bookingId ? { ...b, status } : b)));
      showToast(`Estado actualizado a ${status} (Preview).`);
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

  const handleUpdateBookingPaymentStatus = async (bookingId, paymentStatus) => {
    if (isDevPreview) {
      setBookings((prev) =>
        prev.map((b) => (b.id === bookingId ? { ...b, payment_status: paymentStatus } : b))
      );
      showToast(`Pago marcado como ${paymentStatus} (Preview).`);
      return;
    }

    const { error } = await supabase
      .from('bookings')
      .update({ payment_status: paymentStatus, updated_at: new Date().toISOString() })
      .eq('id', bookingId);

    if (error) {
      showToast(error.message || 'No se pudo actualizar el pago.');
      return;
    }

    await loadCampusData();
    showToast(`Pago marcado como ${paymentStatus}.`);
  };

  const handleUpdateStudentPackStatus = async (studentPackId, paymentStatus) => {
    const { error } = await supabase
      .from('student_packs')
      .update({ payment_status: paymentStatus, updated_at: new Date().toISOString() })
      .eq('id', studentPackId);

    if (error) {
      showToast(error.message || 'No se pudo actualizar el pack.');
      return;
    }
    await loadCampusData();
    showToast(`Pack marcado como ${paymentStatus}.`);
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

  const handleUpdateBookingFeedback = async (bookingId, { teacher_feedback, homework }) => {
    const { error } = await supabase
      .from('bookings')
      .update({
        teacher_feedback: teacher_feedback.trim(),
        homework: homework.trim(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', bookingId);

    if (error) {
      showToast(error.message || 'No se pudo guardar el feedback.');
      return;
    }
    await loadCampusData();
    showToast('Feedback y tarea guardados.');
  };

  const handleAddMaterial = async (bookingId, { title, url, material_type }) => {
    const safeUrl = getSafeExternalUrl(url);
    if (!safeUrl) {
      showToast('Ingresa una URL válida que comience con https:// o http://.');
      return;
    }

    const { error } = await supabase.from('class_materials').insert({
      booking_id: bookingId,
      title: title.trim(),
      url: safeUrl,
      material_type: material_type || 'link',
    });

    if (error) {
      showToast(error.message || 'No se pudo adjuntar el material.');
      return;
    }
    await loadCampusData();
    showToast('Material adjuntado a la clase.');
  };

  const handleDeleteMaterial = async (materialId) => {
    const { error } = await supabase.from('class_materials').delete().eq('id', materialId);
    if (error) {
      showToast(error.message || 'No se pudo quitar el material.');
      return;
    }
    await loadCampusData();
    showToast('Material eliminado.');
  };

  const handleAddClass = async (classData) => {
    if (isDevPreview) {
      const created = {
        id: `preview-cls-${Date.now()}`,
        is_active: true,
        ...classData,
      };
      setClasses((prev) => [created, ...prev]);
      showToast('Nueva clase publicada (Preview).');
      return;
    }

    const { error } = await supabase.from('classes').insert(classData);
    if (error) {
      showToast(error.message || 'No se pudo publicar la clase.');
      return;
    }
    await loadCampusData();
    showToast('Nueva clase publicada en el catálogo.');
  };

  const handleUpdateClass = async (classId, classData) => {
    if (isDevPreview) {
      setClasses((prev) => prev.map((c) => (c.id === classId ? { ...c, ...classData } : c)));
      showToast('Clase actualizada (Preview).');
      return;
    }

    const { error } = await supabase
      .from('classes')
      .update({ ...classData, updated_at: new Date().toISOString() })
      .eq('id', classId);
    if (error) {
      showToast(error.message || 'No se pudo actualizar la clase.');
      return;
    }
    await loadCampusData();
    showToast('Clase actualizada.');
  };

  const handleToggleClassActive = async (classId, isActive) => {
    if (isDevPreview) {
      setClasses((prev) => prev.map((c) => (c.id === classId ? { ...c, is_active: isActive } : c)));
      showToast(isActive ? 'Clase activada (Preview).' : 'Clase pausada (Preview).');
      return;
    }

    const { error } = await supabase
      .from('classes')
      .update({ is_active: isActive, updated_at: new Date().toISOString() })
      .eq('id', classId);

    if (error) {
      showToast(error.message || 'No se pudo cambiar el estado de la clase.');
      return;
    }
    await loadCampusData();
    showToast(isActive ? 'Clase activada en el catálogo.' : 'Clase pausada.');
  };

  const handleAddPack = async (packData) => {
    const { error } = await supabase.from('class_packs').insert(packData);
    if (error) {
      showToast(error.message || 'No se pudo crear el pack.');
      return;
    }
    await loadCampusData();
    showToast('Nuevo pack publicado.');
  };

  const handleTogglePackActive = async (packId, isActive) => {
    const { error } = await supabase
      .from('class_packs')
      .update({ is_active: isActive })
      .eq('id', packId);
    if (error) {
      showToast(error.message || 'No se pudo actualizar el pack.');
      return;
    }
    await loadCampusData();
    showToast(isActive ? 'Pack activado.' : 'Pack pausado.');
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
      showToast(error.message || 'No se pudieron guardar los cambios.');
      return;
    }
    await loadCampusData();
    showToast('Cambios guardados correctamente.');
  };

  const handleUpdateStudentProfile = async (studentId, { level, teacher_notes }) => {
    const { error } = await supabase
      .from('profiles')
      .update({
        level,
        teacher_notes: teacher_notes.trim(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', studentId);

    if (error) {
      showToast(error.message || 'No se pudo guardar la ficha del alumno.');
      return;
    }
    await loadCampusData();
    showToast('Ficha del alumno actualizada.');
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

  const publicClasses = classes.filter((c) => c.is_active);
  const publicPacks = packs.filter((p) => p.is_active);
  const activeBookingsCount = bookings.filter((b) => b.status !== 'Cancelada').length;
  const teacherNameDisplay = settings?.teacher_name || TEACHER_PROFILE.name;
  const displayName = profile?.full_name || user?.email || '';
  const avatarUrl = user?.user_metadata?.avatar_url || profile?.avatar_url || '';
  const userInitials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('') || 'U';

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="container topbar-inner">
          <Link to="/" className="brand">
            <div className="brand-mark">
              <GraduationCap size={19} />
            </div>
            <span>SpeakFlow</span>
          </Link>

          <nav className="topbar-nav" aria-label="Navegación principal">
            <NavLink
              to="/"
              end
              className={({ isActive }) => `topbar-link ${isActive ? 'active' : ''}`}
            >
              <BookOpen size={15} />
              Programas
            </NavLink>
            <NavLink
              to="/mis-clases"
              className={({ isActive }) => `topbar-link ${isActive ? 'active' : ''}`}
            >
              <Calendar size={15} />
              Mis Clases
              {activeBookingsCount > 0 && (
                <span className="topbar-count">{activeBookingsCount}</span>
              )}
            </NavLink>
            {isTeacher && (
              <NavLink
                to="/profesor"
                className={({ isActive }) => `topbar-link ${isActive ? 'active' : ''}`}
              >
                <LayoutDashboard size={15} />
                Panel Profesora
              </NavLink>
            )}
          </nav>

          <div className="role-switch">
            {user ? (
              <div className="user-pill">
                <div className="user-avatar" aria-hidden="true">
                  {avatarUrl ? <img src={avatarUrl} alt="" /> : userInitials}
                </div>
                <span style={{ fontSize: '0.86rem', color: 'var(--ink)', fontWeight: 600 }}>
                  {displayName}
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
        <div className={`container ${isTeacherRoute ? 'container-wide' : ''}`}>
          <Routes>
            <Route
              path="/"
              element={
                <StudentView
                  mode="catalog"
                  classes={publicClasses}
                  packs={publicPacks}
                  studentPacks={studentPacks}
                  rules={rules}
                  exceptions={exceptions}
                  busyIntervals={busyIntervals}
                  settings={settings}
                  bookings={bookings}
                  currency={currency}
                  onChangeCurrency={setCurrency}
                  loadingData={loadingData}
                  onOpenBooking={(cls, preselectedStartAt = '') => {
                    setRescheduleBooking(null);
                    setInitialBookingStartAt(preselectedStartAt);
                    setBookingClass(cls);
                  }}
                  onOpenPack={setSelectedPack}
                  onOpenReschedule={handleOpenReschedule}
                  onCancelBooking={handleCancelBooking}
                  onAttachBookingProof={handleAttachBookingProof}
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
                    classes={publicClasses}
                    packs={publicPacks}
                    studentPacks={studentPacks}
                    rules={rules}
                    exceptions={exceptions}
                    busyIntervals={busyIntervals}
                    settings={settings}
                    bookings={bookings}
                    currency={currency}
                    onChangeCurrency={setCurrency}
                    loadingData={loadingData}
                    onOpenBooking={(cls, preselectedStartAt = '') => {
                      setRescheduleBooking(null);
                      setInitialBookingStartAt(preselectedStartAt);
                      setBookingClass(cls);
                    }}
                    onOpenPack={setSelectedPack}
                    onOpenReschedule={handleOpenReschedule}
                    onCancelBooking={handleCancelBooking}
                    onAttachBookingProof={handleAttachBookingProof}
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
                    packs={packs}
                    studentPacks={studentPacks}
                    rules={rules}
                    exceptions={exceptions}
                    settings={settings}
                    bookings={bookings}
                    students={students}
                    onAddClass={handleAddClass}
                    onUpdateClass={handleUpdateClass}
                    onToggleClassActive={handleToggleClassActive}
                    onAddPack={handleAddPack}
                    onTogglePackActive={handleTogglePackActive}
                    onUpdateStudentPackStatus={handleUpdateStudentPackStatus}
                    onAddRule={handleAddRule}
                    onToggleRule={handleToggleRule}
                    onDeleteRule={handleDeleteRule}
                    onAddException={handleAddException}
                    onDeleteException={handleDeleteException}
                    onUpdateSettings={handleUpdateSettings}
                    onOpenReschedule={handleOpenReschedule}
                    onUpdateBookingLink={handleUpdateBookingLink}
                    onUpdateBookingStatus={handleUpdateBookingStatus}
                    onUpdateBookingPaymentStatus={handleUpdateBookingPaymentStatus}
                    onUpdateBookingFeedback={handleUpdateBookingFeedback}
                    onAddMaterial={handleAddMaterial}
                    onDeleteMaterial={handleDeleteMaterial}
                    onUpdateStudentProfile={handleUpdateStudentProfile}
                    onNotify={showToast}
                  />
                </ProtectedRoute>
              }
            />
            <Route
              path="/aula/:bookingId"
              element={
                <ProtectedRoute>
                  <ClassroomPage bookings={bookings} />
                </ProtectedRoute>
              }
            />
            <Route path="/login" element={<LoginPage onNotify={showToast} />} />
            <Route path="/terminos" element={<LegalPage type="terminos" />} />
            <Route path="/privacidad" element={<LegalPage type="privacidad" />} />
            <Route path="/politica-cancelacion" element={<LegalPage type="cancelacion" />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </main>

      <footer className="footer">
        <div className="container footer-inner">
          <div className="footer-brand">
            <strong>SpeakFlow</strong> · Clases de inglés online con {teacherNameDisplay} · © {CURRENT_YEAR}
          </div>

          <nav className="footer-links" aria-label="Enlaces legales y de navegación">
            <Link to="/">Programas</Link>
            <Link to="/mis-clases">Mis Clases</Link>
            <Link to="/terminos">Términos</Link>
            <Link to="/privacidad">Privacidad</Link>
            <Link to="/politica-cancelacion">Cancelaciones</Link>
          </nav>

          <div className="footer-credit">
            Desarrollado por{' '}
            <a
              href="https://waveframe.com.ar/"
              target="_blank"
              rel="noopener noreferrer"
              className="agency-link"
            >
              WaveFrame Studio
            </a>
          </div>
        </div>
      </footer>

      <AnimatePresence>
        {bookingClass && (
          <BookingModal
            classItem={bookingClass}
            rules={rules}
            exceptions={exceptions}
            busyIntervals={busyIntervals}
            settings={settings}
            studentPacks={studentPacks}
            rescheduleBooking={rescheduleBooking}
            initialStartAt={initialBookingStartAt}
            defaultCurrency={currency}
            onClose={() => {
              setBookingClass(null);
              setRescheduleBooking(null);
              setInitialBookingStartAt('');
            }}
            onConfirm={handleConfirmBooking}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {selectedPack && (
          <PackModal
            pack={selectedPack}
            settings={settings}
            defaultCurrency={currency}
            onClose={() => setSelectedPack(null)}
            onConfirm={handleConfirmPack}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {toast && (
          <motion.div
            className="toast"
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ duration: 0.18 }}
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
