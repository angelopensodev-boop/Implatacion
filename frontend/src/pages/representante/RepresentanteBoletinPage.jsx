// src/pages/representante/RepresentanteBoletinPage.jsx
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Award,
  Bell,
  BookOpen,
  Calendar,
  MessageSquareText,
  Printer,
  RefreshCw,
  User,
  Users,
} from 'lucide-react';
import api from '../../services/api';
import { FeedbackBanner } from '../../components/FeedbackToast';

const LAPSO_LABELS = {
  '1ER_LAPSO': '1er Lapso',
  '2DO_LAPSO': '2do Lapso',
  '3ER_LAPSO': '3er Lapso',
  FINAL: 'Evaluación Final',
};

const AREA_LABELS = {
  matematica: 'Matemática',
  lenguaje: 'Lenguaje',
  ciencias: 'Ciencias',
  sociales: 'Sociales',
};

const ALCANCE_CONFIG = {
  ESTUDIANTE: {
    label: 'Individual',
    badgeClass: 'border-navy-900/20 bg-navy-900/10 text-navy-900',
    Icono: User,
  },
  SECCION: {
    label: 'Toda la sección',
    badgeClass: 'border-blue-200 bg-blue-50 text-blue-800',
    Icono: Users,
  },
};

const DEMO_REPRESENTADOS = [
  { id_estudiante: 101, nombres: 'Mateo Alejandro', apellidos: 'Rojas Silva' },
  { id_estudiante: 102, nombres: 'Sofía Valentina', apellidos: 'Rojas Silva' },
];

const DEMO_BOLETINES = {
  101: {
    estudiante: {
      id_estudiante: 101,
      nombres: 'Mateo Alejandro',
      apellidos: 'Rojas Silva',
      cedula_escolar: '11912345678',
    },
    notas: [
      {
        id_nota: 1,
        lapso: '1ER_LAPSO',
        nombre_ciclo: '2026-2027 (Demo)',
        nombre_grado: '2do Grado',
        letra: 'A',
        nombre_turno: 'MAÑANA',
        actualizado_en: new Date(Date.now() - 1000 * 60 * 60 * 24 * 5).toISOString(),
        calificaciones_json: {
          matematica: 'A',
          lenguaje: 'A',
          ciencias: 'B',
          sociales: 'A',
          observacion: 'Participación activa en clase y excelente progreso en lectura comprensiva.',
        },
      },
      {
        id_nota: 2,
        lapso: '2DO_LAPSO',
        nombre_ciclo: '2026-2027 (Demo)',
        nombre_grado: '2do Grado',
        letra: 'A',
        nombre_turno: 'MAÑANA',
        actualizado_en: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
        calificaciones_json: {
          matematica: 'A',
          lenguaje: 'A',
          ciencias: 'A',
          sociales: 'A',
          observacion: 'Consolidó operaciones básicas y mantiene excelente convivencia escolar.',
        },
      },
    ],
    novedades: [
      {
        id_novedad: 11,
        alcance: 'ESTUDIANTE',
        nombre_ciclo: '2026-2027 (Demo)',
        fecha_evento: new Date(Date.now() - 1000 * 60 * 60 * 24 * 2).toISOString().slice(0, 10),
        titulo: 'Destacada participación en feria de lectura',
        descripcion:
          'Mateo realizó la presentación de su cuento ilustrado frente a la sección con mucha seguridad y fluidez.',
        autor: 'Carmen Pérez (Docente)',
      },
      {
        id_novedad: 12,
        alcance: 'SECCION',
        nombre_ciclo: '2026-2027 (Demo)',
        fecha_evento: new Date(Date.now() + 1000 * 60 * 60 * 24 * 4).toISOString().slice(0, 10),
        titulo: 'Reunión informativa de cierre de lapso',
        descripcion:
          'Se convoca a los representantes de 2do Grado Sección A el próximo viernes a las 8:00 a.m. en el aula.',
        autor: 'Carmen Pérez (Docente)',
      },
    ],
  },
  102: {
    estudiante: {
      id_estudiante: 102,
      nombres: 'Sofía Valentina',
      apellidos: 'Rojas Silva',
      cedula_escolar: '12123456789',
    },
    notas: [
      {
        id_nota: 3,
        lapso: '1ER_LAPSO',
        nombre_ciclo: '2026-2027 (Demo)',
        nombre_grado: '1er Grado',
        letra: 'B',
        nombre_turno: 'TARDE',
        actualizado_en: new Date(Date.now() - 1000 * 60 * 60 * 24 * 3).toISOString(),
        calificaciones_json: {
          matematica: 'A',
          lenguaje: 'A',
          ciencias: 'A',
          sociales: 'A',
          observacion: 'Excelente adaptación, orden en sus cuadernos y trabajo en equipo.',
        },
      },
    ],
    novedades: [
      {
        id_novedad: 13,
        alcance: 'SECCION',
        nombre_ciclo: '2026-2027 (Demo)',
        fecha_evento: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString().slice(0, 10),
        titulo: 'Actividad cultural institucional',
        descripcion:
          'Los estudiantes participarán con uniforme escolar en la jornada cultural del turno de la tarde.',
        autor: 'José Ramírez (Docente)',
      },
    ],
  },
};

