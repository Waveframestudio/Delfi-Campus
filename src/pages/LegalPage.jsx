import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldCheck } from 'lucide-react';

const LEGAL_CONTENT = {
  terminos: {
    title: 'Términos y Condiciones de Uso',
    sections: [
      {
        heading: '1. Objeto del servicio',
        body: "Delfi's Campus ofrece clases de inglés online en vivo (modalidad 1:1 y grupal) dictadas a través de Google Meet o Zoom.",
      },
      {
        heading: '2. Reservas y pagos',
        body: 'Las reservas quedan confirmadas en agenda al momento de completar el formulario. Los pagos por transferencia, MercadoPago o PayPal requieren validación de comprobante o acreditación previa a la clase.',
      },
      {
        heading: '3. Packs de clases',
        body: 'Los créditos adquiridos mediante packs se descuentan automáticamente al reservar y se reintegran si cancelas dentro del plazo permitido.',
      },
    ],
  },
  privacidad: {
    title: 'Política de Privacidad',
    sections: [
      {
        heading: '1. Datos recopilados',
        body: 'Recopilamos únicamente tu nombre, correo electrónico, zona horaria, notas de objetivos académicos y comprobantes de pago necesarios para gestionar tus clases.',
      },
      {
        heading: '2. Seguridad y acceso',
        body: 'Tus datos y comprobantes se almacenan en Supabase con políticas de Row Level Security (RLS): solo tú y la profesora tienen acceso a tu historial y archivos privados.',
      },
      {
        heading: '3. Uso de la información',
        body: 'No compartimos ni vendemos tus datos a terceros. Puedes solicitar la eliminación de tu cuenta escribiendo a la profesora.',
      },
    ],
  },
  cancelacion: {
    title: 'Política de Cancelación y Reprogramación',
    sections: [
      {
        heading: '1. Anticipación mínima',
        body: 'Puedes cancelar o reprogramar una clase sin cargo desde "Mis Clases" respetando la anticipación mínima configurada por la profesora (por defecto, 24 horas antes del inicio).',
      },
      {
        heading: '2. Cancelaciones fuera de término o inasistencia',
        body: 'Si no asistes a la clase o cancelas fuera del plazo establecido sin previo acuerdo con la profesora, la clase podrá computarse como dictada.',
      },
      {
        heading: '3. Reprogramación por fuerza mayor',
        body: 'Ante imprevistos técnicos o de fuerza mayor de cualquiera de las partes, la clase se reprogramará de común acuerdo sin costo adicional.',
      },
    ],
  },
};

export default function LegalPage({ type = 'terminos' }) {
  const doc = LEGAL_CONTENT[type] || LEGAL_CONTENT.terminos;

  return (
    <div style={{ maxWidth: 760, margin: '0 auto' }}>
      <div style={{ marginBottom: 16 }}>
        <Link to="/" className="btn btn-secondary btn-sm">
          <ArrowLeft size={14} /> Volver al campus
        </Link>
      </div>

      <article className="card" style={{ padding: 28 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div className="brand-mark">
            <ShieldCheck size={18} />
          </div>
          <div>
            <h1 style={{ fontSize: '1.4rem' }}>{doc.title}</h1>
            <p className="section-sub">Delfi&apos;s Campus · Última actualización: diciembre 2026</p>
          </div>
        </div>

        <div className="stack" style={{ marginTop: 8 }}>
          {doc.sections.map((sec) => (
            <section key={sec.heading}>
              <h2 style={{ fontSize: '1.02rem', marginBottom: 4 }}>{sec.heading}</h2>
              <p style={{ color: 'var(--ink-muted)', fontSize: '0.92rem' }}>{sec.body}</p>
            </section>
          ))}
        </div>
      </article>
    </div>
  );
}
