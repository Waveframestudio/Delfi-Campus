import { supabase } from '../lib/supabase';

/**
 * Envía notificaciones transaccionales vía Supabase Edge Function.
 * Falla de forma silenciosa si la Edge Function aún no está desplegada.
 */
export async function sendBookingNotification({ event, toEmail, studentName, classTitle, startAt }) {
  if (!toEmail) return;
  try {
    await supabase.functions.invoke('send-booking-email', {
      body: {
        event,
        toEmail,
        studentName,
        classTitle,
        startAt,
      },
    });
  } catch {
    // No bloquear el flujo del usuario si el servicio de email no está configurado
  }
}
