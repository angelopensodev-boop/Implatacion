// src/pages/RoleDashboardHome.jsx
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  FileSpreadsheet,
  FileWarning,
  GraduationCap,
  Info,
  Layers,
  MessageSquarePlus,
  RefreshCw,
  Users,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

const DEMO_ADMIN_RESUMEN = {
  ciclo: { id_ciclo: 1, nombre: '2026-2027 (Demo)', estado: 'ACTIVO' },
  total_inscritos: 148,
  desglose_sexo: { M: 76, F: 72 },
  documentos: {
    completos: 121,
    pendientes: 27,
    porcentaje_completos: 82,
    porcentaje_pendientes: 18,
  },
  alertas_sin_atender: 2,
  matricula_por_grado: [
    { id_grado: 1, nombre_grado: '1er Grado', inscritos: 52, cupo_total: 60, porcentaje_ocupacion: 87 },
    { id_grado: 2, nombre_grado: '2do Grado', inscritos: 48, cupo_total: 60, porcentaje_ocupacion: 80 },
    { id_grado: 3, nombre_grado: '3er Grado', inscritos: 48, cupo_total: 60, porcentaje_ocupacion: 80 },
  ],
};

const DEMO_DOCENTE_SECCIONES = [
  {
    id_seccion: 1,
    nombre_grado: '1er Grado',
    letra: 'A',
    nombre_turno: 'MAÑANA',
    cupo_maximo: 30,
    estudiantes: Array.from({ length: 28 }),
  },
  {
    id_seccion: 2,
    nombre_grado: '1er Grado',
    letra: 'B',
    nombre_turno: 'TARDE',
    cupo_maximo: 30,
    estudiantes: Array.from({ length: 24 }),
  },
];

const DEMO_REPRESENTADOS = [
  {
    id_estudiante: 101,
    nombres: 'Mateo Alejandro',
    apellidos: 'Rojas Silva',
    cedula_escolar: '11912345678',
    nombre_parentesco: 'Madre / Padre',
    inscripcion_actual: {
      nombre_grado: '2do Grado',
      letra: 'A',
      nombre_turno: 'MAÑANA',
      nombre_docente: 'Carmen Pérez',
      estatus: 'INSCRITO',
      documentos_completos: 0,
    },
  },
  {
    id_estudiante: 102,
    nombres: 'Sofía Valentina',
    apellidos: 'Rojas Silva',
    cedula_escolar: '12123456789',
    nombre_parentesco: 'Madre / Padre',
    inscripcion_actual: {
      nombre_grado: '1er Grado',
      letra: 'B',
      nombre_turno: 'TARDE',
      nombre_docente: 'José Ramírez',
      estatus: 'INSCRITO',
      documentos_completos: 1,
    },
  },
];

function esModoDemo() {
  const tokenActual = localStorage.getItem('token') || '';
  return import.meta.env.DEV && tokenActual.startsWith('preview.');
}

function extraerLista(data, clave) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.[clave])) return data[clave];
  return [];
}

function StatCard({ titulo, valor, subtitulo, icono: Icono, acento = 'navy', to }) {
  const colores = {
    navy: 'bg-navy-900/10 text-navy-900',
    blue: 'bg-blue-50 text-blue-700',
    slate: 'bg-slate-100 text-slate-700',
    emerald: 'bg-emerald-50 text-emerald-700',
    red: 'bg-red-50 text-red-700',
  };

  const contenido = (
    <div
      className={`group flex h-full flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition ${to ? 'hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md' : ''
        }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">{titulo}</p>
          <p className="mt-2 text-3xl font-extrabold tracking-tight text-navy-950">{valor}</p>
        </div>
        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${colores[acento] || colores.navy
            }`}
        >
          <Icono className="h-5 w-5" />
        </div>
      </div>

      {(subtitulo || to) && (
        <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <p className="text-xs font-medium text-slate-500">{subtitulo}</p>
          {to && (
            <ArrowUpRight className="h-4 w-4 shrink-0 text-slate-400 transition group-hover:text-blue-700" />
          )}
        </div>
      )}
    </div>
  );

  return to ? (
    <Link to={to} className="block h-full">
      {contenido}
    </Link>
  ) : (
    contenido
  );
}

function ErrorBox({ mensaje, onRetry }) {
  return (
    <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 sm:flex-row sm:items-center">
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
        <p>{mensaje}</p>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-navy-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-navy-800"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Reintentar
        </button>
      )}
    </div>
  );
}

