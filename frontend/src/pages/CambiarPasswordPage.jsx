// src/pages/CambiarPasswordPage.jsx
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  Lock,
  LogOut,
  ShieldCheck,
  User,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

const ROLE_LABELS = {
  ADMIN: 'Administrador',
  DIRECTOR: 'Dirección',
  SECRETARIA: 'Secretaría',
  DOCENTE: 'Docente',
  REPRESENTANTE: 'Representante',
};

export default function CambiarPasswordPage() {
  const { token, usuario, actualizarUsuario, logout, getHomeRouteForRole } = useAuth();
  const navigate = useNavigate();

  const [passwordActual, setPasswordActual] = useState('');
  const [passwordNueva, setPasswordNueva] = useState('');
  const [passwordConfirmar, setPasswordConfirmar] = useState('');

  const [verActual, setVerActual] = useState(false);
  const [verNueva, setVerNueva] = useState(false);
  const [verConfirmar, setVerConfirmar] = useState(false);

  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');

  const rolActual = String(usuario?.nombre_rol || usuario?.rol || '').toUpperCase();
  const etiquetaRol = ROLE_LABELS[rolActual] || rolActual || 'Usuario';
  const nombreUsuarioMostrar =
    [usuario?.nombres, usuario?.apellidos].filter(Boolean).join(' ').trim() ||
    usuario?.nombre_usuario ||
    usuario?.correo ||
    'Usuario';

  const cumpleLongitud = passwordNueva.length >= 8;
  const cumpleDistinta =
    passwordActual.length > 0 && passwordNueva.length > 0 && passwordNueva !== passwordActual;
  const cumpleCoincidencia =
    passwordNueva.length > 0 &&
    passwordConfirmar.length > 0 &&
    passwordNueva === passwordConfirmar;

  const requisitos = [
    { label: 'Mínimo 8 caracteres en la nueva contraseña', cumplido: cumpleLongitud },
    { label: 'Distinta a la contraseña actual o temporal', cumplido: cumpleDistinta },
    { label: 'La nueva contraseña y su confirmación coinciden', cumplido: cumpleCoincidencia },
  ];

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (!passwordActual || !passwordNueva || !passwordConfirmar) {
      setError('Por favor, completa todos los campos para continuar.');
      return;
    }

    if (passwordNueva.length < 8) {
      setError('La nueva contraseña debe tener al menos 8 caracteres.');
      return;
    }

    if (passwordNueva === passwordActual) {
      setError('La nueva contraseña debe ser diferente a la contraseña actual.');
      return;
    }

    if (passwordNueva !== passwordConfirmar) {
      setError('La confirmación no coincide con la nueva contraseña.');
      return;
    }

    setCargando(true);
    try {
      const esModoPreview = Boolean(
        import.meta.env.DEV && typeof token === 'string' && token.startsWith('preview.')
      );

      if (!esModoPreview) {
        await api.patch('/auth/cambiar-password', {
          password_actual: passwordActual,
          password_nueva: passwordNueva,
        });
      }

      actualizarUsuario({ debe_cambiar_password: 0 });
      navigate(getHomeRouteForRole(rolActual), { replace: true });
    } catch (err) {
      if (err.response?.data?.mensaje) {
        setError(err.response.data.mensaje);
      } else if (!err.response) {
        setError(
          'No se pudo conectar con el servidor. Verifica tu conexión o que el servidor esté activo.'
        );
      } else {
        setError('Ocurrió un error inesperado al actualizar tu contraseña.');
      }
    } finally {
      setCargando(false);
    }
  }

  function handleLogout() {
    logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-100 px-4 py-8 font-sans sm:px-6">
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
        {/* Cabecera institucional */}
        <header className="relative overflow-hidden bg-gradient-to-br from-navy-950 via-navy-900 to-navy-800 px-6 py-6 text-white sm:px-8">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-20"
            style={{
              backgroundImage: 'radial-gradient(rgba(255,255,255,0.35) 1px, transparent 1px)',
              backgroundSize: '24px 24px',
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-16 -right-16 h-48 w-48 rounded-full bg-blue-500/15 blur-3xl"
          />

          <div className="relative z-10 flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white backdrop-blur-sm">
              <GraduationCap className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold tracking-wider text-blue-200 uppercase">
                Sistema de Gestión Escolar
              </p>
              <h1 className="truncate text-base font-extrabold tracking-tight text-white sm:text-lg">
                E.B.B. Maestro Feliciano Rodríguez
              </h1>
            </div>
          </div>

          <div className="relative z-10 mt-5 flex items-start gap-2.5 rounded-xl border border-white/15 bg-white/10 p-3.5 text-xs text-slate-200 backdrop-blur-sm">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-200" />
            <p className="leading-relaxed">
              Por seguridad en tu primer ingreso, debes establecer una contraseña personal antes de
              acceder a tu panel institucional.
            </p>
          </div>
        </header>

        {/* Cuerpo del formulario */}
        <main className="p-6 sm:p-8">
          <div className="mb-5">
            <h2 className="text-xl font-extrabold tracking-tight text-navy-950 sm:text-2xl">
              Actualizar Contraseña
            </h2>
            <div className="mt-2 h-1 w-14 rounded-full bg-blue-700" />
          </div>

          {/* Identificación del usuario autenticado */}
          <div className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-navy-900 text-white">
                <User className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-navy-950">{nombreUsuarioMostrar}</p>
                {usuario?.nombre_usuario && (
                  <p className="truncate text-xs text-slate-500">@{usuario.nombre_usuario}</p>
                )}
              </div>
            </div>

            <span className="shrink-0 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-navy-900 uppercase">
              {etiquetaRol}
            </span>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <p className="leading-snug">{error}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {/* Contraseña actual / temporal */}
            <div>
              <label
                htmlFor="password-actual"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Contraseña actual / temporal
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="password-actual"
                  type={verActual ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Ingresa la contraseña proporcionada"
                  value={passwordActual}
                  onChange={(e) => setPasswordActual(e.target.value)}
                  disabled={cargando}
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-11 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20 focus:outline-none disabled:bg-slate-100"
                />
                <button
                  type="button"
                  onClick={() => setVerActual((prev) => !prev)}
                  className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer rounded-md p-1 text-slate-400 transition hover:text-slate-600 focus:ring-2 focus:ring-blue-700/20 focus:outline-none"
                  aria-label={verActual ? 'Ocultar contraseña actual' : 'Ver contraseña actual'}
                >
                  {verActual ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {/* Nueva contraseña */}
            <div>
              <label
                htmlFor="password-nueva"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Nueva contraseña
              </label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="password-nueva"
                  type={verNueva ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Mínimo 8 caracteres"
                  value={passwordNueva}
                  onChange={(e) => setPasswordNueva(e.target.value)}
                  disabled={cargando}
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-11 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20 focus:outline-none disabled:bg-slate-100"
                />
                <button
                  type="button"
                  onClick={() => setVerNueva((prev) => !prev)}
                  className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer rounded-md p-1 text-slate-400 transition hover:text-slate-600 focus:ring-2 focus:ring-blue-700/20 focus:outline-none"
                  aria-label={verNueva ? 'Ocultar nueva contraseña' : 'Ver nueva contraseña'}
                >
                  {verNueva ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {/* Confirmar nueva contraseña */}
            <div>
              <label
                htmlFor="password-confirmar"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Confirmar nueva contraseña
              </label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="password-confirmar"
                  type={verConfirmar ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Repite tu nueva contraseña"
                  value={passwordConfirmar}
                  onChange={(e) => setPasswordConfirmar(e.target.value)}
                  disabled={cargando}
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-11 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20 focus:outline-none disabled:bg-slate-100"
                />
                <button
                  type="button"
                  onClick={() => setVerConfirmar((prev) => !prev)}
                  className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer rounded-md p-1 text-slate-400 transition hover:text-slate-600 focus:ring-2 focus:ring-blue-700/20 focus:outline-none"
                  aria-label={
                    verConfirmar
                      ? 'Ocultar confirmación de contraseña'
                      : 'Ver confirmación de contraseña'
                  }
                >
                  {verConfirmar ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {/* Indicador en vivo de requisitos */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <p className="mb-2 text-xs font-bold tracking-wide text-slate-600 uppercase">
                Requisitos de seguridad
              </p>
              <ul className="space-y-1.5">
                {requisitos.map((req) => (
                  <li
                    key={req.label}
                    className={`flex items-center gap-2 text-xs font-medium transition ${req.cumplido ? 'text-emerald-700' : 'text-slate-500'
                      }`}
                  >
                    {req.cumplido ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                      <span
                        aria-hidden="true"
                        className="mx-0.5 h-3 w-3 shrink-0 rounded-full border-2 border-slate-300"
                      />
                    )}
                    <span>{req.label}</span>
                  </li>
                ))}
              </ul>
            </div>

            <button
              type="submit"
              disabled={cargando}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-navy-800 focus:ring-2 focus:ring-blue-700/30 focus:outline-none disabled:cursor-not-allowed disabled:opacity-65"
            >
              <KeyRound className="h-4 w-4 text-blue-200" />
              {cargando ? 'Actualizando contraseña...' : 'Guardar nueva contraseña y continuar'}
            </button>
          </form>

          <div className="mt-5 flex justify-center border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={handleLogout}
              disabled={cargando}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-navy-900 disabled:opacity-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              Cerrar sesión
            </button>
          </div>
        </main>
      </div>

      <p className="mt-5 text-center text-[11px] font-medium text-slate-500">
        Parroquia Cuara · Municipio Jiménez, Edo. Lara
      </p>
    </div>
  );
}
