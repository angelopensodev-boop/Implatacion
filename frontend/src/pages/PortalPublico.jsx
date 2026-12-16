// src/pages/PortalPublico.jsx
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  BookOpen,
  Building2,
  Compass,
  Eye,
  FileCheck2,
  GraduationCap,
  Image as ImageIcon,
  Info,
  LogIn,
  Menu,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import LoginForm from '../components/LoginForm';

const FALLBACK_INFO_ADICIONAL =
  'Institución educativa pública nacional adscrita al Ministerio del Poder Popular para la Educación (MPPE), honrando la memoria y vocación pedagógica del Maestro Feliciano Rodríguez. Ubicación geográfica: Caserío El Molino, Carretera vía Sanare (Km 7), sector cercano al estadio local, Parroquia Cuara, Municipio Jiménez, Estado Lara.';

const FALLBACK_MISION =
  'Brindar educación pública, gratuita e integral a los niños y niñas de la comunidad de El Molino y la Parroquia Cuara en los niveles de Educación Inicial y Educación Primaria Bolivariana, fomentando valores humanistas, identidad cultural larense, pensamiento crítico, convivencia solidaria y corresponsabilidad entre escuela, familia y comunidad.';

const FALLBACK_VISION =
  'Consolidarse como una Escuela Básica Bolivariana modelo en el Municipio Jiménez del Estado Lara, reconocida por su calidad pedagógica, inclusión educativa, arraigo comunitario y formación de ciudadanos íntegros, participativos y comprometidos con el desarrollo sustentable de su región y del país.';

const FOTOS_RESPALDO = [
  {
    url: '',
    titulo: 'Entrada principal — Caserío El Molino, Parroquia Cuara',
    orden: 1,
  },
  {
    url: '',
    titulo: 'Patio cívico y áreas pedagógicas integrales',
    orden: 2,
  },
  {
    url: '',
    titulo: 'Espacio de lectura y recursos para el aprendizaje',
    orden: 3,
  },
];

function LightboxModal({ foto, onClose }) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [foto?.url]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/80 p-4 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="lightbox-titulo"
    >
      <div
        className="w-full max-w-3xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between bg-navy-900 px-5 py-3.5 text-white">
          <p id="lightbox-titulo" className="font-semibold tracking-tight">
            {foto.titulo || 'Vista institucional'}
          </p>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
            aria-label="Cerrar imagen"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="bg-slate-900">
          {!imgError && foto.url ? (
            <img
              src={foto.url}
              alt={foto.titulo || 'Vista institucional'}
              onError={() => setImgError(true)}
              className="max-h-[72vh] w-full object-contain"
            />
          ) : (
            <div className="flex min-h-64 items-center justify-center p-8 text-center text-white">
              <div>
                <ImageIcon className="mx-auto mb-2.5 h-10 w-10 text-blue-300" />
                <p className="text-base font-semibold">{foto.titulo || 'Vista institucional'}</p>
                <p className="mt-1 text-xs text-slate-400">
                  Imagen no disponible en este momento.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function GalleryCard({ foto, onSelect }) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [foto?.url]);

  return (
    <button
      type="button"
      onClick={() => onSelect(foto)}
      className="group flex h-full w-full cursor-pointer flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-left shadow-sm transition duration-300 hover:-translate-y-1 hover:border-navy-700/40 hover:shadow-lg"
    >
      <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden bg-gradient-to-br from-navy-900 via-navy-800 to-slate-700">
        {!imgError && foto.url ? (
          <img
            src={foto.url}
            alt={foto.titulo || 'Instalaciones escolares'}
            onError={() => setImgError(true)}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-6 text-center text-white/90">
            <div className="flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-white/10">
              <ImageIcon className="h-5 w-5 text-blue-200" />
            </div>
            <span className="text-xs font-medium tracking-wide text-slate-200">
              Fotografía institucional
            </span>
          </div>
        )}

        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-navy-950/70 via-transparent to-transparent opacity-80 transition group-hover:opacity-95" />

        {foto.orden !== undefined && (
          <span className="absolute top-3 left-3 rounded-full border border-white/20 bg-navy-950/75 px-2.5 py-0.5 text-xs font-semibold text-slate-100 backdrop-blur-sm">
            #{foto.orden}
          </span>
        )}
      </div>

      <div className="flex flex-1 items-center justify-between gap-3 px-4 py-3.5">
        <p className="line-clamp-2 text-sm font-semibold text-navy-900">
          {foto.titulo || 'Galería escolar'}
        </p>
        <span className="shrink-0 text-xs font-semibold text-blue-700 group-hover:underline">
          Ampliar
        </span>
      </div>
    </button>
  );
}

