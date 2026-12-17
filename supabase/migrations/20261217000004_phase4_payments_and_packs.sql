-- ============================================================================
-- Delfi's Campus — Fase 4: Pagos (MercadoPago, PayPal, Transferencia),
-- Comprobantes en Storage, Packs de Clases y Métricas Reales
-- Ejecutar completo en el SQL Editor de Supabase
-- ============================================================================

-- 1. Datos de cobro en teacher_settings
ALTER TABLE public.teacher_settings
  ADD COLUMN IF NOT EXISTS bank_alias text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS bank_cbu text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS bank_holder text NOT NULL DEFAULT 'Delfina',
  ADD COLUMN IF NOT EXISTS bank_name text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS mercadopago_link text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS paypal_link text NOT NULL DEFAULT '';

-- 2. Catálogo de packs de clases
CREATE TABLE IF NOT EXISTS public.class_packs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  credits_count integer NOT NULL CHECK (credits_count >= 2),
  price_usd numeric(10, 2) NOT NULL CHECK (price_usd >= 0),
  price_ars numeric(12, 2) NOT NULL CHECK (price_ars >= 0),
  discount_label text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Packs comprados por alumnos (saldo de créditos)
CREATE TABLE IF NOT EXISTS public.student_packs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  pack_id uuid REFERENCES public.class_packs(id) ON DELETE SET NULL,
  pack_name text NOT NULL,
  credits_total integer NOT NULL CHECK (credits_total >= 1),
  credits_remaining integer NOT NULL CHECK (credits_remaining >= 0),
  price_amount numeric(12, 2) NOT NULL,
  currency text NOT NULL DEFAULT 'USD' CHECK (currency IN ('USD', 'ARS')),
  payment_method text NOT NULL CHECK (payment_method IN ('MercadoPago', 'PayPal', 'Transferencia')),
  payment_status text NOT NULL DEFAULT 'En revisión' CHECK (payment_status IN ('Pendiente', 'En revisión', 'Pagada', 'Rechazada')),
  proof_path text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_student_packs_student ON public.student_packs (student_id);

-- 4. Columnas de comprobante y pack usado en bookings
ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS proof_path text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS student_pack_id uuid REFERENCES public.student_packs(id) ON DELETE SET NULL;

-- 5. RLS para class_packs y student_packs
ALTER TABLE public.class_packs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_packs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "class_packs_select_public" ON public.class_packs;
CREATE POLICY "class_packs_select_public" ON public.class_packs
  FOR SELECT TO anon, authenticated
  USING (is_active = true OR private.is_teacher());

DROP POLICY IF EXISTS "class_packs_teacher_write" ON public.class_packs;
CREATE POLICY "class_packs_teacher_write" ON public.class_packs
  FOR ALL TO authenticated
  USING (private.is_teacher())
  WITH CHECK (private.is_teacher());

DROP POLICY IF EXISTS "student_packs_select_own_or_teacher" ON public.student_packs;
CREATE POLICY "student_packs_select_own_or_teacher" ON public.student_packs
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = student_id OR private.is_teacher());

DROP POLICY IF EXISTS "student_packs_teacher_update" ON public.student_packs;
CREATE POLICY "student_packs_teacher_update" ON public.student_packs
  FOR UPDATE TO authenticated
  USING (private.is_teacher())
  WITH CHECK (private.is_teacher());

-- Permitir al alumno adjuntar comprobante en sus reservas pendientes
DROP POLICY IF EXISTS "bookings_student_upload_proof" ON public.bookings;
CREATE POLICY "bookings_student_upload_proof" ON public.bookings
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = student_id AND payment_status IN ('Pendiente', 'En revisión'))
  WITH CHECK ((SELECT auth.uid()) = student_id AND payment_status IN ('Pendiente', 'En revisión'));

-- 6. Bucket privado de Storage para comprobantes de pago
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'payment-proofs',
  'payment-proofs',
  false,
  5242880, -- 5 MB máx
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "proofs_student_insert" ON storage.objects;
CREATE POLICY "proofs_student_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'payment-proofs'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

DROP POLICY IF EXISTS "proofs_student_or_teacher_select" ON storage.objects;
CREATE POLICY "proofs_student_or_teacher_select" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'payment-proofs'
    AND (
      (storage.foldername(name))[1] = (SELECT auth.uid())::text
      OR private.is_teacher()
    )
  );

