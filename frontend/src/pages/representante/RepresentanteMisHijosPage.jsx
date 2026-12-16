// src/pages/representante/RepresentanteMisHijosPage.jsx
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  CheckCircle2,
  FileText,
  FileWarning,
  GraduationCap,
  Info,
  RefreshCw,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';
import api from '../../services/api';
import { FeedbackBanner } from '../../components/FeedbackToast';

const LABELS_RECAUDOS = {
  partida_nacimiento: 'Partida de nacimiento',
  cedula_representante: 'Cédula del representante',
  boleta_anterior: 'Boletín escolar anterior',
  vacunas: 'Tarjeta de vacunas',
  fotos: 'Fotos tipo carnet',
};

const ESTATUS_CONFIG = {
  INSCRITO: {
    label: 'Inscrito',
    badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  },
  POR_CONFIRMAR: {
    label: 'Por confirmar',
    badgeClass: 'border-blue-200 bg-blue-50 text-blue-800',
  },
  EGRESADO: {
    label: 'Egresado',
    badgeClass: 'border-slate-300 bg-slate-100 text-navy-900',
  },
  RETIRADO: {
    label: 'Retirado',
    badgeClass: 'border-slate-200 bg-slate-100 text-slate-600',
  },
};

const DEMO_REPRESENTADOS = [
  {
    id_estudiante: 101,
    nombres: 'Mateo Alejandro',
    apellidos: 'Rojas Silva',
    cedula_escolar: '11912345678',
    nombre_parentesco: 'Madre / Padre',
    es_contacto_principal: 1,
    inscripcion_actual: {
      nombre_grado: '2do Grado',
      letra: 'A',
      nombre_turno: 'MAÑANA',
      nombre_docente: 'Carmen Pérez',
      estatus: 'INSCRITO',
      documentos_completos: 0,
      checklist_documentos: {
        partida_nacimiento: true,
        cedula_representante: true,
        boleta_anterior: false,
        vacunas: true,
        fotos: false,
      },
    },
  },
  {
    id_estudiante: 102,
    nombres: 'Sofía Valentina',
    apellidos: 'Rojas Silva',
    cedula_escolar: '12123456789',
    nombre_parentesco: 'Madre / Padre',
    es_contacto_principal: 1,
    inscripcion_actual: {
      nombre_grado: '1er Grado',
      letra: 'B',
      nombre_turno: 'TARDE',
      nombre_docente: 'José Ramírez',
      estatus: 'INSCRITO',
      documentos_completos: 1,
      checklist_documentos: {
        partida_nacimiento: true,
        cedula_representante: true,
        boleta_anterior: true,
        vacunas: true,
        fotos: true,
      },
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

function parseChecklist(raw) {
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

function formatearLabelRecaudo(key) {
  if (LABELS_RECAUDOS[key]) return LABELS_RECAUDOS[key];
  const limpio = String(key || '').replace(/_/g, ' ');
  return limpio.charAt(0).toUpperCase() + limpio.slice(1);
}

export default function RepresentanteMisHijosPage() {
  const [cicloActivo, setCicloActivo] = useState(null);
  const [representados, setRepresentados] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [feedback, setFeedback] = useState(null);

  const cargarRepresentados = useCallback(async (limpiarFeedback = true) => {
    if (limpiarFeedback) setFeedback(null);

    if (esModoDemo()) {
      setCicloActivo('2026-2027 (Demo)');
      setRepresentados(DEMO_REPRESENTADOS);
      setCargando(false);
      return;
    }

    setCargando(true);
    try {
      const { data } = await api.get('/mi-portal/representados');
      const ciclo =
        typeof data?.ciclo_activo === 'object'
          ? data.ciclo_activo?.nombre || null
          : data?.ciclo_activo || null;
      setCicloActivo(ciclo);
      setRepresentados(extraerLista(data, 'representados'));
    } catch (err) {
      setFeedback({
        tipo: 'error',
        mensaje: err.response?.data?.mensaje || 'No se pudieron cargar tus representados.',
      });
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarRepresentados(true);

    function handleCicloActualizado() {
      cargarRepresentados(false);
    }
    window.addEventListener('ciclo-actualizado', handleCicloActualizado);
    return () => window.removeEventListener('ciclo-actualizado', handleCicloActualizado);
  }, [cargarRepresentados]);

  const hijosConPendientes = useMemo(
    () =>
      representados.filter(
        (est) => est.inscripcion_actual && !est.inscripcion_actual.documentos_completos
      ),
    [representados]
  );

  return (
    <div className="space-y-6">
      {/* Encabezado */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-navy-950 sm:text-2xl">
            Mis Representados
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Información académica actual, docente guía y estado de recaudos físicos
            {cicloActivo ? ` · Ciclo ${cicloActivo}` : ''}.
          </p>
        </div>

        <button
          type="button"
          onClick={() => cargarRepresentados(true)}
          disabled={cargando}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-navy-900 transition hover:bg-slate-50 disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${cargando ? 'animate-spin' : ''}`} />
          Actualizar
        </button>
      </div>

      <FeedbackBanner feedback={feedback} onClose={() => setFeedback(null)} />

      {/* Aviso general si algún representado tiene documentos pendientes */}
      {!cargando && hijosConPendientes.length > 0 && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900"
        >
          <FileWarning className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
          <div>
            <p className="font-bold">Recaudos físicos pendientes por consignar en Secretaría</p>
            <p className="mt-0.5 text-xs leading-relaxed text-red-800">
              {hijosConPendientes.length === 1
                ? `El expediente de ${hijosConPendientes[0].nombres} ${hijosConPendientes[0].apellidos} tiene documentos faltantes marcados en rojo.`
                : `${hijosConPendientes.length} de tus representados tienen documentos faltantes marcados en rojo.`}{' '}
              Acércate a la oficina de Secretaría para completar la inscripción.
            </p>
          </div>
        </div>
      )}

      {cargando ? (
        <div className="grid gap-6 lg:grid-cols-2">
          {[0, 1].map((i) => (
            <div
              key={i}
              className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      ) : representados.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
            <Users className="h-6 w-6" />
          </div>
          <p className="mt-3 text-sm font-bold text-navy-950">No hay estudiantes vinculados</p>
          <p className="mt-1 text-xs text-slate-500">
            Si aún no aparecen tus hijos, comunícate con Secretaría para verificar tu vínculo con tu
            cédula.
          </p>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          {representados.map((est) => {
            const insc = est.inscripcion_actual;
            const checklist = parseChecklist(insc?.checklist_documentos);
            const entries = Object.entries(checklist);
            const totalEntregados = entries.filter(([, ok]) => Boolean(ok)).length;
            const estatusInfo = ESTATUS_CONFIG[insc?.estatus] || {
              label: insc?.estatus || 'Sin estatus',
              badgeClass: 'border-slate-200 bg-slate-100 text-slate-700',
            };

            return (
              <article
                key={est.id_estudiante}
                className="flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition hover:border-blue-300 hover:shadow-sm"
              >
                <div>
                  {/* Cabecera tarjeta estudiante */}
                  <div className="flex items-start justify-between gap-3 border-b border-navy-900 bg-gradient-to-r from-navy-950 to-navy-900 px-6 py-4 text-white">
                    <div className="flex items-center gap-3.5">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-blue-200">
                        <GraduationCap className="h-6 w-6" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="truncate text-lg font-bold tracking-tight text-white">
                          {est.nombres} {est.apellidos}
                        </h3>
                        <p className="mt-0.5 font-mono text-xs text-slate-300">
                          {est.cedula_escolar || 'Sin cédula'}
                          {est.nombre_parentesco ? ` · ${est.nombre_parentesco}` : ''}
                        </p>
                      </div>
                    </div>

                    {Boolean(est.es_contacto_principal) && (
                      <span className="shrink-0 rounded-full border border-blue-300/40 bg-white/15 px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-blue-100 uppercase">
                        Principal
                      </span>
                    )}
                  </div>

                  {/* Inscripción actual */}
                  <div className="space-y-5 p-6">
                    {insc ? (
                      <>
                        <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200/80 bg-slate-50 p-4 text-xs">
                          <div>
                            <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                              Grado y Sección
                            </p>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5">
                              <span className="text-sm font-bold text-navy-950">
                                {insc.nombre_grado}
                              </span>
                              <span className="rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-navy-900">
                                Sección {insc.letra}
                              </span>
                            </div>
                          </div>

                          <div>
                            <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                              Turno
                            </p>
                            <p className="mt-1 text-sm font-bold text-navy-950">
                              {insc.nombre_turno || '—'}
                            </p>
                          </div>

                          <div className="col-span-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-3">
                            <span className="inline-flex items-center gap-1.5 text-slate-700">
                              <UserCheck className="h-4 w-4 shrink-0 text-blue-700" />
                              <strong className="text-navy-950">Docente guía:</strong>{' '}
                              {insc.nombre_docente || 'Pendiente por asignar'}
                            </span>

                            <span
                              className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${estatusInfo.badgeClass}`}
                            >
                              {estatusInfo.label}
                            </span>
                          </div>
                        </div>

                        {/* Desglose visual de recaudos */}
                        <div>
                          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                            <p className="flex items-center gap-1.5 text-xs font-bold tracking-wider text-navy-900 uppercase">
                              <FileText className="h-4 w-4 text-blue-700" />
                              Estado de Recaudos Físicos
                              {entries.length > 0 && (
                                <span className="font-semibold text-slate-400 normal-case">
                                  ({totalEntregados}/{entries.length})
                                </span>
                              )}
                            </p>

                            {insc.documentos_completos ? (
                              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                                <CheckCircle2 className="h-3 w-3" />
                                Completos
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-[11px] font-bold text-red-700">
                                <FileWarning className="h-3 w-3" />
                                Con pendientes
                              </span>
                            )}
                          </div>

                          {entries.length > 0 ? (
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                              {entries.map(([key, entregado]) => (
                                <div
                                  key={key}
                                  className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${entregado
                                      ? 'border-emerald-200 bg-emerald-50/60 text-emerald-900'
                                      : 'border-red-200 bg-red-50/60 text-red-900'
                                    }`}
                                >
                                  <span className="font-medium">{formatearLabelRecaudo(key)}</span>
                                  {entregado ? (
                                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                                  ) : (
                                    <XCircle className="h-4 w-4 shrink-0 text-red-500" />
                                  )}
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-3 text-xs text-slate-500">
                              Sin desglose de recaudos registrado.
                            </p>
                          )}
                        </div>
                      </>
                    ) : (
                      <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed text-slate-700">
                        <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
                        <p>
                          Este estudiante no posee una inscripción activa en el ciclo escolar actual.
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Pie con acceso al boletín */}
                <div className="border-t border-slate-200 bg-slate-50 px-6 py-3.5">
                  <Link
                    to={`/representante/boletin/${est.id_estudiante}`}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white shadow-2xs transition hover:bg-navy-800"
                  >
                    <BookOpen className="h-4 w-4 text-blue-200" />
                    Ver Boletín de Notas y Novedades
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}