function WelcomeImage({ foto, fallbackTitle, cargando, className = '' }) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [foto?.url]);

  if (cargando) {
    return <div className={`animate-pulse bg-slate-200 ${className}`} />;
  }

  if (!imgError && foto?.url) {
    return (
      <img
        src={foto.url}
        alt={foto.titulo || fallbackTitle}
        onError={() => setImgError(true)}
        className={`object-cover ${className}`}
      />
    );
  }

  return (
    <div
      className={`flex flex-col items-center justify-center bg-gradient-to-br from-navy-900 via-navy-800 to-slate-700 p-6 text-center text-white ${className}`}
    >
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-white/20 bg-white/10">
        <Building2 className="h-6 w-6 text-blue-200" />
      </div>
      <p className="max-w-sm text-sm font-semibold text-white sm:text-base">
        {foto?.titulo || fallbackTitle}
      </p>
      <p className="mt-1 text-xs text-slate-300">
        Parroquia Cuara · Municipio Jiménez, Edo. Lara
      </p>
    </div>
  );
}

const MODULOS_PORTAL = [
  {
    titulo: 'Dirección',
    descripcion:
      'Control de ciclos escolares, matrícula, grados, secciones, personal docente, alertas del sistema, estadísticas y respaldo en Google Drive.',
    Icono: ShieldCheck,
  },
  {
    titulo: 'Secretaría',
    descripcion:
      'Registro de estudiantes y representantes, creación de cuentas de acceso, inscripción por cupos, checklist de documentos y secciones de emergencia.',
    Icono: FileCheck2,
  },
  {
    titulo: 'Docentes',
    descripcion:
      'Consulta organizada de estudiantes asignados por sección y turno, carga de calificaciones por lapso y registro de novedades escolares.',
    Icono: UserCheck,
  },
  {
    titulo: 'Representantes',
    descripcion:
      'Acceso independiente para padre, madre o tutor para consultar hijos inscritos, sección, docente guía, recaudos, calificaciones y novedades.',
    Icono: Users,
  },
];

