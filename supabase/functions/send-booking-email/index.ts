// Supabase Edge Function: send-booking-email
// Desplegar con: supabase functions deploy send-booking-email
// Configurar secreto: supabase secrets set RESEND_API_KEY=re_xxxx

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const SUBJECTS: Record<string, string> = {
  booking_confirmed: "Reserva confirmada — Delfi's Campus",
  booking_cancelled: "Reserva cancelada — Delfi's Campus",
  booking_rescheduled: "Clase reprogramada — Delfi's Campus",
  payment_approved: "Pago aprobado — Delfi's Campus",
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const resendKey = Deno.env.get('RESEND_API_KEY');
    if (!resendKey) {
      return new Response(
        JSON.stringify({ ok: false, skipped: 'RESEND_API_KEY no configurada' }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { event, toEmail, studentName, classTitle, startAt } = await req.json();
    const subject = SUBJECTS[event] || "Actualización de tu clase — Delfi's Campus";
    const formattedDate = startAt
      ? new Date(startAt).toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires' })
      : '';

    const html = `
      <div style="font-family: sans-serif; color: #2C241E; max-width: 520px; margin: 0 auto;">
        <h2 style="color: #9A8472;">Delfi's Campus</h2>
        <p>Hola ${studentName || 'estudiante'},</p>
        <p>Te confirmamos una actualización sobre tu clase <strong>${classTitle || 'de inglés'}</strong>${formattedDate ? ` (${formattedDate} hs ART)` : ''}.</p>
        <p>Puedes ver el enlace de videollamada, materiales y estado en la sección <strong>Mis Clases</strong>.</p>
      </div>
    `;

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: "Delfi's Campus <no-reply@delfiscampus.com>",
        to: [toEmail],
        subject,
        html,
      }),
    });

    const data = await res.json();
    return new Response(JSON.stringify({ ok: res.ok, data }), {
      status: res.ok ? 200 : 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ ok: false, error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
