import { useEffect } from 'react';
import { GraduationCap, X } from 'lucide-react';

const CEFR_LEVELS = [
  {
    code: 'A1 – Principiante',
    desc: 'Entiendes y usas expresiones cotidianas básicas, presentarte y hacer preguntas simples.',
  },
  {
    code: 'A2 – Elemental',
    desc: 'Puedes comunicarte en situaciones habituales (viajes, compras, rutina) con frases sencillas.',
  },
  {
    code: 'B1 – Intermedio',
    desc: 'Comprendes los puntos principales de temas conocidos y puedes desenvolverte en la mayoría de los viajes.',
  },
  {
    code: 'B2 – Intermedio Alto',
    desc: 'Hablas con fluidez y naturalidad con hablantes nativos, defiendes ideas y trabajas en inglés.',
  },
  {
    code: 'C1 – Avanzado',
    desc: 'Te expresas de forma espontánea, precisa y fluida en entornos académicos y profesionales complejos.',
  },
];

export default function CefrGuideModal({ open, onClose, onSelectLevelFilter }) {
  useEffect(() => {
    if (!open) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cefr-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="brand-mark">
              <GraduationCap size={18} />
            </div>
            <div>
              <h2 id="cefr-modal-title" style={{ fontSize: '1.15rem' }}>
                Guía rápida de niveles (CEFR)
              </h2>
              <p className="section-sub">Elige el nivel que mejor describe tu punto actual.</p>
            </div>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose} aria-label="Cerrar">
            <X size={16} />
          </button>
        </div>

        <div className="stack">
          {CEFR_LEVELS.map((lvl) => (
            <div
              key={lvl.code}
              className="card"
              style={{ padding: '12px 14px', gap: 4, background: 'var(--surface-muted)' }}
            >
              <strong style={{ fontSize: '0.92rem' }}>{lvl.code}</strong>
              <p style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>{lvl.desc}</p>
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.8rem', color: 'var(--ink-subtle)' }}>
            Si tienes dudas, reserva una clase 1:1 y evaluamos tu nivel en vivo.
          </span>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => {
              onSelectLevelFilter?.('Todos');
              onClose();
            }}
          >
            Ver todas las clases
          </button>
        </div>
      </div>
    </div>
  );
}