export default function PortalPublico() {
  const { isAuthenticated, usuario, getHomeRouteForRole } = useAuth();

  const [portal, setPortal] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [modalLoginAbierto, setModalLoginAbierto] = useState(false);
  const [fotoActiva, setFotoActiva] = useState(null);
  const [menuAbierto, setMenuAbierto] = useState(false);

  async function cargarPortal() {
    setCargando(true);
    setError('');
    try {
      const { data } = await api.get('/portal');
      setPortal(data);
    } catch (err) {
      setError(
        err.response?.data?.mensaje ||
        'No se pudo cargar la información institucional. Verifica que el backend esté activo.'
      );
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    cargarPortal();
  }, []);

  // Cerrar modales y menú con tecla Escape
  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        setModalLoginAbierto(false);
        setFotoActiva(null);
        setMenuAbierto(false);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Bloquear scroll del fondo mientras haya un modal abierto
  useEffect(() => {
    document.body.style.overflow = modalLoginAbierto || fotoActiva ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [modalLoginAbierto, fotoActiva]);

  // Normalizar galeria_fotos (soporta { fotos: [...] }, [...], o JSON string)
  const fotos = (() => {
    if (!portal?.galeria_fotos) return [];
    let raw = portal.galeria_fotos;
    if (typeof raw === 'string') {
      try {
        raw = JSON.parse(raw);
      } catch {
        return [];
      }
    }
    const lista = Array.isArray(raw) ? raw : Array.isArray(raw?.fotos) ? raw.fotos : [];
    return [...lista].sort((a, b) => (a.orden ?? 999) - (b.orden ?? 999));
  })();

  const fotosGaleria = fotos.length > 0 ? fotos : FOTOS_RESPALDO;
  const nombreInstitucion = portal?.nombre_institucion || 'E.B.B. Maestro Feliciano Rodríguez';

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-800">
      {/* Barra de navegación limpia (blanco + azul marino) */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 shadow-sm backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
          <a href="#inicio" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-900 text-white shadow-sm">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-tight text-navy-950 sm:text-base">
                {nombreInstitucion}
              </p>
              <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                Portal Institucional
              </p>
            </div>
          </a>

          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex">
            <a href="#institucion" className="transition hover:text-navy-900">
              Institución
            </a>
            <a href="#mision-vision" className="transition hover:text-navy-900">
              Misión y Visión
            </a>
            <a href="#servicios" className="transition hover:text-navy-900">
              Servicios
            </a>
            <a href="#galeria" className="transition hover:text-navy-900">
              Galería
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            {isAuthenticated ? (
              <Link
                to={getHomeRouteForRole(usuario?.nombre_rol)}
                className="inline-flex items-center gap-2 rounded-xl bg-navy-900 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-navy-800"
              >
                <ShieldCheck className="h-4 w-4" />
                <span className="hidden sm:inline">Ir a mi Panel</span>
                <span className="sm:hidden">Panel</span>
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => setModalLoginAbierto(true)}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-navy-900 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-navy-800"
              >
                <LogIn className="h-4 w-4" />
                <span className="hidden sm:inline">Acceso al Sistema</span>
                <span className="sm:hidden">Acceder</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setMenuAbierto((prev) => !prev)}
              aria-expanded={menuAbierto}
              className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-700 transition hover:bg-slate-100 md:hidden"
              aria-label="Abrir menú de navegación"
            >
              {menuAbierto ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Menú desplegable móvil */}
        {menuAbierto && (
          <nav className="border-t border-slate-200 bg-white px-4 py-3 md:hidden">
            <div className="flex flex-col space-y-1 text-sm font-medium text-slate-700">
              <a
                href="#institucion"
                onClick={() => setMenuAbierto(false)}
                className="rounded-lg px-3 py-2 hover:bg-slate-100 hover:text-navy-900"
              >
                Institución
              </a>
              <a
                href="#mision-vision"
                onClick={() => setMenuAbierto(false)}
                className="rounded-lg px-3 py-2 hover:bg-slate-100 hover:text-navy-900"
              >
                Misión y Visión
              </a>
              <a
                href="#servicios"
                onClick={() => setMenuAbierto(false)}
                className="rounded-lg px-3 py-2 hover:bg-slate-100 hover:text-navy-900"
              >
                Servicios del Sistema
              </a>
              <a
                href="#galeria"
                onClick={() => setMenuAbierto(false)}
                className="rounded-lg px-3 py-2 hover:bg-slate-100 hover:text-navy-900"
              >
                Galería Institucional
              </a>
            </div>
          </nav>
        )}
      </header>

      {/* Hero institucional centrado */}
      <section
        id="inicio"
        className="relative overflow-hidden bg-gradient-to-br from-navy-950 via-navy-900 to-navy-800 text-white"
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage: 'radial-gradient(rgba(255,255,255,0.35) 1px, transparent 1px)',
            backgroundSize: '28px 28px',
          }}
        />
        <div className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-blue-500/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-slate-400/10 blur-3xl" />

        <div className="relative mx-auto max-w-7xl px-4 pt-16 pb-12 sm:px-6 sm:pt-24 sm:pb-14 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-xs font-semibold tracking-wider text-blue-100 uppercase backdrop-blur-sm">
              <Award className="h-3.5 w-3.5 text-blue-200" />
              Educación Básica Bolivariana
            </span>

            <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-white sm:text-5xl sm:leading-tight">
              {nombreInstitucion}
            </h1>

            <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-slate-200 sm:text-lg">
              Formación integral con valores humanos, excelencia académica y gestión escolar
              organizada para acompañar a estudiantes, docentes y familias.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
              {isAuthenticated ? (
                <Link
                  to={getHomeRouteForRole(usuario?.nombre_rol)}
                  className="inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-bold text-navy-950 shadow-md transition hover:bg-slate-100"
                >
                  <ShieldCheck className="h-4 w-4 text-navy-800" />
                  Entrar al Panel ({usuario?.nombre_rol})
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => setModalLoginAbierto(true)}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-bold text-navy-950 shadow-md transition hover:bg-slate-100"
                >
                  <LogIn className="h-4 w-4 text-navy-800" />
                  Acceso al Sistema
                </button>
              )}

              <a
                href="#institucion"
                className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-5 py-3 text-sm font-semibold text-white backdrop-blur-sm transition hover:bg-white/20"
              >
                <BookOpen className="h-4 w-4 text-blue-200" />
                Conocer la Institución
              </a>
            </div>
          </div>
        </div>
      </section>

      <main>
        {/* Aviso discreto de error de conexión */}
        {error && (
          <div className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
            <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-slate-300 bg-slate-100 p-5 text-slate-700 shadow-xs sm:flex-row sm:items-center">
              <div className="flex items-start gap-3">
                <Info className="mt-0.5 h-5 w-5 shrink-0 text-navy-800" />
                <div>
                  <p className="font-semibold text-navy-950">
                    No fue posible consultar el portal en vivo
                  </p>
                  <p className="text-sm text-slate-600">{error}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={cargarPortal}
                className="inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-xl bg-navy-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-navy-800"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Reintentar
              </button>
            </div>
          </div>
        )}

        {/* 1. Sección Bienvenida / Información Institucional */}
        <section id="institucion" className="scroll-mt-20 bg-white py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid items-center gap-12 lg:grid-cols-12">
              <div className="lg:col-span-6">
                <h2 className="text-2xl font-extrabold text-navy-950 sm:text-3xl">
                  Compromiso educativo y formación en valores
                </h2>
                <div className="mt-3.5 h-1 w-14 rounded-full bg-blue-700" />

                {cargando ? (
                  <div className="mt-6 space-y-3">
                    <div className="h-4 w-full animate-pulse rounded bg-slate-200" />
                    <div className="h-4 w-5/6 animate-pulse rounded bg-slate-200" />
                    <div className="h-4 w-4/6 animate-pulse rounded bg-slate-100" />
                  </div>
                ) : (
                  <p className="mt-6 whitespace-pre-line text-base leading-relaxed text-slate-600">
                    {portal?.informacion_adicional || FALLBACK_INFO_ADICIONAL}
                  </p>
                )}

                {portal?.ultima_actualizacion && (
                  <p className="mt-5 inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-500">
                    <Info className="h-3.5 w-3.5 text-navy-800" />
                    Información actualizada:{' '}
                    {new Date(portal.ultima_actualizacion).toLocaleDateString('es-VE', {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                    })}
                  </p>
                )}
              </div>

              {/* Tarjeta fotográfica limpia y amplia sin superposición */}
              <div className="lg:col-span-6">
                <div className="overflow-hidden rounded-2xl border border-slate-200 shadow-lg">
                  <WelcomeImage
                    foto={fotosGaleria[0]}
                    fallbackTitle="Entrada principal — Caserío El Molino, Parroquia Cuara"
                    cargando={cargando}
                    className="aspect-[16/10] w-full"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. Misión y Visión */}
        <section
          id="mision-vision"
          className="scroll-mt-20 border-y border-slate-200 bg-slate-100/80 py-16 sm:py-20"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mb-10 text-center">
              <h2 className="text-2xl font-extrabold text-navy-950 sm:text-3xl">
                Nuestra Misión y Visión
              </h2>
              <div className="mx-auto mt-3.5 h-1 w-14 rounded-full bg-blue-700" />
            </div>

            {cargando ? (
              <div className="grid gap-6 md:grid-cols-2">
                {[0, 1].map((idx) => (
                  <div
                    key={idx}
                    className="h-56 animate-pulse rounded-2xl border border-slate-200 bg-white p-7"
                  >
                    <div className="mb-4 h-6 w-32 rounded bg-slate-200" />
                    <div className="space-y-2.5">
                      <div className="h-4 w-full rounded bg-slate-100" />
                      <div className="h-4 w-5/6 rounded bg-slate-100" />
                      <div className="h-4 w-4/6 rounded bg-slate-100" />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid gap-6 md:grid-cols-2">
                <article className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm transition hover:shadow-md">
                  <div className="mb-5 flex items-center gap-3.5">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-navy-900 text-white">
                      <Compass className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-navy-950">Misión</h3>
                      <p className="text-xs font-medium text-slate-500">Propósito formativo</p>
                    </div>
                  </div>
                  <p className="whitespace-pre-line leading-relaxed text-slate-600">
                    {portal?.mision || FALLBACK_MISION}
                  </p>
                </article>

                <article className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm transition hover:shadow-md">
                  <div className="mb-5 flex items-center gap-3.5">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-700 text-white">
                      <Eye className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-navy-950">Visión</h3>
                      <p className="text-xs font-medium text-slate-500">Horizonte institucional</p>
                    </div>
                  </div>
                  <p className="whitespace-pre-line leading-relaxed text-slate-600">
                    {portal?.vision || FALLBACK_VISION}
                  </p>
                </article>
              </div>
            )}
          </div>
        </section>

        {/* 3. Servicios / Módulos por Rol */}
        <section id="servicios" className="scroll-mt-20 bg-white py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mb-10 text-center">
              <h2 className="text-2xl font-extrabold text-navy-950 sm:text-3xl">
                Accesos y Servicios del Sistema
              </h2>
              <div className="mx-auto mt-3.5 h-1 w-14 rounded-full bg-blue-700" />
            </div>

            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {MODULOS_PORTAL.map(({ titulo, descripcion, Icono }) => (
                <article
                  key={titulo}
                  className="rounded-2xl border border-slate-200 bg-slate-50 p-6 transition duration-300 hover:-translate-y-1 hover:border-navy-800/40 hover:bg-white hover:shadow-md"
                >
                  <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-navy-900 text-white">
                    <Icono className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-bold text-navy-950">{titulo}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{descripcion}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* 4. Banner de acceso institucional */}
        <section className="bg-gradient-to-r from-navy-950 via-navy-900 to-navy-800 py-14 text-white">
          <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
            <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              ¿Formas parte de nuestra comunidad educativa?
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base">
              Personal directivo, secretaría, docentes y representantes pueden ingresar con sus
              credenciales institucionales para consultar matrícula, notas, novedades y recaudos.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              {isAuthenticated ? (
                <Link
                  to={getHomeRouteForRole(usuario?.nombre_rol)}
                  className="inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-bold text-navy-950 shadow-sm transition hover:bg-slate-100"
                >
                  <ShieldCheck className="h-4 w-4 text-navy-800" />
                  Ir a mi Panel
                </Link>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setModalLoginAbierto(true)}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-bold text-navy-950 shadow-sm transition hover:bg-slate-100"
                  >
                    <LogIn className="h-4 w-4 text-navy-800" />
                    Iniciar Sesión
                  </button>
                  <Link
                    to="/login"
                    className="inline-flex items-center gap-2 rounded-xl border border-white/30 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
                  >
                    Ir a pantalla completa
                  </Link>
                </>
              )}
            </div>
          </div>
        </section>

        {/* 5. Galería Institucional */}
        <section id="galeria" className="scroll-mt-20 bg-slate-50 py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mb-10 flex flex-col items-start justify-between gap-2 sm:flex-row sm:items-end">
              <div>
                <h2 className="text-2xl font-extrabold text-navy-950 sm:text-3xl">
                  Galería Institucional
                </h2>
                <div className="mt-3.5 h-1 w-14 rounded-full bg-blue-700" />
              </div>
              <p className="text-sm font-medium text-slate-500">
                {fotos.length > 0
                  ? `${fotos.length} ${fotos.length === 1 ? 'fotografía registrada' : 'fotografías registradas'}`
                  : `${fotosGaleria.length} espacios de referencia`}
              </p>
            </div>

            {cargando ? (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {[0, 1, 2].map((idx) => (
                  <div
                    key={idx}
                    className="h-60 animate-pulse rounded-2xl border border-slate-200 bg-white"
                  />
                ))}
              </div>
            ) : (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {fotosGaleria.map((foto, index) => (
                  <GalleryCard
                    key={`${foto.url || foto.titulo}-${index}`}
                    foto={foto}
                    onSelect={setFotoActiva}
                  />
                ))}
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Pie de página */}
      <footer className="border-t border-slate-800 bg-navy-950 py-10 text-slate-300">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-6 border-b border-white/10 pb-8 sm:flex-row sm:items-center">
            <div>
              <p className="text-base font-bold text-white">{nombreInstitucion}</p>
              <p className="mt-1 text-xs text-slate-400">
                Sistema de Gestión Escolar · Educación Básica Bolivariana
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-5 text-xs font-medium text-slate-300">
              <a href="#institucion" className="transition hover:text-white">
                Institución
              </a>
              <a href="#mision-vision" className="transition hover:text-white">
                Misión y Visión
              </a>
              <a href="#servicios" className="transition hover:text-white">
                Servicios
              </a>
              <a href="#galeria" className="transition hover:text-white">
                Galería
              </a>
              <Link to="/login" className="font-semibold text-blue-300 hover:underline">
                Acceso al Sistema
              </Link>
            </div>
          </div>

          <p className="mt-6 text-center text-xs text-slate-400 sm:text-left">
            © {new Date().getFullYear()} {nombreInstitucion}. Todos los derechos reservados.
          </p>
        </div>
      </footer>

      {/* Modal de Inicio de Sesión (sin tocar LoginForm) */}
      {modalLoginAbierto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-login-titulo"
          onClick={() => setModalLoginAbierto(false)}
        >
          <div
            className="relative w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between bg-navy-900 px-6 py-4 text-white">
              <div className="flex items-center gap-2.5">
                <GraduationCap className="h-5 w-5 text-blue-200" />
                <div>
                  <h3 id="modal-login-titulo" className="text-base font-bold">
                    Acceso al Sistema
                  </h3>
                  <p className="text-xs text-slate-300">{nombreInstitucion}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalLoginAbierto(false)}
                className="cursor-pointer rounded-lg p-1 text-slate-300 hover:bg-white/10 hover:text-white"
                aria-label="Cerrar modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6">
              <LoginForm compact onSuccess={() => setModalLoginAbierto(false)} />
              <div className="mt-4 border-t border-slate-100 pt-3 text-center">
                <Link
                  to="/login"
                  onClick={() => setModalLoginAbierto(false)}
                  className="text-xs font-semibold text-navy-800 hover:text-blue-700 hover:underline"
                >
                  Ir a la página dedicada de inicio de sesión
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal vista ampliada de galería */}
      {fotoActiva && <LightboxModal foto={fotoActiva} onClose={() => setFotoActiva(null)} />}
    </div>
  );
}
