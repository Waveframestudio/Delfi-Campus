import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/useAuth';

export default function ProtectedRoute({ children, requireTeacher = false }) {
  const { user, isTeacher, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="empty-state">
        <strong>Cargando sesión...</strong>
        <span>Verificando tus permisos de acceso.</span>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (requireTeacher && !isTeacher) {
    return (
      <div className="empty-state">
        <strong>Acceso restringido</strong>
        <span>Esta sección es exclusiva para la profesora de Delfi&apos;s Campus.</span>
      </div>
    );
  }

  return children;
}