DROP POLICY IF EXISTS "proofs_student_update" ON storage.objects;
CREATE POLICY "proofs_student_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'payment-proofs'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  )
  WITH CHECK (
    bucket_id = 'payment-proofs'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

-- 7. RPC para solicitar compra de un pack
CREATE OR REPLACE FUNCTION public.request_pack_purchase(
  p_pack_id uuid,
  p_currency text DEFAULT 'USD',
  p_payment_method text DEFAULT 'Transferencia',
  p_proof_path text DEFAULT ''
)
RETURNS public.student_packs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_pack public.class_packs;
  v_price numeric(12, 2);
  v_status text;
  v_row public.student_packs;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Debes iniciar sesión para adquirir un pack.';
  END IF;

  SELECT * INTO v_pack FROM public.class_packs WHERE id = p_pack_id AND is_active = true;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'El pack seleccionado no está disponible.';
  END IF;

  v_price := CASE WHEN p_currency = 'ARS' THEN v_pack.price_ars ELSE v_pack.price_usd END;
  v_status := CASE WHEN COALESCE(p_proof_path, '') <> '' THEN 'En revisión' ELSE 'Pendiente' END;

  INSERT INTO public.student_packs (
    student_id,
    pack_id,
    pack_name,
    credits_total,
    credits_remaining,
    price_amount,
    currency,
    payment_method,
    payment_status,
    proof_path
  ) VALUES (
    v_user_id,
    v_pack.id,
    v_pack.name,
    v_pack.credits_count,
    v_pack.credits_count,
    v_price,
    p_currency,
    p_payment_method,
    v_status,
    COALESCE(p_proof_path, '')
  )
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;

-- 8. Actualizar book_recurring_slot con método de pago, comprobante o crédito de pack
CREATE OR REPLACE FUNCTION public.book_recurring_slot(
  p_class_id uuid,
  p_start_at timestamptz,
  p_currency text DEFAULT 'USD',
  p_student_notes text DEFAULT '',
  p_payment_method text DEFAULT 'Transferencia',
  p_proof_path text DEFAULT '',
  p_student_pack_id uuid DEFAULT NULL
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
  v_pack public.student_packs;
  v_end_at timestamptz;
  v_overlap_count integer;
  v_same_group_count integer;
  v_price numeric(12, 2);
  v_pay_method text;
  v_pay_status text;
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

  PERFORM pg_advisory_xact_lock(hashtext(to_char(p_start_at AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI')));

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

  IF EXISTS (
    SELECT 1 FROM public.bookings b
    WHERE b.student_id = v_user_id
      AND b.status <> 'Cancelada'
      AND b.start_at < v_end_at
      AND (b.start_at + make_interval(mins => b.duration_min)) > p_start_at
  ) THEN
    RAISE EXCEPTION 'Ya tienes otra clase reservada en ese horario.';
  END IF;

  IF p_student_pack_id IS NOT NULL THEN
    SELECT * INTO v_pack
    FROM public.student_packs
    WHERE id = p_student_pack_id
      AND student_id = v_user_id
      AND payment_status = 'Pagada'
      AND credits_remaining > 0
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'El pack seleccionado no tiene créditos disponibles o aún está pendiente de aprobación.';
    END IF;

    UPDATE public.student_packs
    SET credits_remaining = credits_remaining - 1, updated_at = now()
    WHERE id = v_pack.id;

    v_price := 0;
    v_pay_method := 'Pack';
    v_pay_status := 'Pagada';
  ELSE
    v_price := CASE WHEN p_currency = 'ARS' THEN v_class.price_ars ELSE v_class.price_usd END;
    v_pay_method := COALESCE(NULLIF(p_payment_method, ''), 'Transferencia');
    v_pay_status := CASE WHEN COALESCE(p_proof_path, '') <> '' THEN 'En revisión' ELSE 'Pendiente' END;
  END IF;

  INSERT INTO public.bookings (
    class_id,
    slot_id,
    student_id,
    class_title,
    level,
    duration_min,
    price_amount,
    currency,
    payment_method,
    payment_status,
    proof_path,
    student_pack_id,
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
    v_pay_method,
    v_pay_status,
    COALESCE(p_proof_path, ''),
    p_student_pack_id,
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

-- 9. Actualizar cancel_booking para devolver crédito si la clase usó un pack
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

  IF v_booking.student_pack_id IS NOT NULL THEN
    UPDATE public.student_packs
    SET credits_remaining = credits_remaining + 1, updated_at = now()
    WHERE id = v_booking.student_pack_id;
  END IF;

  RETURN v_booking;
END;
$$;

-- 10. Packs iniciales de ejemplo
INSERT INTO public.class_packs (name, credits_count, price_usd, price_ars, discount_label, description)
SELECT name, credits_count, price_usd, price_ars, discount_label, description
FROM (
  VALUES
    ('Pack 4 Clases', 4, 54, 65000, '10% OFF', 'Ideal para mantener constancia semanal (1 clase por semana durante un mes).'),
    ('Pack 8 Clases', 8, 102, 122000, '15% OFF', 'Plan intensivo de 2 clases por semana con el mejor valor por hora.')
) AS v(name, credits_count, price_usd, price_ars, discount_label, description)
WHERE NOT EXISTS (SELECT 1 FROM public.class_packs);