export function AdminResumenView() {
  const { usuario } = useAuth();
  const [resumen, setResumen] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  const rolActual = String(usuario?.nombre_rol || usuario?.rol || '').toUpperCase();
  const esDirector = rolActual === 'DIRECTOR' || rolActual === 'ADMIN';
  const esAdmin = rolActual === 'ADMIN';
  const basePath = esDirector ? '/director' : '/secretaria';

  const cargar = useCallback(async () => {
    if (esModoDemo()) {
      setResumen(DEMO_ADMIN_RESUMEN);
      setError('');
      setCargando(false);
      return;
    }

    setCargando(true);
    setError('');
    try {
      const { data } = await api.get('/estadisticas/resumen');
      setResumen(data);
    } catch (err) {
      setError(err.response?.data?.mensaje || 'No se pudieron cargar las estadísticas del ciclo.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargar();

    function handleCicloActualizado() {
      cargar();
    }
    window.addEventListener('ciclo-actualizado', handleCicloActualizado);
    return () => window.removeEventListener('ciclo-actualizado', handleCicloActualizado);
  }, [cargar]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-navy-950 sm:text-2xl">
            Panel de {esAdmin ? 'Administración' : esDirector ? 'Dirección' : 'Secretaría'}
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Resumen institucional conectado en vivo al ciclo escolar activo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!esDirector && (
            <Link
              to="/secretaria/inscripciones"
              className="inline-flex items-center gap-1.5 rounded-xl bg-navy-900 px-3.5 py-2 text-xs font-semibold text-white shadow-2xs transition hover:bg-navy-800"
            >
              <ClipboardCheck className="h-3.5 w-3.5 text-blue-200" />
              Nueva Inscripción
            </Link>
          )}
          <button
            type="button"
            onClick={cargar}
            disabled={cargando}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-navy-900 transition hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${cargando ? 'animate-spin' : ''}`} />
            Actualizar
          </button>
        </div>
      </div>

      {cargando ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      ) : error ? (
        <ErrorBox mensaje={error} onRetry={cargar} />
      ) : resumen ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              titulo="Estudiantes Inscritos"
              valor={resumen.total_inscritos ?? 0}
              subtitulo={`M: ${resumen.desglose_sexo?.M ?? 0} · F: ${resumen.desglose_sexo?.F ?? 0}`}
              icono={GraduationCap}
              acento="navy"
              to={`${basePath}/inscripciones`}
            />
            <StatCard
              titulo="Docs. Completos"
              valor={`${resumen.documentos?.porcentaje_completos ?? 0}%`}
              subtitulo={`${resumen.documentos?.completos ?? 0} expedientes al día`}
              icono={CheckCircle2}
              acento="emerald"
              to={`${basePath}/inscripciones`}
            />
            <StatCard
              titulo="Docs. Pendientes"
              valor={resumen.documentos?.pendientes ?? 0}
              subtitulo={`${resumen.documentos?.porcentaje_pendientes ?? 0}% por completar`}
              icono={FileWarning}
              acento={(resumen.documentos?.pendientes ?? 0) > 0 ? 'blue' : 'slate'}
              to={`${basePath}/inscripciones`}
            />
            <StatCard
              titulo="Alertas Sin Atender"
              valor={resumen.alertas_sin_atender ?? 0}
              subtitulo={
                (resumen.alertas_sin_atender ?? 0) > 0
                  ? 'Revisar bandeja de alertas'
                  : 'Sin notificaciones pendientes'
              }
              icono={AlertTriangle}
              acento={(resumen.alertas_sin_atender ?? 0) > 0 ? 'red' : 'emerald'}
              to={`${basePath}/alertas`}
            />
          </div>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy-900/10 text-navy-900">
                  <Layers className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-navy-950">
                    Ocupación por Grado {resumen.ciclo?.nombre ? `(${resumen.ciclo.nombre})` : ''}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Disponibilidad actual de cupos por nivel académico.
                  </p>
                </div>
              </div>

              <Link
                to={esDirector ? '/director/academico' : '/secretaria/secciones'}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-navy-900 hover:underline"
              >
                {esDirector ? 'Ver grados y secciones' : 'Secciones de emergencia'}
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {resumen.matricula_por_grado?.length > 0 ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {resumen.matricula_por_grado.map((g) => {
                  const pct = Math.min(100, Math.max(0, Number(g.porcentaje_ocupacion) || 0));
                  const barColor =
                    pct >= 100 ? 'bg-red-600' : pct >= 85 ? 'bg-blue-600' : 'bg-navy-900';

                  return (
                    <div
                      key={g.id_grado}
                      className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 transition hover:border-slate-300 hover:bg-white"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-navy-950">{g.nombre_grado}</span>
                        <span className="rounded-lg border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-bold text-navy-900">
                          {g.inscritos} / {g.cupo_total}
                        </span>
                      </div>
                      <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                        <div
                          className={`h-full rounded-full transition-all ${barColor}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <p className="mt-1.5 text-right text-[11px] font-semibold text-slate-500">
                        {pct}% ocupado
                      </p>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-500">
                Aún no hay grados o secciones registrados en este ciclo.
              </p>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}

export function DocenteResumenView() {
  const [secciones, setSecciones] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  const cargarSecciones = useCallback(async () => {
    if (esModoDemo()) {
      setSecciones(DEMO_DOCENTE_SECCIONES);
      setError('');
      setCargando(false);
      return;
    }

    setCargando(true);
    setError('');
    try {
      const { data } = await api.get('/docente/mis-secciones');
      setSecciones(extraerLista(data, 'secciones'));
    } catch (err) {
      setSecciones([]);
      setError(
        err.response?.data?.mensaje || 'No se pudieron cargar tus secciones asignadas en este ciclo.'
      );
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarSecciones();

    function handleCicloActualizado() {
      cargarSecciones();
    }
    window.addEventListener('ciclo-actualizado', handleCicloActualizado);
    return () => window.removeEventListener('ciclo-actualizado', handleCicloActualizado);
  }, [cargarSecciones]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-navy-950 sm:text-2xl">
            Mis Secciones Asignadas
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Secciones bajo tu cargo en el ciclo escolar activo y accesos rápidos de aula.
          </p>
        </div>

        <button
          type="button"
          onClick={cargarSecciones}
          disabled={cargando}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-navy-900 transition hover:bg-slate-50 disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${cargando ? 'animate-spin' : ''}`} />
          Actualizar
        </button>
      </div>

      {error && <ErrorBox mensaje={error} onRetry={cargarSecciones} />}

      {cargando ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[0, 1].map((i) => (
            <div
              key={i}
              className="h-40 animate-pulse rounded-2xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      ) : secciones.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2">
          {secciones.map((sec) => {
            const totalEstudiantes = sec.estudiantes?.length ?? sec.inscritos_actual ?? 0;
            const cupoMax = Number(sec.cupo_maximo) || 0;
            const pct = cupoMax > 0 ? Math.min(100, Math.round((totalEstudiantes / cupoMax) * 100)) : 0;

            return (
              <article
                key={sec.id_seccion}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-blue-300 hover:shadow-sm"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                        <BookOpen className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="text-base font-bold text-navy-950">{sec.nombre_grado}</h3>
                        <span className="mt-0.5 inline-flex rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-navy-900">
                          Sección {sec.letra}
                        </span>
                      </div>
                    </div>

                    <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
                      {sec.nombre_turno}
                    </span>
                  </div>

                  <div className="mt-4">
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
                      <span>Matrícula en aula</span>
                      <span className="font-bold text-navy-950">
                        {totalEstudiantes} / {cupoMax}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full rounded-full bg-blue-700 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-3.5">
                  <Link
                    to="/docente/secciones"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-navy-900 transition hover:border-navy-900 hover:bg-navy-900 hover:text-white"
                  >
                    <Users className="h-3.5 w-3.5" />
                    Ver nómina
                  </Link>
                  <Link
                    to="/docente/notas"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-navy-900 transition hover:bg-blue-100"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5 text-blue-700" />
                    Calificaciones
                  </Link>
                  <Link
                    to="/docente/novedades"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                  >
                    <MessageSquarePlus className="h-3.5 w-3.5 text-slate-500" />
                    Novedades
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
            <BookOpen className="h-6 w-6" />
          </div>
          <p className="mt-3 text-sm font-bold text-navy-950">
            No tienes secciones asignadas en el ciclo activo
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Cuando Dirección te asigne una sección, aparecerá aquí con su lista de estudiantes.
          </p>
        </div>
      )}
    </div>
  );
}

export function RepresentanteResumenView() {
  const [representados, setRepresentados] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  const cargarRepresentados = useCallback(async () => {
    if (esModoDemo()) {
      setRepresentados(DEMO_REPRESENTADOS);
      setError('');
      setCargando(false);
      return;
    }

    setCargando(true);
    setError('');
    try {
      const { data } = await api.get('/mi-portal/representados');
      setRepresentados(extraerLista(data, 'representados'));
    } catch (err) {
      setRepresentados([]);
      setError(
        err.response?.data?.mensaje ||
        'No se pudo cargar la información de tus estudiantes vinculados.'
      );
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarRepresentados();

    function handleCicloActualizado() {
      cargarRepresentados();
    }
    window.addEventListener('ciclo-actualizado', handleCicloActualizado);
    return () => window.removeEventListener('ciclo-actualizado', handleCicloActualizado);
  }, [cargarRepresentados]);

  const hijosConDocsPendientes = useMemo(
    () =>
      representados.filter(
        (est) => est.inscripcion_actual && !est.inscripcion_actual.documentos_completos
      ),
    [representados]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-navy-950 sm:text-2xl">
            Mis Representados
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Consulta los datos escolares, sección asignada y estado de recaudos de todos tus hijos
            inscritos.
          </p>
        </div>

        <button
          type="button"
          onClick={cargarRepresentados}
          disabled={cargando}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-navy-900 transition hover:bg-slate-50 disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${cargando ? 'animate-spin' : ''}`} />
          Actualizar
        </button>
      </div>

      {error && <ErrorBox mensaje={error} onRetry={cargarRepresentados} />}

      {/* Aviso destacado si hay recaudos faltantes */}
      {!cargando && hijosConDocsPendientes.length > 0 && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900"
        >
          <FileWarning className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
          <div>
            <p className="font-bold">
              Tienes recaudos escolares pendientes por consignar en Secretaría
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-red-800">
              {hijosConDocsPendientes.length === 1
                ? `El expediente de ${hijosConDocsPendientes[0].nombres} ${hijosConDocsPendientes[0].apellidos} presenta documentos faltantes.`
                : `${hijosConDocsPendientes.length} de tus representados presentan documentos faltantes.`}{' '}
              Por favor acércate a la oficina de Secretaría para completar el expediente.
            </p>
          </div>
        </div>
      )}

      {cargando ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[0, 1].map((i) => (
            <div
              key={i}
              className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      ) : representados.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2">
          {representados.map((est) => {
            const insc = est.inscripcion_actual;
            const docsCompletos = Boolean(insc?.documentos_completos);

            return (
              <article
                key={est.id_estudiante}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-blue-300 hover:shadow-sm"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-navy-900/10 text-navy-900">
                        <GraduationCap className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="truncate text-base font-bold text-navy-950">
                          {est.nombres} {est.apellidos}
                        </h3>
                        <p className="text-xs text-slate-500">
                          <span className="font-mono">{est.cedula_escolar || 'Sin cédula'}</span>
                          {est.nombre_parentesco ? ` · ${est.nombre_parentesco}` : ''}
                        </p>
                      </div>
                    </div>

                    {insc && (
                      <span
                        className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${insc.estatus === 'INSCRITO'
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            : 'border-blue-200 bg-blue-50 text-blue-800'
                          }`}
                      >
                        {insc.estatus}
                      </span>
                    )}
                  </div>

                  {insc ? (
                    <div className="mt-4 space-y-2 rounded-xl border border-slate-200/80 bg-slate-50 p-3.5 text-xs text-slate-700">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span>
                          <strong className="text-navy-950">Grado y Sección:</strong>{' '}
                          {insc.nombre_grado} · Sección {insc.letra} ({insc.nombre_turno})
                        </span>
                      </div>

                      {insc.nombre_docente && (
                        <p>
                          <strong className="text-navy-950">Docente:</strong> {insc.nombre_docente}
                        </p>
                      )}

                      <div className="flex items-center justify-between border-t border-slate-200/70 pt-2">
                        <span className="font-semibold text-slate-600">Estado de recaudos:</span>
                        {docsCompletos ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                            <CheckCircle2 className="h-3 w-3" />
                            Completos
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-[11px] font-bold text-red-700">
                            <FileWarning className="h-3 w-3" />
                            Pendientes
                          </span>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="mt-4 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs font-medium text-slate-600">
                      <Info className="h-4 w-4 shrink-0 text-blue-700" />
                      Sin inscripción activa registrada en este ciclo escolar.
                    </div>
                  )}
                </div>

                <div className="mt-4 flex justify-end border-t border-slate-100 pt-3">
                  <Link
                    to="/representante/boletin"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-700 transition hover:text-navy-900 hover:underline"
                  >
                    Ver boletín y novedades
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
            <Users className="h-6 w-6" />
          </div>
          <p className="mt-3 text-sm font-bold text-navy-950">
            No hay estudiantes vinculados a tu cuenta actualmente
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Si ya inscribiste a tu representado, solicita en Secretaría verificar la vinculación
            con tu cédula.
          </p>
        </div>
      )}
    </div>
  );
}

export function ModulePlaceholder({ titulo, descripcion }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-xs">
      <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-bold text-blue-800">
        <Info className="h-3.5 w-3.5" />
        Módulo listo para conectar
      </span>
      <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-navy-950">{titulo}</h2>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">{descripcion}</p>
    </div>
  );
}