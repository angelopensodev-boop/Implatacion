// src/layouts/DashboardLayout.jsx
import { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  Calendar,
  ClipboardCheck,
  FileSpreadsheet,
  GraduationCap,
  HardDriveUpload,
  Home,
  Layers,
  LogOut,
  Menu,
  MessageSquarePlus,
  Users,
  UserCheck,
  X,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

const MENU_POR_ROL = {
  ADMIN: [
    {
      seccion: 'Principal',
      items: [
        { label: 'Resumen General', to: '/director', end: true, icon: BarChart3 },
        { label: 'Alertas del Sistema', to: '/director/alertas', icon: AlertTriangle },
      ],
    },
    {
      seccion: 'Gestión Académica',
      items: [
        { label: 'Ciclos Escolares', to: '/director/ciclos', icon: Calendar },
        { label: 'Grados y Secciones', to: '/director/academico', icon: Layers },
        { label: 'Estudiantes', to: '/director/estudiantes', icon: GraduationCap },
        { label: 'Inscripciones', to: '/director/inscripciones', icon: ClipboardCheck },
        { label: 'Secciones de Emergencia', to: '/secretaria/secciones', icon: Layers },
      ],
    },
    {
      seccion: 'Supervisión Docente',
      items: [
        { label: 'Secciones y Nóminas', to: '/docente/secciones', icon: BookOpen },
        { label: 'Calificaciones', to: '/docente/notas', icon: FileSpreadsheet },
        { label: 'Novedades Escolares', to: '/docente/novedades', icon: MessageSquarePlus },
      ],
    },
    {
      seccion: 'Comunidad y Respaldos',
      items: [
        { label: 'Personal Institucional', to: '/director/personal', icon: UserCheck },
        { label: 'Representantes', to: '/director/representantes', icon: Users },
        { label: 'Respaldos Drive', to: '/director/respaldos', icon: HardDriveUpload },
      ],
    },
  ],
  DIRECTOR: [
    {
      seccion: 'Principal',
      items: [
        { label: 'Resumen General', to: '/director', end: true, icon: BarChart3 },
        { label: 'Alertas del Sistema', to: '/director/alertas', icon: AlertTriangle },
      ],
    },
    {
      seccion: 'Gestión Académica',
      items: [
        { label: 'Ciclos Escolares', to: '/director/ciclos', icon: Calendar },
        { label: 'Grados y Secciones', to: '/director/academico', icon: Layers },
        { label: 'Estudiantes', to: '/director/estudiantes', icon: GraduationCap },
        { label: 'Inscripciones', to: '/director/inscripciones', icon: ClipboardCheck },
      ],
    },
    {
      seccion: 'Comunidad y Respaldos',
      items: [
        { label: 'Personal Institucional', to: '/director/personal', icon: UserCheck },
        { label: 'Representantes', to: '/director/representantes', icon: Users },
        { label: 'Respaldos Drive', to: '/director/respaldos', icon: HardDriveUpload },
      ],
    },
  ],
  SECRETARIA: [
    {
      seccion: 'Gestión de Secretaría',
      items: [
        { label: 'Panel Secretaría', to: '/secretaria', end: true, icon: BarChart3 },
        { label: 'Representantes y Estudiantes', to: '/secretaria/estudiantes', icon: Users },
        { label: 'Inscripciones y Cupos', to: '/secretaria/inscripciones', icon: ClipboardCheck },
        { label: 'Secciones de Emergencia', to: '/secretaria/secciones', icon: Layers },
        { label: 'Alertas del Sistema', to: '/secretaria/alertas', icon: AlertTriangle },
      ],
    },
  ],
  DOCENTE: [
    {
      seccion: 'Módulo Docente',
      items: [
        {
          label: 'Mis Secciones y Nómina',
          to: '/docente/secciones',
          alsoActiveOn: ['/docente'],
          icon: BookOpen,
        },
        { label: 'Carga de Calificaciones', to: '/docente/notas', icon: FileSpreadsheet },
        { label: 'Registro de Novedades', to: '/docente/novedades', icon: MessageSquarePlus },
      ],
    },
  ],
  REPRESENTANTE: [
    {
      seccion: 'Portal Familiar',
      items: [
        { label: 'Mis Representados', to: '/representante', end: true, icon: Users },
        { label: 'Boletín y Novedades', to: '/representante/boletin', icon: BookOpen },
      ],
    },
  ],
};

const ROL_BADGES = {
  ADMIN: 'border-navy-900/30 bg-navy-900 text-white',
  DIRECTOR: 'border-navy-900/20 bg-navy-900/10 text-navy-900',
  SECRETARIA: 'border-blue-200 bg-blue-50 text-blue-800',
  DOCENTE: 'border-slate-300 bg-slate-100 text-slate-700',
  REPRESENTANTE: 'border-blue-200 bg-slate-50 text-navy-800',
};

const ROL_LABELS = {
  ADMIN: 'Administrador',
  DIRECTOR: 'Dirección',
  SECRETARIA: 'Secretaría',
  DOCENTE: 'Docente',
  REPRESENTANTE: 'Representante',
};

function obtenerIniciales(nombres, apellidos, fallback) {
  const n = String(nombres || '').trim()[0] || '';
  const a = String(apellidos || '').trim()[0] || '';
  if (n || a) return (n + a).toUpperCase();
  return String(fallback || 'U').trim().slice(0, 2).toUpperCase() || 'U';
}

export default function DashboardLayout() {
  const { usuario, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [menuAbiertoMovil, setMenuAbiertoMovil] = useState(false);
  const [cicloActivo, setCicloActivo] = useState(null);
  const [cargandoCiclo, setCargandoCiclo] = useState(true);

  const rolActual = String(usuario?.nombre_rol || usuario?.rol || '').toUpperCase();
  const seccionesMenu = useMemo(() => MENU_POR_ROL[rolActual] || [], [rolActual]);

  const tituloModuloActual = useMemo(() => {
    const todos = seccionesMenu.flatMap((grupo) => grupo.items);
    const coincidenciaExacta = todos.find(
      (item) =>
        item.to === location.pathname ||
        (Array.isArray(item.alsoActiveOn) && item.alsoActiveOn.includes(location.pathname))
    );
    if (coincidenciaExacta) return coincidenciaExacta.label;

    const coincidenciaPrefijo = todos.find(
      (item) => !item.end && location.pathname.startsWith(`${item.to}/`)
    );
    return coincidenciaPrefijo?.label || 'Panel Institucional';
  }, [seccionesMenu, location.pathname]);

  useEffect(() => {
    let montado = true;
    async function cargarCicloActivo() {
      const tokenActual = localStorage.getItem('token') || '';
      if (import.meta.env.DEV && tokenActual.startsWith('preview.')) {
        if (montado) {
          setCicloActivo({ nombre: '2026-2027 (Demo)', estado: 'ACTIVO' });
          setCargandoCiclo(false);
        }
        return;
      }

      setCargandoCiclo(true);
      try {
        const { data } = await api.get('/ciclos/activo');
        if (montado) setCicloActivo(data);
      } catch {
        if (montado) setCicloActivo(null);
      } finally {
        if (montado) setCargandoCiclo(false);
      }
    }
    cargarCicloActivo();

    function handleCicloActualizado() {
      cargarCicloActivo();
    }
    window.addEventListener('ciclo-actualizado', handleCicloActualizado);

    return () => {
      montado = false;
      window.removeEventListener('ciclo-actualizado', handleCicloActualizado);
    };
  }, []);

  useEffect(() => {
    if (!menuAbiertoMovil) return undefined;
    function handleKeyDown(e) {
      if (e.key === 'Escape') setMenuAbiertoMovil(false);
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [menuAbiertoMovil]);

  // Bloquear scroll del fondo mientras el drawer móvil está abierto
  useEffect(() => {
    document.body.style.overflow = menuAbiertoMovil ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [menuAbiertoMovil]);

  function handleLogout() {
    setMenuAbiertoMovil(false);
    logout();
    navigate('/login', { replace: true });
  }

  const nombreMostrar =
    [usuario?.nombres, usuario?.apellidos].filter(Boolean).join(' ').trim() ||
    usuario?.nombre_usuario ||
    'Usuario';
  const inicialesUsuario = obtenerIniciales(
    usuario?.nombres,
    usuario?.apellidos,
    usuario?.nombre_usuario
  );

  const sidebarContenido = (
    <div className="flex h-full flex-col bg-gradient-to-b from-navy-950 via-navy-900 to-navy-950 text-white">
      {/* Marca institucional */}
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
        <Link
          to="/"
          onClick={() => setMenuAbiertoMovil(false)}
          className="flex items-center gap-3"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-blue-200">
            <GraduationCap className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <p className="text-sm font-bold tracking-tight text-white">Feliciano Rodríguez</p>
            <p className="text-[11px] font-medium tracking-wide text-blue-200">Gestión Escolar</p>
          </div>
        </Link>

        <button
          type="button"
          onClick={() => setMenuAbiertoMovil(false)}
          className="cursor-pointer rounded-lg p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white lg:hidden"
          aria-label="Cerrar menú"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Menú agrupado por rol */}
      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-5" aria-label="Navegación principal">
        {seccionesMenu.map((grupo) => (
          <div key={grupo.seccion} className="space-y-1">
            <p className="mb-1.5 px-3 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
              {grupo.seccion}
            </p>

            {grupo.items.map((item) => {
              const Icono = item.icon;
              const extraActive =
                Array.isArray(item.alsoActiveOn) && item.alsoActiveOn.includes(location.pathname);

              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMenuAbiertoMovil(false)}
                  className={({ isActive }) => {
                    const activo = isActive || extraActive;
                    return `group flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm transition ${
                      activo
                        ? 'bg-white font-semibold text-navy-950 shadow-sm'
                        : 'font-medium text-slate-300 hover:bg-white/10 hover:text-white'
                    }`;
                  }}
                >
                  {({ isActive }) => {
                    const activo = isActive || extraActive;
                    return (
                      <>
                        <Icono
                          className={`h-4 w-4 shrink-0 transition ${
                            activo
                              ? 'text-blue-700'
                              : 'text-slate-400 group-hover:text-blue-200'
                          }`}
                        />
                        <span className="truncate">{item.label}</span>
                      </>
                    );
                  }}
                </NavLink>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Enlace al portal y cierre de sesión */}
      <div className="space-y-1.5 border-t border-white/10 p-3.5">
        <Link
          to="/"
          onClick={() => setMenuAbiertoMovil(false)}
          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-300 transition hover:bg-white/10 hover:text-white"
        >
          <Home className="h-4 w-4 text-blue-300" />
          Volver al Portal Público
        </Link>

        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-200 transition hover:bg-red-500/20 hover:text-red-100"
        >
          <LogOut className="h-4 w-4 text-slate-400" />
          Cerrar Sesión
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-100 font-sans text-slate-800">
      {/* Sidebar fijo a altura de pantalla en escritorio */}
      <aside className="sticky top-0 hidden h-screen w-68 shrink-0 border-r border-navy-950/20 lg:block">
        {sidebarContenido}
      </aside>

      {/* Drawer móvil */}
      {menuAbiertoMovil && (
        <div
          className="fixed inset-0 z-40 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menú lateral de navegación"
        >
          <div
            className="fixed inset-0 bg-navy-950/60 backdrop-blur-xs"
            onClick={() => setMenuAbiertoMovil(false)}
          />
          <div className="relative z-50 h-full w-72 max-w-[85vw] shadow-2xl">
            {sidebarContenido}
          </div>
        </div>
      )}

      {/* Columna principal */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Cabecera superior */}
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 px-4 py-3 shadow-xs backdrop-blur-md sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Izquierda: botón móvil + título del módulo + ciclo activo */}
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMenuAbiertoMovil(true)}
                aria-expanded={menuAbiertoMovil}
                className="cursor-pointer rounded-xl border border-slate-200 p-2 text-navy-900 transition hover:bg-slate-100 lg:hidden"
                aria-label="Abrir menú"
              >
                <Menu className="h-5 w-5" />
              </button>

              <div className="min-w-0">
                <h1 className="truncate text-base font-bold tracking-tight text-navy-950 sm:text-lg">
                  {tituloModuloActual}
                </h1>
              </div>

              <div className="hidden items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-navy-900 md:inline-flex">
                <Calendar className="h-3.5 w-3.5 text-blue-700" />
                <span>
                  Ciclo:{' '}
                  {cargandoCiclo
                    ? 'Cargando...'
                    : cicloActivo
                      ? cicloActivo.nombre
                      : 'Sin ciclo activo'}
                </span>
                {cicloActivo?.estado === 'ACTIVO' && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    ACTIVO
                  </span>
                )}
              </div>
            </div>

            {/* Derecha: perfil de usuario con iniciales y acceso rápido a salir */}
            <div className="flex items-center gap-2.5 sm:gap-3">
              <div className="hidden text-right sm:block">
                <p className="text-sm font-bold text-navy-950">{nombreMostrar}</p>
                <span
                  className={`mt-0.5 inline-block rounded-full border px-2 py-0.5 text-[10px] font-bold tracking-wide uppercase ${
                    ROL_BADGES[rolActual] || 'border-slate-300 bg-slate-100 text-slate-700'
                  }`}
                >
                  {ROL_LABELS[rolActual] || rolActual}
                </span>
              </div>

              <div
                title={`${nombreMostrar} (${ROL_LABELS[rolActual] || rolActual})`}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-navy-900 text-xs font-bold tracking-wide text-white ring-2 ring-slate-200"
              >
                {inicialesUsuario}
              </div>

              <button
                type="button"
                onClick={handleLogout}
                title="Cerrar sesión"
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700 sm:px-3"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Salir</span>
              </button>
            </div>
          </div>

          {/* Píldora de ciclo en móvil */}
          <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2 md:hidden">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
              <Calendar className="h-3.5 w-3.5 text-blue-700" />
              Ciclo:{' '}
              <strong className="text-navy-900">
                {cargandoCiclo
                  ? 'Cargando...'
                  : cicloActivo
                    ? cicloActivo.nombre
                    : 'Sin ciclo activo'}
              </strong>
            </span>
            {cicloActivo?.estado === 'ACTIVO' && (
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                ACTIVO
              </span>
            )}
          </div>
        </header>

        {/* Contenido de la ruta activa */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet context={{ cicloActivo }} />
        </main>
      </div>
    </div>
  );
}
