-- ============================================================================
-- SpeakFlow — Fase 7: Aula Virtual Propia (Aula SpeakFlow vía Daily.co)
-- Ejecutar completo en el SQL Editor de Supabase
-- ============================================================================

-- 1. Permitir 'Aula SpeakFlow' como plataforma en classes
ALTER TABLE public.classes
  DROP CONSTRAINT IF EXISTS classes_platform_check;

ALTER TABLE public.classes
  ADD CONSTRAINT classes_platform_check
  CHECK (platform IN ('Aula SpeakFlow', 'Google Meet', 'Zoom'));

-- 2. Guardar identificador de sala privada en bookings
ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS room_name text NOT NULL DEFAULT '';
