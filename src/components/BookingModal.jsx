import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  Globe,
  LogIn,
  RefreshCw,
  Ticket,
  Upload,
  Video,
  X,
} from 'lucide-react';
import { useAuth } from '../context/useAuth';
import { formatPrice } from '../utils/currency';
import { formatIsoTime, getUserTimeZone } from '../utils/dateTime';
import { generateAvailableSlots, groupSlotsByLocalDay } from '../utils/scheduleEngine';
import { uploadPaymentProof } from '../utils/storage';
import { getSafeExternalUrl } from '../utils/url';

export default function BookingModal({
  classItem,
  rules,
  exceptions,
  busyIntervals,
  settings,
  studentPacks = [],
  rescheduleBooking = null,
  initialStartAt = '',
  defaultCurrency = 'USD',
  onClose,
  onConfirm,
}) {
  const { user, profile } = useAuth();
  const isReschedule = Boolean(rescheduleBooking);

  const usablePacks = useMemo(
    () =>
      studentPacks.filter(
        (p) => p.payment_status === 'Pagada' && Number(p.credits_remaining) > 0
      ),
    [studentPacks]
  );

  const availableSlots = useMemo(
    () =>
      generateAvailableSlots({
        classItem,
        rules,
        exceptions,
        busyIntervals,
        settings,
        excludeBookingStartAt: rescheduleBooking?.start_at ?? null,
      }),
    [classItem, rules, exceptions, busyIntervals, settings, rescheduleBooking]
  );

  const dayGroups = useMemo(() => groupSlotsByLocalDay(availableSlots), [availableSlots]);

  const [selectedStartAt, setSelectedStartAt] = useState(
    () => initialStartAt || availableSlots[0]?.start_at || ''
  );
  const [selectedDayKey, setSelectedDayKey] = useState(() => {
    if (initialStartAt) {
      const found = dayGroups.find((g) => g.items.some((s) => s.start_at === initialStartAt));
      if (found) return found.key;
    }
    return dayGroups[0]?.key || '';
  });
  const [currency, setCurrency] = useState(rescheduleBooking?.currency || defaultCurrency);
  const [paymentMethod, setPaymentMethod] = useState(() =>
    usablePacks.length > 0 ? 'Pack' : 'Transferencia'
  );
  const [selectedPackId, setSelectedPackId] = useState(() => usablePacks[0]?.id || '');
  const [proofFile, setProofFile] = useState(null);
  const [notes, setNotes] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const timeZone = getUserTimeZone();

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

  const activeDayGroup = dayGroups.find((g) => g.key === selectedDayKey) || dayGroups[0] || null;
  const selectedPrice = currency === 'ARS' ? classItem.price_ars : classItem.price_usd;
  const mpUrl = getSafeExternalUrl(settings?.mercadopago_link);
  const ppUrl = getSafeExternalUrl(settings?.paypal_link);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user || !selectedStartAt) return;

    setErrorMsg('');
    setSubmitting(true);
    try {
      let proofPath = '';
      if (!isReschedule && paymentMethod !== 'Pack' && proofFile) {
        proofPath = await uploadPaymentProof(user.id, proofFile);
      }

      await onConfirm({
        classItem,
        startAt: selectedStartAt,
        currency,
        notes: notes.trim(),
        paymentMethod,
        proofPath,
        studentPackId: paymentMethod === 'Pack' ? selectedPackId : null,
        rescheduleBookingId: rescheduleBooking?.id ?? null,
      });
    } catch (err) {
      setErrorMsg(err?.message || 'No se pudo procesar la reserva.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <motion.div
      className="modal-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
      onClick={onClose}
    >
      <motion.div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="booking-modal-title"
        initial={{ opacity: 0, scale: 0.97, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 10 }}
        transition={{ duration: 0.18, ease: 'easeOut' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <div>
            <span className="badge badge-indigo">
              {isReschedule ? 'Reprogramar clase' : classItem.level}
            </span>
            <h2 id="booking-modal-title" style={{ marginTop: 8 }}>
              {classItem.title}
            </h2>
            <p className="section-sub">
              {classItem.duration_min} min · {classItem.modality} · {classItem.platform} ·{' '}
              {paymentMethod === 'Pack' ? '1 crédito de Pack' : formatPrice(selectedPrice, currency)}
            </p>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onClose}
            aria-label="Cerrar"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="stack">
          <div className="field">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <label>1. {isReschedule ? 'Elige el nuevo horario' : 'Elige día y horario'}</label>
              <span style={{ fontSize: '0.76rem', color: 'var(--ink-subtle)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <Globe size={12} /> {timeZone}
              </span>
            </div>

            {dayGroups.length === 0 ? (
              <div className="empty-state" style={{ padding: 20 }}>
                <Calendar size={22} />
                <span>No hay horarios disponibles en los próximos días. Vuelve a consultar pronto.</span>
              </div>
            ) : (
              <div className="stack" style={{ gap: 10 }}>
                <div className="day-strip" role="tablist" aria-label="Días disponibles">
                  {dayGroups.map((group) => {
                    const isSelected = activeDayGroup?.key === group.key;
                    const [shortWeekday, ...rest] = group.label.split(' ');
                    return (
                      <button
                        key={group.key}
                        type="button"
                        role="tab"
                        aria-selected={isSelected}
                        className={`day-pill ${isSelected ? 'active' : ''}`}
                        onClick={() => {
                          setSelectedDayKey(group.key);
                          if (!group.items.some((s) => s.start_at === selectedStartAt)) {
                            setSelectedStartAt(group.items[0]?.start_at || '');
                          }
                        }}
                      >
                        <span>{shortWeekday.slice(0, 3)}</span>
                        <strong>{rest.join(' ')}</strong>
                      </button>
                    );
                  })}
                </div>

                {activeDayGroup && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {activeDayGroup.items.map((slot) => (
                      <button
                        key={slot.start_at}
                        type="button"
                        className={`slot-btn ${selectedStartAt === slot.start_at ? 'selected' : ''}`}
                        style={{ padding: '8px 13px', minWidth: 96 }}
                        onClick={() => setSelectedStartAt(slot.start_at)}
                      >
                        <span style={{ fontSize: '0.86rem', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <Clock size={13} /> {formatIsoTime(slot.start_at)} hs
                        </span>
                        {slot.maxCapacity > 1 && (
                          <span style={{ fontSize: '0.72rem', color: 'var(--ink-subtle)' }}>
                            {slot.remainingSpots} cupo{slot.remainingSpots === 1 ? '' : 's'}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {!isReschedule && (
            <>
              <div className="field">
                <label>2. Método de pago</label>
                <div className="filter-row">
                  {usablePacks.length > 0 && (
                    <button
                      type="button"
                      className={`filter-chip ${paymentMethod === 'Pack' ? 'active' : ''}`}
                      onClick={() => setPaymentMethod('Pack')}
                    >
                      <Ticket size={13} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                      Usar Pack
                    </button>
                  )}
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

              {paymentMethod === 'Pack' && usablePacks.length > 0 ? (
                <div className="field">
                  <label htmlFor="pack-select">Pack activo a utilizar</label>
                  <select
                    id="pack-select"
                    className="select"
                    value={selectedPackId}
                    onChange={(e) => setSelectedPackId(e.target.value)}
                  >
                    {usablePacks.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.pack_name} ({p.credits_remaining} disponibles)
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <>
                  <div className="field">
                    <label>Moneda</label>
                    <div className="nav-pills" style={{ width: 'fit-content' }}>
                      <button
                        type="button"
                        className={`nav-pill ${currency === 'USD' ? 'active' : ''}`}
                        onClick={() => setCurrency('USD')}
                      >
                        {formatPrice(classItem.price_usd, 'USD')}
                      </button>
                      <button
                        type="button"
                        className={`nav-pill ${currency === 'ARS' ? 'active' : ''}`}
                        onClick={() => setCurrency('ARS')}
                      >
                        {formatPrice(classItem.price_ars, 'ARS')}
                      </button>
                    </div>
                  </div>

                  {paymentMethod === 'Transferencia' && (
                    <div
                      style={{
                        background: 'var(--surface-muted)',
                        padding: 12,
                        borderRadius: 'var(--radius-sm)',
                        fontSize: '0.82rem',
                      }}
                    >
                      <strong>Datos para transferir:</strong>
                      <div>Titular: {settings?.bank_holder || 'Delfina'}</div>
                      {settings?.bank_alias && <div>Alias: {settings.bank_alias}</div>}
                      {settings?.bank_cbu && <div>CBU/CVU: {settings.bank_cbu}</div>}
                      {settings?.bank_name && <div>Banco/Billetera: {settings.bank_name}</div>}
                    </div>
                  )}

                  {paymentMethod === 'MercadoPago' && mpUrl && (
                    <div>
                      <a href={mpUrl} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm">
                        Pagar con MercadoPago <ExternalLink size={13} />
                      </a>
                    </div>
                  )}

                  {paymentMethod === 'PayPal' && ppUrl && (
                    <div>
                      <a href={ppUrl} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm">
                        Pagar con PayPal <ExternalLink size={13} />
                      </a>
                    </div>
                  )}

                  {user && (
                    <div className="field">
                      <label>Comprobante de pago (opcional ahora, máx. 5 MB)</label>
                      <label
                        htmlFor="booking-proof"
                        className="btn btn-secondary btn-sm"
                        style={{ width: 'fit-content', cursor: 'pointer' }}
                      >
                        <Upload size={14} />
                        {proofFile ? proofFile.name : 'Adjuntar comprobante (JPG, PNG, PDF)'}
                      </label>
                      <input
                        id="booking-proof"
                        type="file"
                        accept="image/jpeg,image/png,image/webp,application/pdf"
                        style={{ display: 'none' }}
                        onChange={(e) => setProofFile(e.target.files?.[0] || null)}
                      />
                    </div>
                  )}
                </>
              )}
            </>
          )}

          {!user ? (
            <div className="empty-state" style={{ padding: 18 }}>
              <strong>Inicia sesión para confirmar tu reserva</strong>
              <span style={{ fontSize: '0.85rem' }}>
                Así tus clases, créditos y enlaces quedan guardados de forma privada en tu cuenta.
              </span>
              <Link to="/login" className="btn btn-primary btn-sm" onClick={onClose}>
                <LogIn size={15} />
                Ingresar o crear cuenta
              </Link>
            </div>
          ) : (
            <>
              {!isReschedule && (
                <>
                  <div
                    style={{
                      background: 'var(--surface-muted)',
                      padding: '10px 14px',
                      borderRadius: 'var(--radius-sm)',
                      fontSize: '0.84rem',
                      color: 'var(--ink-muted)',
                    }}
                  >
                    Reservando como <strong>{profile?.full_name || user.email}</strong>
                  </div>

                  <div className="field">
                    <label htmlFor="student-notes">3. Objetivo o tema (opcional)</label>
                    <textarea
                      id="student-notes"
                      className="textarea"
                      rows={2}
                      placeholder="Ej. Quiero practicar para una entrevista en inglés..."
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                    />
                  </div>
                </>
              )}

              <div
                style={{
                  background: 'var(--surface-muted)',
                  padding: '10px 14px',
                  borderRadius: 'var(--radius-sm)',
                  fontSize: '0.8rem',
                  color: 'var(--ink-muted)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <Video size={16} color="var(--primary-ink)" />
                <span>
                  {classItem.platform === 'Aula SpeakFlow'
                    ? 'Clase en vivo dentro de Aula SpeakFlow (sin apps externas). '
                    : ''}
                  Puedes cancelar o reprogramar hasta {settings?.min_cancel_notice_hours ?? 24} hs antes del inicio.
                </span>
              </div>
            </>
          )}

          {errorMsg && <div style={{ color: 'var(--danger)', fontSize: '0.84rem' }}>{errorMsg}</div>}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 4 }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancelar
            </button>
            {user && (
              <button
                type="submit"
                className="btn btn-primary"
                disabled={submitting || !selectedStartAt || availableSlots.length === 0}
              >
                {isReschedule ? <RefreshCw size={16} /> : <CheckCircle2 size={16} />}
                {submitting
                  ? 'Procesando...'
                  : isReschedule
                    ? 'Confirmar nuevo horario'
                    : 'Confirmar reserva'}
              </button>
            )}
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}
