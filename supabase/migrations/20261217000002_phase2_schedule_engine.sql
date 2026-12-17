-- ============================================================================
-- Delfi's Campus — Fase 2: Agenda Recurrente, Excepciones, Cupos y Reprogramación
-- Ejecutar completo en el SQL Editor de Supabase
-- ============================================================================

-- 1. Configuración general de agenda de la profesora (fila única)
CREATE TABLE IF NOT EXISTS public.teacher_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  timezone text NOT NULL DEFAULT 'America/Argentina/Buenos_Aires',
  min_booking_notice_hours integer NOT NULL DEFAULT 2 CHECK (min_booking_notice_hours BETWEEN 0 AND 168),
  min_cancel_notice_hours integer NOT NULL DEFAULT 24 CHECK (min_cancel_notice_hours BETWEEN 0 AND 168),
  booking_horizon_days integer NOT NULL DEFAULT 21 CHECK (booking_horizon_days BETWEEN 1 AND 90),
  slot_interval_min integer NOT NULL DEFAULT 60 CHECK (slot_interval_min IN (30, 45, 60)),
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.teacher_settings (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

-- 2. Reglas de disponibilidad semanal recurrente
CREATE TABLE IF NOT EXISTS public.availability_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  day_of_week integer NOT NULL CHECK (day_of_week BETWEEN 0 AND 6), -- 0=Dom, 1=Lun ... 6=Sáb
  start_time time NOT NULL,
  end_time time NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_rule_time_order CHECK (end_time > start_time)
);

CREATE INDEX IF NOT EXISTS idx_availability_rules_day ON public.availability_rules (day_of_week, is_active);

-- 3. Bloqueos y excepciones (feriados, vacaciones, ausencias puntuales)
CREATE TABLE IF NOT EXISTS public.availability_exceptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  exception_date date NOT NULL,
  start_time time,
  end_time time,
  reason text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_exception_times CHECK (
    (start_time IS NULL AND end_time IS NULL)
    OR (start_time IS NOT NULL AND end_time IS NOT NULL AND end_time > start_time)
  )
);

CREATE INDEX IF NOT EXISTS idx_availability_exceptions_date ON public.availability_exceptions (exception_date);

-- 4. RLS para las nuevas tablas
ALTER TABLE public.teacher_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.availability_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.availability_exceptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "teacher_settings_select_public" ON public.teacher_settings;
CREATE POLICY "teacher_settings_select_public" ON public.teacher_settings
  FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "teacher_settings_teacher_write" ON public.teacher_settings;
CREATE POLICY "teacher_settings_teacher_write" ON public.teacher_settings
  FOR ALL TO authenticated
  USING (private.is_teacher())
  WITH CHECK (private.is_teacher());

DROP POLICY IF EXISTS "availability_rules_select_public" ON public.availability_rules;
CREATE POLICY "availability_rules_select_public" ON public.availability_rules
  FOR SELECT TO anon, authenticated
  USING (is_active = true OR private.is_teacher());

DROP POLICY IF EXISTS "availability_rules_teacher_write" ON public.availability_rules;
CREATE POLICY "availability_rules_teacher_write" ON public.availability_rules
  FOR ALL TO authenticated
  USING (private.is_teacher())
  WITH CHECK (private.is_teacher());

DROP POLICY IF EXISTS "availability_exceptions_select_public" ON public.availability_exceptions;
CREATE POLICY "availability_exceptions_select_public" ON public.availability_exceptions
  FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "availability_exceptions_teacher_write" ON public.availability_exceptions;
CREATE POLICY "availability_exceptions_teacher_write" ON public.availability_exceptions
  FOR ALL TO authenticated
  USING (private.is_teacher())
  WITH CHECK (private.is_teacher());