function esModoDemo() {
  const tokenActual = localStorage.getItem('token') || '';
  return import.meta.env.DEV && tokenActual.startsWith('preview.');
}

function extraerLista(data, clave) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.[clave])) return data[clave];
  return [];
}

function parseCalificaciones(raw) {
  if (!raw) return {};
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }
  return typeof raw === 'object' ? raw : {};
}

function formatearArea(slug) {
  if (AREA_LABELS[slug]) return AREA_LABELS[slug];
  const limpio = String(slug || '').replace(/_/g, ' ');
  return limpio.charAt(0).toUpperCase() + limpio.slice(1);
}

function formatearFecha(valor) {
  if (!valor) return 'Sin fecha';
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return 'Sin fecha';
  return fecha.toLocaleDateString('es-VE', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function formatearFechaCorta(valor) {
  if (!valor) return 'Sin fecha';
  return String(valor).slice(0, 10);
}

export default function RepresentanteBoletinPage() {
  const { id_estudiante } = useParams();
  const navigate = useNavigate();

  const [representados, setRepresentados] = useState([]);
  const [boletin, setBoletin] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [feedback, setFeedback] = useState(null);

  // Cargar lista de hijos para selector rápido / redirección si no viene :id_estudiante
  useEffect(() => {
    let montado = true;

    async function cargarLista() {
      if (esModoDemo()) {
        if (!montado) return;
        setRepresentados(DEMO_REPRESENTADOS);
        if (!id_estudiante) {
          navigate(`/representante/boletin/${DEMO_REPRESENTADOS[0].id_estudiante}`, {
            replace: true,
          });
        }
        return;
      }

      try {
        const { data } = await api.get('/mi-portal/representados');
        const lista = extraerLista(data, 'representados');
        if (!montado) return;
        setRepresentados(lista);
        if (!id_estudiante && lista.length > 0) {
          navigate(`/representante/boletin/${lista[0].id_estudiante}`, { replace: true });
        } else if (!id_estudiante && lista.length === 0) {
          setCargando(false);
        }
      } catch (err) {
        if (!montado) return;
        if (!id_estudiante) {
          setFeedback({
            tipo: 'error',
            mensaje:
              err.response?.data?.mensaje ||
              'No se pudo obtener la lista de estudiantes vinculados.',
          });
          setCargando(false);
        }
      }
    }

    cargarLista();
    return () => {
      montado = false;
    };
  }, [id_estudiante, navigate]);

  const cargarBoletin = useCallback(
    async (limpiarFeedback = true) => {
      if (!id_estudiante) return;
      if (limpiarFeedback) setFeedback(null);

      if (esModoDemo()) {
        const demo = DEMO_BOLETINES[id_estudiante] || DEMO_BOLETINES[101];
        setBoletin(demo);
        setCargando(false);
        return;
      }

      setCargando(true);
      try {
        const { data } = await api.get(`/mi-portal/representados/${id_estudiante}/boletin`);
        setBoletin(data);
      } catch (err) {
        setBoletin(null);
        setFeedback({
          tipo: 'error',
          mensaje:
            err.response?.data?.mensaje ||
            'No se pudo cargar el boletín académico de este estudiante.',
        });
      } finally {
        setCargando(false);
      }
    },
    [id_estudiante]
  );

  useEffect(() => {
    cargarBoletin(true);

    function handleCicloActualizado() {
      cargarBoletin(false);
    }
    window.addEventListener('ciclo-actualizado', handleCicloActualizado);
    return () => window.removeEventListener('ciclo-actualizado', handleCicloActualizado);
  }, [cargarBoletin]);

  return (
    <div className="space-y-6">
      {/* Encabezado */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center">
        <div>
          <Link
            to="/representante"
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 transition hover:text-navy-900 print:hidden"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Volver a Mis Representados
          </Link>

          <h2 className="text-xl font-extrabold tracking-tight text-navy-950 sm:text-2xl">
            Boletín Académico y Novedades
          </h2>

          {boletin?.estudiante && (
            <p className="mt-0.5 text-sm text-slate-600">
              Estudiante:{' '}
              <strong className="text-navy-950">
                {boletin.estudiante.nombres} {boletin.estudiante.apellidos}
              </strong>{' '}
              <span className="font-mono text-xs text-slate-500">
                ({boletin.estudiante.cedula_escolar || 'Sin cédula'})
              </span>
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          {representados.length > 1 && (
            <select
              aria-label="Seleccionar estudiante"
              value={id_estudiante || ''}
              onChange={(e) => navigate(`/representante/boletin/${e.target.value}`)}
              className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-navy-900 transition focus:border-blue-700 focus:bg-white focus:ring-2 focus:ring-blue-700/20 focus:outline-none"
            >
              {representados.map((r) => (
                <option key={r.id_estudiante} value={r.id_estudiante}>
                  {r.nombres} {r.apellidos}
                </option>
              ))}
            </select>
          )}

          {boletin && (
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-navy-900 px-3.5 py-2 text-xs font-semibold text-white shadow-2xs transition hover:bg-navy-800"
            >
              <Printer className="h-3.5 w-3.5 text-blue-200" />
              Imprimir
            </button>
          )}

          {id_estudiante && (
            <button
              type="button"
              onClick={() => cargarBoletin(true)}
              disabled={cargando}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-navy-900 transition hover:bg-slate-50 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${cargando ? 'animate-spin' : ''}`} />
              Actualizar
            </button>
          )}
        </div>
      </div>

      <FeedbackBanner feedback={feedback} onClose={() => setFeedback(null)} />

      {cargando ? (
        <div className="space-y-4">
          {[0, 1].map((i) => (
            <div
              key={i}
              className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      ) : !id_estudiante && representados.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
            <Users className="h-6 w-6" />
          </div>
          <p className="mt-3 text-sm font-bold text-navy-950">
            No hay estudiantes vinculados para consultar su boletín
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Si ya formalizaste la inscripción, solicita en Secretaría verificar el vínculo de tu
            cuenta.
          </p>
        </div>
      ) : boletin ? (
        <div className="space-y-8">
          {/* Historial de calificaciones */}
          <section className="space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                <Award className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-base font-bold text-navy-950">Calificaciones por Lapso</h3>
                <p className="text-xs text-slate-500">
                  Evaluaciones registradas por el docente en cada período escolar.
                </p>
              </div>
            </div>

            {boletin.notas && boletin.notas.length > 0 ? (
              <div className="grid gap-4 md:grid-cols-2">
                {boletin.notas.map((n) => {
                  const cal = parseCalificaciones(n.calificaciones_json);
                  const observacion = cal.observacion;
                  const materias = Object.entries(cal).filter(([k]) => k !== 'observacion');

                  return (
                    <article
                      key={n.id_nota}
                      className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                    >
                      <div>
                        <div className="mb-4 flex items-start justify-between gap-3 border-b border-slate-100 pb-3.5">
                          <div>
                            <span className="inline-block rounded-full bg-navy-900 px-3 py-0.5 text-xs font-bold text-white">
                              {LAPSO_LABELS[n.lapso] || n.lapso}
                            </span>
                            <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs font-semibold text-slate-600">
                              <span>Ciclo {n.nombre_ciclo}</span>
                              <span>·</span>
                              <span className="text-navy-900">{n.nombre_grado}</span>
                              <span className="rounded-md border border-blue-200 bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold text-navy-900">
                                Sección {n.letra}
                              </span>
                              <span className="text-slate-400">({n.nombre_turno})</span>
                            </div>
                          </div>

                          <span className="shrink-0 text-[11px] font-medium text-slate-400">
                            {formatearFecha(n.actualizado_en)}
                          </span>
                        </div>

                        {materias.length > 0 ? (
                          <div className="grid grid-cols-2 gap-2.5">
                            {materias.map(([materia, nota]) => (
                              <div
                                key={materia}
                                className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50 px-3.5 py-2.5"
                              >
                                <span className="truncate text-xs font-semibold text-slate-700">
                                  {formatearArea(materia)}
                                </span>
                                <span className="rounded-lg border border-blue-200/80 bg-white px-2 py-0.5 text-sm font-extrabold text-navy-950">
                                  {String(nota)}
                                </span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-3 text-xs text-slate-500">
                            Sin áreas de evaluación registradas en este lapso.
                          </p>
                        )}
                      </div>

                      {observacion && (
                        <div className="mt-4 flex items-start gap-2 rounded-xl border border-blue-200/70 bg-blue-50/50 p-3.5 text-xs leading-relaxed text-navy-900">
                          <MessageSquareText className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
                          <p>
                            <strong className="font-bold">Observación:</strong> {observacion}
                          </p>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                  <BookOpen className="h-5 w-5" />
                </div>
                <p className="mt-3 text-sm font-bold text-navy-950">
                  Aún no hay calificaciones registradas
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Cuando el docente cargue las evaluaciones del lapso, aparecerán automáticamente
                  aquí.
                </p>
              </div>
            )}
          </section>

          {/* Novedades visibles */}
          <section className="space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy-900/10 text-navy-900">
                <Bell className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-base font-bold text-navy-950">Novedades y Observaciones</h3>
                <p className="text-xs text-slate-500">
                  Reportes individuales y avisos de sección publicados por el docente.
                </p>
              </div>
            </div>

            {boletin.novedades && boletin.novedades.length > 0 ? (
              <div className="space-y-3">
                {boletin.novedades.map((nv) => {
                  const alcanceKey = String(nv.alcance || '').toUpperCase();
                  const alcanceInfo = ALCANCE_CONFIG[alcanceKey] || {
                    label: nv.alcance || 'Aviso',
                    badgeClass: 'border-slate-200 bg-slate-100 text-slate-700',
                    Icono: Bell,
                  };
                  const IconoAlcance = alcanceInfo.Icono;
                  const esIndividual = alcanceKey === 'ESTUDIANTE';

                  return (
                    <article
                      key={nv.id_novedad}
                      className={`rounded-2xl border border-slate-200 bg-white p-5 shadow-xs ${esIndividual ? 'border-l-4 border-l-blue-700' : ''
                        }`}
                    >
                      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${alcanceInfo.badgeClass}`}
                          >
                            <IconoAlcance className="h-3 w-3" />
                            {alcanceInfo.label}
                          </span>
                          {nv.nombre_ciclo && (
                            <span className="text-xs font-medium text-slate-500">
                              Ciclo {nv.nombre_ciclo}
                            </span>
                          )}
                        </div>

                        <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-600">
                          <Calendar className="h-3.5 w-3.5 text-blue-700" />
                          {formatearFechaCorta(nv.fecha_evento)}
                        </span>
                      </div>

                      <h4 className="text-base font-bold text-navy-950">{nv.titulo}</h4>
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                        {nv.descripcion}
                      </p>

                      {nv.autor && (
                        <p className="mt-3 border-t border-slate-100 pt-2.5 text-xs font-medium text-slate-400">
                          Reportado por: <span className="text-slate-600">{nv.autor}</span>
                        </p>
                      )}
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                  <Bell className="h-5 w-5" />
                </div>
                <p className="mt-3 text-sm font-bold text-navy-950">
                  No hay novedades registradas para este estudiante
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Las convocatorias de sección y observaciones individuales aparecerán aquí.
                </p>
              </div>
            )}
          </section>
        </div>
      ) : null}
    </div>
  );
}