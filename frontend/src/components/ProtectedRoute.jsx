// src/components/ProtectedRoute.jsx
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import {
  getHomeRouteForRole,
  requiereCambioPassword,
  useAuth,
} from '../context/AuthContext';

/**
 * Protege rutas privadas por autenticación, cambio obligatorio de contraseña y rol.
 * - Sin sesión → redirige a /login.
 * - Con debe_cambiar_password activo fuera de /cambiar-password → redirige a /cambiar-password.
 * - En /cambiar-password (soloCambioPassword=true) sin cambio pendiente → redirige al panel del rol.
 * - Rol distinto al permitido → redirige automáticamente al panel de su rol.
 */
export function ProtectedRoute({ allowedRoles, soloCambioPassword = false }) {
  const { isAuthenticated, usuario } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  const rolActual = String(usuario?.nombre_rol || usuario?.rol || '').toUpperCase();
  const debeCambiar = requiereCambioPassword(usuario?.debe_cambiar_password);

  if (soloCambioPassword) {
    if (!debeCambiar) {
      return <Navigate to={getHomeRouteForRole(rolActual)} replace />;
    }
    return <Outlet />;
  }

  if (debeCambiar) {
    return <Navigate to="/cambiar-password" replace />;
  }

  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(rolActual)) {
    return <Navigate to={getHomeRouteForRole(rolActual)} replace />;
  }

  return <Outlet />;
}

/**
 * Para /login: si el usuario ya inició sesión, lo redirige a /cambiar-password
 * si tiene cambio pendiente o a su panel correspondiente.
 */
export function PublicOnlyRoute({ children }) {
  const { isAuthenticated, usuario } = useAuth();

  if (isAuthenticated) {
    if (requiereCambioPassword(usuario?.debe_cambiar_password)) {
      return <Navigate to="/cambiar-password" replace />;
    }
    return <Navigate to={getHomeRouteForRole(usuario?.nombre_rol || usuario?.rol)} replace />;
  }

  return children;
}
