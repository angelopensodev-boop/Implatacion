// src/components/LoginForm.jsx
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Eye,
  EyeOff,
  FileCheck2,
  KeyRound,
  Lock,
  ShieldCheck,
  User,
  UserCheck,
  UserCog,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const ROLE_LABELS = {
  ADMIN: 'Administrador',
  DIRECTOR: 'Dirección',
  SECRETARIA: 'Secretaría',
  DOCENTE: 'Docente',
  REPRESENTANTE: 'Representante',
};

const ROLE_PLACEHOLDERS = {
  ADMIN: 'Ej. admin.feliciano, correo o cédula',
  DIRECTOR: 'Ej. director.feliciano o correo@ebbfeliciano.edu.ve',
  SECRETARIA: 'Ej. secretaria.feliciano o correo@ebbfeliciano.edu.ve',
  DOCENTE: 'Ej. docente.feliciano o correo@ebbfeliciano.edu.ve',
  REPRESENTANTE: 'Ej. usuario, correo o cédula (V-...)',
};

const DEMO_PREVIEW_ROLES = [
  { rol: 'ADMIN', label: 'Administrador', Icono: UserCog },
  { rol: 'DIRECTOR', label: 'Dirección', Icono: ShieldCheck },
  { rol: 'SECRETARIA', label: 'Secretaría', Icono: FileCheck2 },
  { rol: 'DOCENTE', label: 'Docente', Icono: UserCheck },
  { rol: 'REPRESENTANTE', label: 'Representante', Icono: Users },
];

