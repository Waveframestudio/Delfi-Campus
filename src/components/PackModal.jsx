import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, CreditCard, ExternalLink, LogIn, Upload, X } from 'lucide-react';
import { useAuth } from '../context/useAuth';
import { formatPrice } from '../utils/currency';
import { uploadPaymentProof } from '../utils/storage';
import { getSafeExternalUrl } from '../utils/url';

export default function PackModal({
  pack,
  settings,
  defaultCurrency = 'USD',
  onClose,
  onConfirm,
}) {
  const { user } = useAuth();
  const [currency, setCurrency] = useState(defaultCurrency);
  const [paymentMethod, setPaymentMethod] = useState('Transferencia');
  const [proofFile, setProofFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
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
  }, [onClose]);

  const price = currency === 'ARS' ? pack.price_ars : pack.price_usd;
  const mpUrl = getSafeExternalUrl(settings?.mercadopago_link);
  const ppUrl = getSafeExternalUrl(settings?.paypal_link);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user) return;
    setErrorMsg('');
    setSubmitting(true);

    try {
      let proofPath = '';
      if (proofFile) {
        proofPath = await uploadPaymentProof(user.id, proofFile);
      }
      await onConfirm({
        pack,
        currency,
        paymentMethod,
        proofPath,
      });
    } catch (err) {
      setErrorMsg(err?.message || 'No se pudo solicitar el pack.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pack-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <div>
            {pack.discount_label && <span className="badge badge-amber">{pack.discount_label}</span>}
            <h2 id="pack-modal-title" style={{ marginTop: 8 }}>
              {pack.name}
            </h2>
            <p className="section-sub">
              {pack.credits_count} créditos de clase · {formatPrice(price, currency)}
            </p>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose} aria-label="Cerrar">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="stack">
          <div className="field">
            <label>1. Moneda</label>
            <div className="nav-pills" style={{ width: 'fit-content' }}>
              <button
                type="button"
                className={`nav-pill ${currency === 'USD' ? 'active' : ''}`}
                onClick={() => setCurrency('USD')}
              >
                {formatPrice(pack.price_usd, 'USD')}
              </button>
              <button
                type="button"
                className={`nav-pill ${currency === 'ARS' ? 'active' : ''}`}
                onClick={() => setCurrency('ARS')}
              >
                {formatPrice(pack.price_ars, 'ARS')}
              </button>
            </div>
          </div>

          <div className="field">
            <label>2. Método de pago</label>
            <div className="filter-row">
              {['Transferencia', 'MercadoPago', 'PayPal'].map((method) => (
                <button
                  key={method}
                  type="button"
                  className={`filter-chip ${paymentMethod === method ? 'active' : ''}`}
                  onClick={() => setPaymentMethod(method)}
                >
                  <CreditCard size={13} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                  {method}
                </button>
              ))}
            </div>
          </div>

          {paymentMethod === 'Transferencia' && (
            <div
              style={{
                background: 'var(--surface-muted)',
                padding: 12,
                borderRadius: 'var(--radius-sm)',
                fontSize: '0.84rem',
              }}
            >
              <strong>Datos para transferir:</strong>
              <div>Titular: {settings?.bank_holder || 'Delfina'}</div>
              {settings?.bank_alias && <div>Alias: {settings.bank_alias}</div>}
              {settings?.bank_cbu && <div>CBU/CVU: {settings.bank_cbu}</div>}
              {settings?.bank_name && <div>Banco/Billetera: {settings.bank_name}</div>}
              {!settings?.bank_alias && !settings?.bank_cbu && (
                <div style={{ color: 'var(--ink-subtle)' }}>
                  La profesora aún no cargó su Alias/CBU. Puedes solicitar el pack y subir el comprobante luego.
                </div>
              )}
            </div>
          )}

          {paymentMethod === 'MercadoPago' && mpUrl && (
            <div>
              <a href={mpUrl} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm">
                Ir a pagar con MercadoPago <ExternalLink size={13} />
              </a>
            </div>
          )}

          {paymentMethod === 'PayPal' && ppUrl && (
            <div>
              <a href={ppUrl} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm">
                Ir a pagar con PayPal <ExternalLink size={13} />
              </a>
            </div>
          )}

          {!user ? (
            <div className="empty-state" style={{ padding: 18 }}>
              <strong>Inicia sesión para adquirir este pack</strong>
              <Link to="/login" className="btn btn-primary btn-sm" onClick={onClose}>
                <LogIn size={15} /> Ingresar o crear cuenta
              </Link>
            </div>
          ) : (
            <div className="field">
              <label htmlFor="pack-proof">3. Subir comprobante (JPG, PNG, WEBP o PDF — máx. 5 MB)</label>
              <label
                htmlFor="pack-proof"
                className="btn btn-secondary btn-sm"
                style={{ width: 'fit-content', cursor: 'pointer' }}
              >
                <Upload size={14} />
                {proofFile ? proofFile.name : 'Adjuntar comprobante (opcional ahora)'}
              </label>
              <input
                id="pack-proof"
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                style={{ display: 'none' }}
                onChange={(e) => setProofFile(e.target.files?.[0] || null)}
              />
            </div>
          )}

          {errorMsg && (
            <div style={{ color: 'var(--danger)', fontSize: '0.84rem' }}>{errorMsg}</div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancelar
            </button>
            {user && (
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                <CheckCircle2 size={16} />
                {submitting ? 'Enviando...' : 'Solicitar pack'}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
