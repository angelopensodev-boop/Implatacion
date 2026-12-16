// src/context/AuthContext.jsx
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api, { setUnauthorizedHandler } from '../services/api';

const AuthContext = createContext(null);

const DEMO_USERS = import.meta.env.DEV
  ? {
      DIRECTOR: {
        id_usuario: 1,
        nombres: 'Carlos Eduardo',
        apellidos: 'Mendoza Pérez',
        nombre_usuario: 'director.feliciano',
        correo: 'director@ebbfeliciano.edu.ve',
        id_rol: 1,
        nombre_rol: 'DIRECTOR',
        debe_cambiar_password: false,
      },
      SECRETARIA: {
        id_usuario: 2,
        nombres: 'María Gabriela',
        apellidos: 'López Rivas',
        nombre_usuario: 'secretaria.feliciano',
        correo: 'secretaria@ebbfeliciano.edu.ve',
        id_rol: 2,
        nombre_rol: 'SECRETARIA',
        debe_cambiar_password: false,
      },
      DOCENTE: {
        id_usuario: 3,
        nombres: 'Ana Sofía',
        apellidos: 'Rodríguez Silva',
        nombre_usuario: 'docente.feliciano',
        correo: 'docente@ebbfeliciano.edu.ve',
        id_rol: 3,
        nombre_rol: 'DOCENTE',
        debe_cambiar_password: false,
      },
      REPRESENTANTE: {
        id_usuario: 4,
        nombres: 'José Gregorio',
        apellidos: 'Hernández Ruiz',
        nombre_usuario: 'representante.feliciano',
        correo: 'representante@ebbfeliciano.edu.ve',
        id_rol: 4,
        nombre_rol: 'REPRESENTANTE',
        debe_cambiar_password: false,
      },
      ADMIN: {
        id_usuario: 5,
        nombres: 'Administrador',
        apellidos: 'Sistema',
        nombre_usuario: 'admin.feliciano',
        correo: 'admin@ebbfeliciano.edu.ve',
        id_rol: 5,
        nombre_rol: 'ADMIN',
        debe_cambiar_password: false,
      },
    }
  : null;

export const ROLE_HOME_ROUTES = {
  ADMIN: '/director',
  DIRECTOR: '/director',
  SECRETARIA: '/secretaria',
  DOCENTE: '/docente',
  REPRESENTANTE: '/representante',
};

export function getHomeRouteForRole(nombreRol) {
  const rolNormalizado = String(nombreRol || '').toUpperCase();
  return ROLE_HOME_ROUTES[rolNormalizado] || '/';
}

export function requiereCambioPassword(valor) {
  return valor === true || valor === 1 || valor === '1' || valor === 'true';
}

function isTokenExpired(token) {
  try {
    const payloadBase64 = token.split('.')[1];
    if (!payloadBase64) return true;
    const base64 = payloadBase64.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const payload = JSON.parse(atob(padded));
    if (!payload.exp) return false;
    return payload.exp * 1000 <= Date.now();
  } catch {
    return true;
  }
}

function loadStoredSession() {
  const storedToken = localStorage.getItem('token');
  const storedUser = localStorage.getItem('usuario');

  if (!storedToken || !storedUser || isTokenExpired(storedToken)) {
    localStorage.removeItem('token');
    localStorage.removeItem('usuario');
    return { token: null, usuario: null };
  }

  try {
    return {
      token: storedToken,
      usuario: JSON.parse(storedUser),
    };
  } catch {
    localStorage.removeItem('token');
    localStorage.removeItem('usuario');
    return { token: null, usuario: null };
  }
}

export function AuthProvider({ children }) {
  const initialSession = useMemo(() => loadStoredSession(), []);
  const [token, setToken] = useState(initialSession.token);
  const [usuario, setUsuario] = useState(initialSession.usuario);

  const actualizarUsuario = useCallback((cambios) => {
    setUsuario((prev) => {
      if (!prev) return prev;
      const actualizado =
        typeof cambios === 'function' ? cambios(prev) : { ...prev, ...cambios };
      localStorage.setItem('usuario', JSON.stringify(actualizado));
      return actualizado;
    });
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('token');
    localStorage.removeItem('usuario');
    setToken(null);
    setUsuario(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      const teniaSesion = Boolean(localStorage.getItem('token'));
      logout();
      if (teniaSesion && window.location.pathname !== '/login') {
        window.location.assign('/login');
      }
    });
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  const login = useCallback(async (identificador, password, options = {}) => {
    const { rolEsperado = null } = options;
    const { data } = await api.post('/auth/login', {
      identificador: identificador.trim(),
      nombre_usuario: identificador.trim(),
      password,
    });

    if (!data?.token || !data?.usuario) {
      throw new Error('Respuesta inválida del servidor al iniciar sesión.');
    }

    const rolReal = String(data.usuario.nombre_rol || data.usuario.rol || '').toUpperCase();

    if (rolEsperado && rolReal !== String(rolEsperado).toUpperCase()) {
      const err = new Error('El perfil seleccionado no coincide con el rol de la cuenta.');
      err.code = 'ROLE_MISMATCH';
      err.rolReal = rolReal || null;
      throw err;
    }

    const usuarioNormalizado = data.usuario.nombre_rol
      ? data.usuario
      : { ...data.usuario, nombre_rol: rolReal };

    localStorage.setItem('token', data.token);
    localStorage.setItem('usuario', JSON.stringify(usuarioNormalizado));
    setToken(data.token);
    setUsuario(usuarioNormalizado);

    const debeCambiar = requiereCambioPassword(usuarioNormalizado.debe_cambiar_password);

    return {
      usuario: usuarioNormalizado,
      redirectTo: debeCambiar
        ? '/cambiar-password'
        : getHomeRouteForRole(rolReal),
    };
  }, []);

  const loginDemo = useCallback((rol = 'DIRECTOR') => {
    if (!import.meta.env.DEV || !DEMO_USERS) {
      throw new Error('La vista previa sin backend solo está disponible en desarrollo.');
    }

    const rolNormalizado = String(rol || 'DIRECTOR').toUpperCase();
    const usuarioDemo = DEMO_USERS[rolNormalizado] || DEMO_USERS.DIRECTOR;
    const exp = Math.floor(Date.now() / 1000) + 60 * 60 * 8;
    const payload = btoa(JSON.stringify({ exp, demo: true }));
    const tokenDemo = `preview.${payload}.local`;

    localStorage.setItem('token', tokenDemo);
    localStorage.setItem('usuario', JSON.stringify(usuarioDemo));
    setToken(tokenDemo);
    setUsuario(usuarioDemo);

    return {
      usuario: usuarioDemo,
      redirectTo: getHomeRouteForRole(usuarioDemo.nombre_rol),
    };
  }, []);

  const value = useMemo(
    () => ({
      token,
      usuario,
      isAuthenticated: Boolean(token && usuario),
      login,
      ...(import.meta.env.DEV ? { loginDemo } : {}),
      actualizarUsuario,
      logout,
      getHomeRouteForRole,
    }),
    [token, usuario, login, loginDemo, actualizarUsuario, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth debe utilizarse dentro de un AuthProvider.');
  }
  return ctx;
}