export default function LoginForm({
  onSuccess,
  compact = false,
  rolEsperado = null,
  onCambiarRol,
}) {
  const { login, loginDemo } = useAuth();
  const navigate = useNavigate();

  const [identificador, setIdentificador] = useState('');
  const [password, setPassword] = useState('');
  const [mostrarPassword, setMostrarPassword] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [errorInfo, setErrorInfo] = useState(null);

  // Limpiar error de perfil si el usuario cambia el rol seleccionado manualmente
  useEffect(() => {
    setErrorInfo((prev) => (prev?.rolReal ? null : prev));
  }, [rolEsperado]);

  async function ejecutarLogin(userOrEmail, pass, rolOverride = null) {
    setErrorInfo(null);
    setCargando(true);
    const rolAValidar = rolEsperado ? (rolOverride ?? rolEsperado) : null;

    try {
      const { redirectTo } = await login(userOrEmail, pass, {
        rolEsperado: rolAValidar,
      });
      onSuccess?.();
      navigate(redirectTo, { replace: true });
    } catch (err) {
      if (err.code === 'ROLE_MISMATCH') {
        const nombreRolReal = ROLE_LABELS[err.rolReal];
        setErrorInfo({
          mensaje: nombreRolReal
            ? `Esta cuenta pertenece al perfil ${nombreRolReal}. Selecciona ese perfil para continuar.`
            : 'Esta cuenta no corresponde al perfil seleccionado.',
          rolReal: nombreRolReal ? err.rolReal : null,
        });
      } else if (err.response?.data?.mensaje) {
        setErrorInfo({ mensaje: err.response.data.mensaje });
      } else if (!err.response) {
        setErrorInfo({
          mensaje:
            'No se pudo conectar con el servidor. Verifica tu conexión o que el servidor esté activo.',
        });
      } else {
        setErrorInfo({ mensaje: 'Ocurrió un error inesperado al iniciar sesión.' });
      }
    } finally {
      setCargando(false);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!identificador.trim() || !password) {
      setErrorInfo({
        mensaje: 'Por favor, ingresa tu usuario, correo o cédula y tu contraseña.',
      });
      return;
    }
    ejecutarLogin(identificador, password);
  }

  function handlePreviewRole(rol) {
    if (!import.meta.env.DEV || !loginDemo) return;
    setErrorInfo(null);
    onCambiarRol?.(rol);
    const { redirectTo } = loginDemo(rol);
    onSuccess?.();
    navigate(redirectTo, { replace: true });
  }

  const placeholderIdentificador =
    (rolEsperado && ROLE_PLACEHOLDERS[rolEsperado]) ||
    'Ej. usuario institucional o correo@ebbfeliciano.edu.ve';

  return (
    <div className={compact ? 'space-y-4' : 'space-y-5'}>
      {errorInfo && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <div className="flex-1 space-y-2">
              <p className="leading-snug">{errorInfo.mensaje}</p>
              {errorInfo.rolReal && ROLE_LABELS[errorInfo.rolReal] && onCambiarRol && (
                <button
                  type="button"
                  onClick={() => {
                    onCambiarRol(errorInfo.rolReal);
                    setErrorInfo(null);
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-red-300 bg-white px-2.5 py-1 text-xs font-semibold text-red-800 transition hover:bg-red-100"
                >
                  Cambiar a {ROLE_LABELS[errorInfo.rolReal]}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label
            htmlFor="login-identificador"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Usuario, correo o cédula
          </label>
          <div className="relative">
            <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="login-identificador"
              type="text"
              autoComplete="username"
              placeholder={placeholderIdentificador}
              value={identificador}
              onChange={(e) => setIdentificador(e.target.value)}
              disabled={cargando}
              className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20 focus:outline-none disabled:bg-slate-100"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="login-password"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Contraseña
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="login-password"
              type={mostrarPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Ingresa tu contraseña"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={cargando}
              className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-11 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20 focus:outline-none disabled:bg-slate-100"
            />
            <button
              type="button"
              onClick={() => setMostrarPassword((prev) => !prev)}
              className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer rounded-md p-1 text-slate-400 transition hover:text-slate-600 focus:ring-2 focus:ring-blue-700/20 focus:outline-none"
              aria-label={mostrarPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
            >
              {mostrarPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={cargando}
          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-navy-800 focus:ring-2 focus:ring-blue-700/30 focus:outline-none disabled:cursor-not-allowed disabled:opacity-65"
        >
          <KeyRound className="h-4 w-4 text-blue-200" />
          {cargando ? 'Validando credenciales...' : 'Iniciar Sesión'}
        </button>
      </form>

      {import.meta.env.DEV && (
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
          <div>
            <p className="mb-2 text-[11px] font-bold tracking-wider text-slate-600 uppercase">
              Vista previa sin backend (Solo Desarrollo)
            </p>
            <div className="grid grid-cols-2 gap-2">
              {DEMO_PREVIEW_ROLES.map(({ rol, label, Icono }) => (
                <button
                  key={rol}
                  type="button"
                  disabled={cargando}
                  onClick={() => handlePreviewRole(rol)}
                  className={`group flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-navy-900 shadow-2xs transition hover:border-blue-700 hover:bg-blue-50 disabled:opacity-50 ${
                    rol === 'ADMIN' ? 'col-span-2' : ''
                  }`}
                >
                  <Icono className="h-3.5 w-3.5 text-blue-700" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-slate-200 pt-2.5">
            <p className="mb-2 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              Prueba con backend local
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <button
                type="button"
                disabled={cargando}
                onClick={() => {
                  onCambiarRol?.('ADMIN');
                  setIdentificador('admin.feliciano');
                  setPassword('Admin2027!');
                  ejecutarLogin('admin.feliciano', 'Admin2027!', 'ADMIN');
                }}
                className="group flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-navy-900 shadow-2xs transition hover:border-navy-800 hover:bg-navy-900 hover:text-white disabled:opacity-50"
              >
                <UserCog className="h-3.5 w-3.5 text-blue-700 transition group-hover:text-blue-200" />
                Entrar como Admin
              </button>

              <button
                type="button"
                disabled={cargando}
                onClick={() => {
                  onCambiarRol?.('DIRECTOR');
                  setIdentificador('director.feliciano');
                  setPassword('Director2027!');
                  ejecutarLogin('director.feliciano', 'Director2027!', 'DIRECTOR');
                }}
                className="group flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-navy-900 shadow-2xs transition hover:border-navy-800 hover:bg-navy-900 hover:text-white disabled:opacity-50"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-blue-700 transition group-hover:text-blue-200" />
                Director
              </button>

              <button
                type="button"
                disabled={cargando}
                onClick={() => {
                  onCambiarRol?.('SECRETARIA');
                  setIdentificador('secretaria.feliciano');
                  setPassword('Secretaria2027!');
                  ejecutarLogin('secretaria.feliciano', 'Secretaria2027!', 'SECRETARIA');
                }}
                className="group flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-navy-900 shadow-2xs transition hover:border-navy-800 hover:bg-navy-900 hover:text-white disabled:opacity-50"
              >
                <UserCheck className="h-3.5 w-3.5 text-blue-700 transition group-hover:text-blue-200" />
                Secretaría
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}