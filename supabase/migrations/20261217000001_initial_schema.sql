-- ============================================================================
-- Delfi's Campus — Esquema Inicial (Fase 1)
-- Ejecutar completo en el SQL Editor de Supabase
-- ============================================================================

-- 1. Esquema privado para helpers de seguridad (no expuesto por PostgREST)
CREATE SCHEMA IF NOT EXISTS private;

-- 2. Tabla de perfiles (alumnos y profesora)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'teacher')),
  full_name text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  timezone text NOT NULL DEFAULT 'America/Argentina/Buenos_Aires',
  level text,
  headline text DEFAULT 'Profesora de Inglés certificada (TEFL)',
  bio text DEFAULT '',
  experience text DEFAULT '+6 años de experiencia',
  platform_note text DEFAULT 'Clases en vivo por Google Meet o Zoom',
  teacher_notes text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Helper seguro para verificar rol de profesora sin recursión RLS
CREATE OR REPLACE FUNCTION private.is_teacher()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = (SELECT auth.uid())
      AND role = 'teacher'
  );
$$;

-- Trigger para crear perfil automáticamente al registrarse un usuario
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', split_part(COALESCE(NEW.email, ''), '@', 1)),
    'student'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 3. Tabla de catálogo de clases
CREATE TABLE IF NOT EXISTS public.classes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  level text NOT NULL DEFAULT 'B1 - B2',
  category text NOT NULL DEFAULT 'Conversación',
  duration_min integer NOT NULL DEFAULT 50 CHECK (duration_min BETWEEN 15 AND 240),
  price_usd numeric(10, 2) NOT NULL DEFAULT 15 CHECK (price_usd >= 0),
  price_ars numeric(12, 2) NOT NULL DEFAULT 18000 CHECK (price_ars >= 0),
  modality text NOT NULL DEFAULT '1:1 Online' CHECK (modality IN ('1:1 Online', 'Grupal Online')),
  capacity integer NOT NULL DEFAULT 1 CHECK (capacity BETWEEN 1 AND 20),
  platform text NOT NULL DEFAULT 'Google Meet' CHECK (platform IN ('Google Meet', 'Zoom')),
  default_link text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_classes_active ON public.classes (is_active);

-- 4. Tabla de horarios disponibles (slots)
CREATE TABLE IF NOT EXISTS public.slots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  start_at timestamptz NOT NULL,
  duration_min integer NOT NULL DEFAULT 60 CHECK (duration_min BETWEEN 15 AND 240),
  capacity integer NOT NULL DEFAULT 1 CHECK (capacity BETWEEN 1 AND 20),
  booked_count integer NOT NULL DEFAULT 0 CHECK (booked_count >= 0),
  is_blocked boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_slots_start_at ON public.slots (start_at);

-- 5. Tabla de reservas
CREATE TABLE IF NOT EXISTS public.bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE RESTRICT,
  slot_id uuid REFERENCES public.slots(id) ON DELETE SET NULL,
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  class_title text NOT NULL,
  level text NOT NULL,
  duration_min integer NOT NULL,
  price_amount numeric(12, 2) NOT NULL,
  currency text NOT NULL DEFAULT 'USD' CHECK (currency IN ('USD', 'ARS')),
  payment_method text NOT NULL DEFAULT 'Pendiente' CHECK (payment_method IN ('Pendiente', 'MercadoPago', 'PayPal', 'Transferencia', 'Pack')),
  payment_status text NOT NULL DEFAULT 'Pendiente' CHECK (payment_status IN ('Pendiente', 'En revisión', 'Pagada', 'Reembolsada')),
  start_at timestamptz NOT NULL,
  platform text NOT NULL,
  meeting_link text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'Confirmada' CHECK (status IN ('Confirmada', 'Pendiente', 'Completada', 'No asistió', 'Cancelada')),
  student_notes text NOT NULL DEFAULT '',
  teacher_feedback text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_bookings_student_id ON public.bookings (student_id);
CREATE INDEX IF NOT EXISTS idx_bookings_start_at ON public.bookings (start_at);

