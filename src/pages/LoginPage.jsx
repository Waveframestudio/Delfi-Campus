import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Eye, GraduationCap, LayoutDashboard, LogIn, UserPlus } from 'lucide-react';
import { useAuth } from '../context/useAuth';

export default function LoginPage({ onNotify }) {
  const { user, signIn, signUp, signInWithGoogle, startDevPreview } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/';

  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  if (user) {
    return <Navigate to={from} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    setSubmitting(true);

    try {
      if (mode === 'login') {
        await signIn(email.trim(), password);
        onNotify?.('¡Bienvenido de nuevo a SpeakFlow!');
        navigate(from, { replace: true });
      } else {
        const res = await signUp({
          email: email.trim(),
          password,
          fullName: fullName.trim(),
        });
        if (res.session) {
          onNotify?.('¡Cuenta creada! Ya puedes reservar tus clases.');
          navigate(from, { replace: true });
        } else {
          setInfoMsg(
            'Te enviamos un correo de confirmación. Revísalo para activar tu cuenta e iniciar sesión.'
          );
        }
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Ocurrió un error al autenticar.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ maxWidth: 440, margin: '24px auto' }}>
      <div className="card" style={{ padding: 28 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div className="brand-mark">
            <GraduationCap size={19} />
          </div>
          <div>
            <h1 style={{ fontSize: '1.3rem' }}>
              {mode === 'login' ? 'Iniciar sesión' : 'Crear cuenta'}
            </h1>
            <p className="section-sub">Accede a tus clases en SpeakFlow</p>
          </div>
        </div>

        <div className="nav-pills" style={{ width: '100%' }}>
          <button
            type="button"
            className={`nav-pill ${mode === 'login' ? 'active' : ''}`}
            style={{ flex: 1, justifyContent: 'center' }}
            onClick={() => {
              setMode('login');
              setErrorMsg('');
              setInfoMsg('');
            }}
          >
            <LogIn size={15} /> Ingresar
          </button>
          <button
            type="button"
            className={`nav-pill ${mode === 'register' ? 'active' : ''}`}
            style={{ flex: 1, justifyContent: 'center' }}
            onClick={() => {
              setMode('register');
              setErrorMsg('');
              setInfoMsg('');
            }}
          >
            <UserPlus size={15} /> Registrarme
          </button>
        </div>

        <form onSubmit={handleSubmit} className="stack">
          {mode === 'register' && (
            <div className="field">
              <label htmlFor="auth-name">Nombre y apellido</label>
              <input
                id="auth-name"
                className="input"
                type="text"
                placeholder="Ej. Sofía Gómez"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            </div>
          )}

          <div className="field">
            <label htmlFor="auth-email">Email</label>
            <input
              id="auth-email"
              className="input"
              type="email"
              placeholder="tu@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="auth-password">Contraseña</label>
            <input
              id="auth-password"
              className="input"
              type="password"
              placeholder="Mínimo 6 caracteres"
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          {errorMsg && (
            <div
              style={{
                background: 'var(--danger-soft)',
                color: 'var(--danger)',
                padding: '10px 12px',
                borderRadius: 'var(--radius-sm)',
                fontSize: '0.84rem',
              }}
            >
              {errorMsg}
            </div>
          )}

          {infoMsg && (
            <div
              style={{
                background: 'var(--success-soft)',
                color: 'var(--success)',
                padding: '10px 12px',
                borderRadius: 'var(--radius-sm)',
                fontSize: '0.84rem',
              }}
            >
              {infoMsg}
            </div>
          )}

          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting
              ? 'Procesando...'
              : mode === 'login'
                ? 'Entrar al campus'
                : 'Crear mi cuenta'}
          </button>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              color: 'var(--ink-subtle)',
              fontSize: '0.8rem',
              margin: '4px 0',
            }}
          >
            <span style={{ flex: 1, height: 1, background: 'var(--border)' }} />
            <span>o</span>
            <span style={{ flex: 1, height: 1, background: 'var(--border)' }} />
          </div>

          <button
            type="button"
            className="btn btn-secondary"
            disabled={submitting}
            onClick={async () => {
              setErrorMsg('');
              try {
                await signInWithGoogle();
              } catch (err) {
                setErrorMsg(err?.message || 'No se pudo iniciar sesión con Google.');
              }
            }}
          >
            Continuar con Google
          </button>

          {import.meta.env.DEV && (
            <div
              style={{
                marginTop: 8,
                padding: 12,
                borderRadius: 'var(--radius-sm)',
                background: 'var(--surface-muted)',
                border: '1px dashed var(--border)',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--ink-muted)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Eye size={13} /> Acceso rápido de revisión (solo local)
              </span>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ flex: 1 }}
                  onClick={() => {
                    startDevPreview('student');
                    onNotify?.('Modo Preview: Vista Alumno');
                    navigate('/mis-clases', { replace: true });
                  }}
                >
                  Entrar como Alumno
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  style={{ flex: 1 }}
                  onClick={() => {
                    startDevPreview('teacher');
                    onNotify?.('Modo Preview: Profesora (Delfina)');
                    navigate('/profesor', { replace: true });
                  }}
                >
                  <LayoutDashboard size={14} /> Entrar como Delfina
                </button>
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
