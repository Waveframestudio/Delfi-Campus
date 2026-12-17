-- ============================================================================
-- Delfi's Campus — Fase 3: Materiales, Feedback, Tareas, CRM y Perfil Público
-- Ejecutar completo en el SQL Editor de Supabase
-- ============================================================================

-- 1. Agregar campo de tarea (homework) a bookings
ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS homework text NOT NULL DEFAULT '';

-- 2. Agregar datos públicos del perfil docente en teacher_settings (sin PII)
ALTER TABLE public.teacher_settings
  ADD COLUMN IF NOT EXISTS teacher_name text NOT NULL DEFAULT 'Delfina',
  ADD COLUMN IF NOT EXISTS teacher_initials text NOT NULL DEFAULT 'DC',
  ADD COLUMN IF NOT EXISTS teacher_headline text NOT NULL DEFAULT 'Profesora de Inglés certificada (TEFL)',
  ADD COLUMN IF NOT EXISTS teacher_bio text NOT NULL DEFAULT 'Clases dinámicas y 100% enfocadas en que hables con confianza desde la primera sesión. Enfoque práctico para viajes, trabajo y exámenes.',
  ADD COLUMN IF NOT EXISTS teacher_experience text NOT NULL DEFAULT '+6 años de experiencia',
  ADD COLUMN IF NOT EXISTS teacher_platform_note text NOT NULL DEFAULT 'Clases en vivo por Google Meet o Zoom';

-- 3. Tabla de materiales por clase reservada
CREATE TABLE IF NOT EXISTS public.class_materials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  title text NOT NULL,
  url text NOT NULL,
  material_type text NOT NULL DEFAULT 'link' CHECK (material_type IN ('link', 'pdf', 'video', 'doc')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_class_materials_booking ON public.class_materials (booking_id);

ALTER TABLE public.class_materials ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "class_materials_select_own_or_teacher" ON public.class_materials;
CREATE POLICY "class_materials_select_own_or_teacher" ON public.class_materials
  FOR SELECT TO authenticated
  USING (
    private.is_teacher()
    OR EXISTS (
      SELECT 1 FROM public.bookings b
      WHERE b.id = booking_id AND b.student_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "class_materials_teacher_write" ON public.class_materials;
CREATE POLICY "class_materials_teacher_write" ON public.class_materials
  FOR ALL TO authenticated
  USING (private.is_teacher())
  WITH CHECK (private.is_teacher());

-- 4. Permitir a la profesora actualizar nivel CEFR y notas de alumnos en profiles
DROP POLICY IF EXISTS "profiles_teacher_update" ON public.profiles;
CREATE POLICY "profiles_teacher_update" ON public.profiles
  FOR UPDATE TO authenticated
  USING (private.is_teacher())
  WITH CHECK (private.is_teacher());