-- 5. Reserva atómica basada en agenda recurrente + validación de solapamientos y cupos
CREATE OR REPLACE FUNCTION public.book_recurring_slot(
  p_class_id uuid,
  p_start_at timestamptz,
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
  v_settings public.teacher_settings;
  v_end_at timestamptz;
  v_overlap_count integer;
  v_same_group_count integer;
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

  SELECT * INTO v_settings FROM public.teacher_settings WHERE id = 1;
  IF p_start_at < now() + make_interval(hours => COALESCE(v_settings.min_booking_notice_hours, 2)) THEN
    RAISE EXCEPTION 'Debes reservar con al menos % horas de anticipación.', COALESCE(v_settings.min_booking_notice_hours, 2);
  END IF;

  v_end_at := p_start_at + make_interval(mins => v_class.duration_min);

  -- Bloqueo transaccional por rango horario para evitar condiciones de carrera
  PERFORM pg_advisory_xact_lock(hashtext(to_char(p_start_at AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI')));

  -- Verificar reservas activas que se solapen con [p_start_at, v_end_at)
  SELECT COUNT(*) INTO v_overlap_count
  FROM public.bookings b
  WHERE b.status <> 'Cancelada'
    AND b.start_at < v_end_at
    AND (b.start_at + make_interval(mins => b.duration_min)) > p_start_at
    AND NOT (v_class.modality = 'Grupal Online' AND b.class_id = v_class.id AND b.start_at = p_start_at);

  IF v_overlap_count > 0 THEN
    RAISE EXCEPTION 'Ese horario ya fue ocupado por otra clase.';
  END IF;

  IF v_class.modality = 'Grupal Online' THEN
    SELECT COUNT(*) INTO v_same_group_count
    FROM public.bookings b
    WHERE b.status <> 'Cancelada'
      AND b.class_id = v_class.id
      AND b.start_at = p_start_at;

    IF v_same_group_count >= v_class.capacity THEN
      RAISE EXCEPTION 'Este grupo ya completó su cupo máximo.';
    END IF;
  END IF;

  -- Evitar que el mismo alumno reserve dos veces el mismo horario
  IF EXISTS (
    SELECT 1 FROM public.bookings b
    WHERE b.student_id = v_user_id
      AND b.status <> 'Cancelada'
      AND b.start_at < v_end_at
      AND (b.start_at + make_interval(mins => b.duration_min)) > p_start_at
  ) THEN
    RAISE EXCEPTION 'Ya tienes otra clase reservada en ese horario.';
  END IF;

  v_price := CASE WHEN p_currency = 'ARS' THEN v_class.price_ars ELSE v_class.price_usd END;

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
    NULL,
    v_user_id,
    v_class.title,
    v_class.level,
    v_class.duration_min,
    v_price,
    p_currency,
    p_start_at,
    v_class.platform,
    v_class.default_link,
    'Confirmada',
    COALESCE(p_student_notes, '')
  )
  RETURNING * INTO v_booking;

  RETURN v_booking;
END;
$$;

-- 6. Reprogramación atómica con ventana mínima de anticipación
CREATE OR REPLACE FUNCTION public.reschedule_booking(
  p_booking_id uuid,
  p_new_start_at timestamptz
)
RETURNS public.bookings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_is_teacher boolean := private.is_teacher();
  v_booking public.bookings;
  v_class public.classes;
  v_settings public.teacher_settings;
  v_new_end_at timestamptz;
  v_overlap_count integer;
  v_same_group_count integer;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'No autorizado.';
  END IF;

  SELECT * INTO v_booking FROM public.bookings WHERE id = p_booking_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Reserva no encontrada.';
  END IF;

  IF v_booking.student_id <> v_user_id AND NOT v_is_teacher THEN
    RAISE EXCEPTION 'No tienes permiso para reprogramar esta reserva.';
  END IF;

  IF v_booking.status = 'Cancelada' OR v_booking.status = 'Completada' THEN
    RAISE EXCEPTION 'No se puede reprogramar una clase en estado %.', v_booking.status;
  END IF;

  SELECT * INTO v_settings FROM public.teacher_settings WHERE id = 1;

  IF NOT v_is_teacher AND v_booking.start_at < now() + make_interval(hours => COALESCE(v_settings.min_cancel_notice_hours, 24)) THEN
    RAISE EXCEPTION 'Las reprogramaciones requieren al menos % horas de anticipación.', COALESCE(v_settings.min_cancel_notice_hours, 24);
  END IF;

  IF p_new_start_at < now() + make_interval(hours => COALESCE(v_settings.min_booking_notice_hours, 2)) THEN
    RAISE EXCEPTION 'El nuevo horario debe tener al menos % horas de anticipación.', COALESCE(v_settings.min_booking_notice_hours, 2);
  END IF;

  SELECT * INTO v_class FROM public.classes WHERE id = v_booking.class_id;
  v_new_end_at := p_new_start_at + make_interval(mins => v_booking.duration_min);

  PERFORM pg_advisory_xact_lock(hashtext(to_char(p_new_start_at AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI')));

  SELECT COUNT(*) INTO v_overlap_count
  FROM public.bookings b
  WHERE b.id <> p_booking_id
    AND b.status <> 'Cancelada'
    AND b.start_at < v_new_end_at
    AND (b.start_at + make_interval(mins => b.duration_min)) > p_new_start_at
    AND NOT (v_class.modality = 'Grupal Online' AND b.class_id = v_class.id AND b.start_at = p_new_start_at);

  IF v_overlap_count > 0 THEN
    RAISE EXCEPTION 'El nuevo horario ya está ocupado.';
  END IF;

  IF v_class.modality = 'Grupal Online' THEN
    SELECT COUNT(*) INTO v_same_group_count
    FROM public.bookings b
    WHERE b.id <> p_booking_id
      AND b.status <> 'Cancelada'
      AND b.class_id = v_class.id
      AND b.start_at = p_new_start_at;

    IF v_same_group_count >= v_class.capacity THEN
      RAISE EXCEPTION 'El grupo en el nuevo horario ya está completo.';
    END IF;
  END IF;

  UPDATE public.bookings
  SET start_at = p_new_start_at, updated_at = now()
  WHERE id = p_booking_id
  RETURNING * INTO v_booking;

  RETURN v_booking;
END;
$$;

-- 7. Actualizar cancel_booking para respetar ventana mínima de cancelación del alumno
CREATE OR REPLACE FUNCTION public.cancel_booking(p_booking_id uuid)
RETURNS public.bookings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_is_teacher boolean := private.is_teacher();
  v_booking public.bookings;
  v_settings public.teacher_settings;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'No autorizado.';
  END IF;

  SELECT * INTO v_booking FROM public.bookings WHERE id = p_booking_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Reserva no encontrada.';
  END IF;

  IF v_booking.student_id <> v_user_id AND NOT v_is_teacher THEN
    RAISE EXCEPTION 'No tienes permiso para cancelar esta reserva.';
  END IF;

  IF v_booking.status = 'Cancelada' THEN
    RETURN v_booking;
  END IF;

  SELECT * INTO v_settings FROM public.teacher_settings WHERE id = 1;
  IF NOT v_is_teacher AND v_booking.start_at < now() + make_interval(hours => COALESCE(v_settings.min_cancel_notice_hours, 24)) THEN
    RAISE EXCEPTION 'Para cancelar sin cargo se requieren al menos % horas de anticipación.', COALESCE(v_settings.min_cancel_notice_hours, 24);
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

-- 8. RPC público (sin PII) para consultar bloques ocupados y calcular cupos en vivo
CREATE OR REPLACE FUNCTION public.get_busy_intervals(
  p_from timestamptz,
  p_to timestamptz
)
RETURNS TABLE (
  class_id uuid,
  start_at timestamptz,
  duration_min integer
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT b.class_id, b.start_at, b.duration_min
  FROM public.bookings b
  WHERE b.status <> 'Cancelada'
    AND b.start_at >= p_from - interval '4 hours'
    AND b.start_at <= p_to;
$$;

-- 9. Reglas semanales iniciales de ejemplo (Lun a Vie: 09:00-12:00 y 15:00-19:00)
INSERT INTO public.availability_rules (day_of_week, start_time, end_time)
SELECT d, t.start_t, t.end_t
FROM generate_series(1, 5) AS d
CROSS JOIN (
  VALUES ('09:00'::time, '12:00'::time), ('15:00'::time, '19:00'::time)
) AS t(start_t, end_t)
WHERE NOT EXISTS (SELECT 1 FROM public.availability_rules);
