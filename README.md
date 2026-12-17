# Delfi's Campus

Plataforma web integral de clases de inglés online (marca personal) construida con React 19, Vite 8 y Supabase.

## Funcionalidades Principales

- **Catálogo de clases y packs:** precios en **USD y ARS**, filtros por categoría, modalidad (1:1 y Grupal) y guía de niveles CEFR.
- **Agenda recurrente inteligente:** franjas semanales, bloqueos por feriados/vacaciones, conversión automática a la zona horaria del alumno y soporte de cupos grupales.
- **Campus del alumno (`/mis-clases`):** pestañas Próximas / Historial / Canceladas, enlace directo a Google Meet/Zoom, exportación a Google Calendar y `.ics`, feedback post-clase, tareas y materiales adjuntos.
- **Pagos y comprobantes:** soporte para **MercadoPago**, **PayPal**, **Transferencia bancaria** (con subida de comprobantes privados en Supabase Storage) y **Packs de créditos**.
- **Panel de Profesora (`/profesor`):** gestión de reservas, aprobación de pagos y packs, agenda semanal, edición de catálogo, Mini-CRM de alumnos y métricas financieras del mes.

## Migraciones SQL (en orden)

Ejecutar en el **SQL Editor** de Supabase:
1. `supabase/migrations/20261217000001_initial_schema.sql`
2. `supabase/migrations/20261217000002_phase2_schedule_engine.sql`
3. `supabase/migrations/20261217000003_phase3_campus_experience.sql`
4. `supabase/migrations/20261217000004_phase4_payments_and_packs.sql`

## Notificaciones por Email (Opcional)

La Edge Function `supabase/functions/send-booking-email/index.ts` envía correos transaccionales usando Resend:
```bash
supabase secrets set RESEND_API_KEY=tu_api_key
supabase functions deploy send-booking-email
```

## Scripts

```bash
pnpm dev      # Desarrollo local
pnpm build    # Build de producción (dist/)
pnpm lint     # Análisis estático con oxlint
pnpm preview  # Previsualización de dist/
```
