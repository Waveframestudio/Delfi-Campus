import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, Clock, Mic, MicOff, Video, VideoOff } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/useAuth';
import { formatIsoDate, formatIsoTime } from '../utils/dateTime';

export default function ClassroomPage({ bookings = [] }) {
  const { bookingId } = useParams();
  const { isTeacher, isDevPreview } = useAuth();
  const [booking, setBooking] = useState(() => bookings.find((b) => b.id === bookingId) || null);
  const [roomData, setRoomData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [missingSecret, setMissingSecret] = useState(false);
  const [camOn, setCamOn] = useState(true);
  const [micOn, setMicOn] = useState(true);

  useEffect(() => {
    let active = true;

    async function initClassroom() {
      if (isDevPreview) {
        if (active) {
          setLoading(false);
        }
        return;
      }

      try {
        let currentBooking = booking;
        if (!currentBooking) {
          const { data, error } = await supabase
            .from('bookings')
            .select('*')
            .eq('id', bookingId)
            .single();
          if (error) throw error;
          currentBooking = data;
          if (active) setBooking(data);
        }

        const { data: fnData, error: fnErr } = await supabase.functions.invoke(
          'create-classroom-token',
          { body: { bookingId } }
        );

        if (fnErr) throw fnErr;
        if (!fnData?.ok) {
          if (fnData?.missingSecret && active) {
            setMissingSecret(true);
          } else if (active) {
            setErrorMsg(fnData?.error || 'No se pudo iniciar el aula virtual.');
          }
        } else if (active) {
          setRoomData(fnData);
        }
      } catch (err) {
        if (active) {
          setErrorMsg(err?.message || 'Aún no se desplegó la función del aula virtual en Supabase.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    initClassroom();
    return () => {
      active = false;
    };
  }, [bookingId, booking, isDevPreview]);

  const backPath = isTeacher ? '/profesor' : '/mis-clases';

  return (
    <section className="stack">
      <div className="section-head" style={{ marginBottom: 8 }}>
        <div>
          <Link to={backPath} className="btn btn-secondary btn-sm" style={{ marginBottom: 10 }}>
            <ArrowLeft size={14} /> Volver
          </Link>
          <h2>{booking ? booking.class_title : 'Aula SpeakFlow'}</h2>
          {booking && (
            <div className="teacher-meta" style={{ marginTop: 4 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, textTransform: 'capitalize' }}>
                <Calendar size={14} /> {formatIsoDate(booking.start_at, 'short')}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Clock size={14} /> {formatIsoTime(booking.start_at)} hs ({booking.duration_min} min)
              </span>
              <span>{booking.level}</span>
            </div>
          )}
        </div>
      </div>

      {loading ? (
        <div className="empty-state" style={{ minHeight: 420, justifyContent: 'center' }}>
          <Video size={28} />
          <strong>Preparando tu sala privada en Aula SpeakFlow...</strong>
          <span>Verificando permisos y generando acceso seguro.</span>
        </div>
      ) : isDevPreview ? (
        <div
          className="card"
          style={{
            minHeight: 440,
            justifyContent: 'space-between',
            background: '#2C241E',
            color: '#FAF7F2',
            padding: 28,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="badge badge-amber">Simulación Modo Preview</span>
            <span style={{ fontSize: '0.84rem', opacity: 0.8 }}>
              Sala privada Daily.co · Solo en sesión real se conecta el video WebRTC
            </span>
          </div>

          <div style={{ textAlign: 'center', margin: 'auto 0' }}>
            <Video size={44} style={{ opacity: 0.85, marginBottom: 10 }} />
            <h3 style={{ color: '#FAF7F2', fontSize: '1.35rem' }}>
              Aula SpeakFlow lista para {isTeacher ? 'Delfina' : 'el alumno'}
            </h3>
            <p style={{ opacity: 0.78, fontSize: '0.9rem', marginTop: 6 }}>
              Cámara {camOn ? 'encendida' : 'apagada'} · Micrófono {micOn ? 'activo' : 'silenciado'}
            </p>
          </div>

          <div style={{ display: 'flex', justifyContent: 'center', gap: 12 }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setMicOn((v) => !v)}
            >
              {micOn ? <Mic size={15} /> : <MicOff size={15} />}
              {micOn ? 'Silenciar' : 'Activar mic'}
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setCamOn((v) => !v)}
            >
              {camOn ? <Video size={15} /> : <VideoOff size={15} />}
              {camOn ? 'Apagar cámara' : 'Encender cámara'}
            </button>
            <Link to={backPath} className="btn btn-danger btn-sm">
              Salir del aula
            </Link>
          </div>
        </div>
      ) : roomData?.roomUrl && roomData?.token ? (
        <div
          className="card"
          style={{
            padding: 0,
            overflow: 'hidden',
            height: '72vh',
            minHeight: 500,
          }}
        >
          <iframe
            title="Aula SpeakFlow"
            src={`${roomData.roomUrl}?t=${encodeURIComponent(roomData.token)}`}
            allow="camera; microphone; fullscreen; display-capture; autoplay"
            style={{ width: '100%', height: '100%', border: 'none' }}
          />
        </div>
      ) : (
        <div className="empty-state" style={{ minHeight: 360, justifyContent: 'center' }}>
          <Video size={28} color="var(--primary-ink)" />
          <strong>
            {missingSecret
              ? 'Falta conectar tu API Key gratuita de Daily.co'
              : 'No se pudo abrir la videollamada'}
          </strong>
          <span style={{ maxWidth: 540 }}>
            {missingSecret
              ? 'Esta ruta embebe tu sala privada de Daily.co (10.000 min/mes gratis). Crea tu cuenta en daily.co, configura DAILY_API_KEY en Supabase y despliega la Edge Function create-classroom-token.'
              : errorMsg}
          </span>
        </div>
      )}
    </section>
  );
}