-- 6. Funciones RPC atómicas para reservar y cancelar sin condiciones de carrera
CREATE OR REPLACE FUNCTION public.book_class_slot(
  p_class_id uuid,
  p_slot_id uuid,
  p_currency text DEFAULT 'USD',
  p_student_notes text DEFAULT ''
)
RETURNS public.bookings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_class public.classes;
  v_slot public.slots;
  v_price numeric(12, 2);
  v_booking public.bookings;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Debes iniciar sesión para reservar una clase.';
  END IF;

  SELECT * INTO v_class FROM public.classes WHERE id = p_class_id AND is_active = true;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'La clase seleccionada no está disponible.';
  END IF;

  SELECT * INTO v_slot FROM public.slots WHERE id = p_slot_id FOR UPDATE;
  IF NOT FOUND OR v_slot.is_blocked OR v_slot.start_at <= now() THEN
    RAISE EXCEPTION 'El horario seleccionado ya no está disponible.';
  END IF;

  IF v_slot.booked_count >= LEAST(v_slot.capacity, v_class.capacity) THEN
    RAISE EXCEPTION 'Este horario ya completó su cupo.';
  END IF;

  v_price := CASE WHEN p_currency = 'ARS' THEN v_class.price_ars ELSE v_class.price_usd END;

  UPDATE public.slots
  SET booked_count = booked_count + 1
  WHERE id = v_slot.id;

  INSERT INTO public.bookings (
    class_id,
    slot_id,
    student_id,
    class_title,
    level,
    duration_min,
    price_amount,
    currency,
    start_at,
    platform,
    meeting_link,
    status,
    student_notes
  ) VALUES (
    v_class.id,
    v_slot.id,
    v_user_id,
    v_class.title,
    v_class.level,
    v_class.duration_min,
    v_price,
    p_currency,
    v_slot.start_at,
    v_class.platform,
    v_class.default_link,
    'Confirmada',
    COALESCE(p_student_notes, '')
  )
  RETURNING * INTO v_booking;

  RETURN v_booking;
END;
$$;

CREATE OR REPLACE FUNCTION public.cancel_booking(p_booking_id uuid)
RETURNS public.bookings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_booking public.bookings;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'No autorizado.';
  END IF;

  SELECT * INTO v_booking FROM public.bookings WHERE id = p_booking_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Reserva no encontrada.';
  END IF;

  IF v_booking.student_id <> v_user_id AND NOT private.is_teacher() THEN
    RAISE EXCEPTION 'No tienes permiso para cancelar esta reserva.';
  END IF;

  IF v_booking.status = 'Cancelada' THEN
    RETURN v_booking;
  END IF;

  UPDATE public.bookings
  SET status = 'Cancelada', updated_at = now()
  WHERE id = p_booking_id
  RETURNING * INTO v_booking;

  IF v_booking.slot_id IS NOT NULL THEN
    UPDATE public.slots
    SET booked_count = GREATEST(0, booked_count - 1)
    WHERE id = v_booking.slot_id;
  END IF;

  RETURN v_booking;
END;
$$;

-- 7. Row Level Security (RLS)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;

-- Policies: profiles
DROP POLICY IF EXISTS "profiles_select_own_or_teacher" ON public.profiles;
CREATE POLICY "profiles_select_own_or_teacher" ON public.profiles
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = id OR private.is_teacher());

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = id)
  WITH CHECK (
    (SELECT auth.uid()) = id
    AND role = (SELECT p.role FROM public.profiles p WHERE p.id = (SELECT auth.uid()))
  );

-- Policies: classes (catálogo público de clases activas; profesora gestiona todo)
DROP POLICY IF EXISTS "classes_select_public" ON public.classes;
CREATE POLICY "classes_select_public" ON public.classes
  FOR SELECT TO anon, authenticated
  USING (is_active = true OR private.is_teacher());

DROP POLICY IF EXISTS "classes_teacher_insert" ON public.classes;
CREATE POLICY "classes_teacher_insert" ON public.classes
  FOR INSERT TO authenticated
  WITH CHECK (private.is_teacher());

