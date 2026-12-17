// @ts-nocheck
// Supabase Edge Function: create-classroom-token
// Desplegar con: supabase functions deploy create-classroom-token
// Configurar secreto: supabase secrets set DAILY_API_KEY=tu_api_key_de_daily

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const dailyKey = Deno.env.get('DAILY_API_KEY');
    if (!dailyKey) {
      return new Response(
        JSON.stringify({ ok: false, missingSecret: true, error: 'DAILY_API_KEY no configurada.' }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ ok: false, error: 'No autorizado.' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user },
      error: userErr,
    } = await supabase.auth.getUser();
    if (userErr || !user) {
      return new Response(JSON.stringify({ ok: false, error: 'Sesión inválida.' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { bookingId } = await req.json();
    if (!bookingId) {
      return new Response(JSON.stringify({ ok: false, error: 'Falta bookingId.' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const [{ data: profile }, { data: booking, error: bookingErr }] = await Promise.all([
      supabase.from('profiles').select('role, full_name').eq('id', user.id).single(),
      supabase.from('bookings').select('*').eq('id', bookingId).single(),
    ]);

    if (bookingErr || !booking) {
      return new Response(JSON.stringify({ ok: false, error: 'Reserva no encontrada.' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const isTeacher = profile?.role === 'teacher';
    if (!isTeacher && booking.student_id !== user.id) {
      return new Response(JSON.stringify({ ok: false, error: 'Sin permiso para esta aula.' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (booking.status === 'Cancelada') {
      return new Response(JSON.stringify({ ok: false, error: 'Esta clase fue cancelada.' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const roomName = `speakflow-${booking.id.replace(/[^a-zA-Z0-9-]/g, '').slice(0, 28)}`;
    const endUnix = Math.floor(
      (new Date(booking.start_at).getTime() + (Number(booking.duration_min || 60) + 120) * 60 * 1000) /
        1000
    );
    const expUnix = Math.max(endUnix, Math.floor(Date.now() / 1000) + 7200);

    // 1. Obtener o crear la sala privada en Daily.co
    let roomUrl = '';
    const getRoomRes = await fetch(`https://api.daily.co/v1/rooms/${roomName}`, {
      headers: { Authorization: `Bearer ${dailyKey}` },
    });

    if (getRoomRes.ok) {
      const existing = await getRoomRes.json();
      roomUrl = existing.url;
    } else {
      const createRes = await fetch('https://api.daily.co/v1/rooms', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${dailyKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: roomName,
          privacy: 'private',
          properties: {
            exp: expUnix,
            enable_chat: true,
            enable_screenshare: true,
            lang: 'es',
          },
        }),
      });
      const created = await createRes.json();
      if (!createRes.ok) {
        return new Response(JSON.stringify({ ok: false, error: created.info || 'Error Daily room' }), {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      roomUrl = created.url;
    }

    // 2. Generar token de acceso individual para alumno o profesora
    const tokenRes = await fetch('https://api.daily.co/v1/meeting-tokens', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${dailyKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        properties: {
          room_name: roomName,
          is_owner: isTeacher,
          user_name: profile?.full_name || user.email || (isTeacher ? 'Delfina' : 'Alumno'),
          exp: expUnix,
        },
      }),
    });

    const tokenData = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.token) {
      return new Response(JSON.stringify({ ok: false, error: 'No se pudo generar el token.' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(
      JSON.stringify({ ok: true, roomUrl, token: tokenData.token, roomName }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(JSON.stringify({ ok: false, error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