DROP POLICY IF EXISTS "classes_teacher_update" ON public.classes;
CREATE POLICY "classes_teacher_update" ON public.classes
  FOR UPDATE TO authenticated
  USING (private.is_teacher())
  WITH CHECK (private.is_teacher());

DROP POLICY IF EXISTS "classes_teacher_delete" ON public.classes;
CREATE POLICY "classes_teacher_delete" ON public.classes
  FOR DELETE TO authenticated
  USING (private.is_teacher());

-- Policies: slots (lectura pública de horarios futuros no bloqueados; profesora gestiona todo)
DROP POLICY IF EXISTS "slots_select_public" ON public.slots;
CREATE POLICY "slots_select_public" ON public.slots
  FOR SELECT TO anon, authenticated
  USING ((is_blocked = false AND start_at > now()) OR private.is_teacher());

DROP POLICY IF EXISTS "slots_teacher_insert" ON public.slots;
CREATE POLICY "slots_teacher_insert" ON public.slots
  FOR INSERT TO authenticated
  WITH CHECK (private.is_teacher());

DROP POLICY IF EXISTS "slots_teacher_update" ON public.slots;
CREATE POLICY "slots_teacher_update" ON public.slots
  FOR UPDATE TO authenticated
  USING (private.is_teacher())
  WITH CHECK (private.is_teacher());

DROP POLICY IF EXISTS "slots_teacher_delete" ON public.slots;
CREATE POLICY "slots_teacher_delete" ON public.slots
  FOR DELETE TO authenticated
  USING (private.is_teacher());

-- Policies: bookings (alumno solo ve sus reservas; profesora ve y gestiona todas)
DROP POLICY IF EXISTS "bookings_select_own_or_teacher" ON public.bookings;
CREATE POLICY "bookings_select_own_or_teacher" ON public.bookings
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = student_id OR private.is_teacher());

DROP POLICY IF EXISTS "bookings_teacher_update" ON public.bookings;
CREATE POLICY "bookings_teacher_update" ON public.bookings
  FOR UPDATE TO authenticated
  USING (private.is_teacher())
  WITH CHECK (private.is_teacher());

-- 8. Datos iniciales (catálogo y horarios de prueba)
INSERT INTO public.classes (title, level, category, duration_min, price_usd, price_ars, modality, capacity, platform, default_link, description)
VALUES
  ('Club de Conversación', 'B1 - B2', 'Conversación', 50, 15, 18000, '1:1 Online', 1, 'Google Meet', 'https://meet.google.com/abc-defg-hij', 'Practica fluidez, pronunciación y vocabulario real con temas actuales y feedback personalizado al final de cada clase.'),
  ('Inglés General desde Cero', 'A1 - A2', 'General', 60, 18, 22000, '1:1 Online', 1, 'Zoom', 'https://zoom.us/j/98765432100', 'Bases sólidas de gramática, comprensión auditiva y conversación cotidiana. Ideal si estás empezando o retomando.'),
  ('Business English & Entrevistas', 'B2 - C1', 'Business', 60, 24, 29000, '1:1 Online', 1, 'Google Meet', 'https://meet.google.com/biz-work-eng', 'Preparación para entrevistas laborales, presentaciones, reuniones internacionales y redacción profesional.'),
  ('Speaking Grupal (Máx. 4)', 'A2 - B1', 'Conversación', 60, 10, 12000, 'Grupal Online', 4, 'Zoom', 'https://zoom.us/j/12345678901', 'Sesiones grupales reducidas para soltarse hablando en un ambiente relajado, con dinámicas y juegos de rol.');

INSERT INTO public.slots (start_at, duration_min, capacity)
VALUES
  (date_trunc('day', now()) + interval '1 day 13 hours', 60, 1),
  (date_trunc('day', now()) + interval '1 day 19 hours', 60, 1),
  (date_trunc('day', now()) + interval '2 days 14 hours', 60, 1),
  (date_trunc('day', now()) + interval '2 days 21 hours 30 minutes', 60, 4),
  (date_trunc('day', now()) + interval '4 days 12 hours 30 minutes', 60, 1);
