// src/pages/director/DirectorDashboardPage.jsx
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  FileWarning,
  GraduationCap,
  HardDriveUpload,
  Layers,
  RefreshCw,
  Users,
} from 'lucide-react';
import api from '../../services/api';
import { FeedbackBanner } from '../../components/FeedbackToast';

const DEMO_CICLOS = [{ id_ciclo: 1, nombre: '2026-2027 (Demo)', estado: 'ACTIVO' }];

const DEMO_RESUMEN = {
  ciclo: { id_ciclo: 1, nombre: '2026-2027 (Demo)', estado: 'ACTIVO' },
  total_inscritos: 148,
  desglose_estatus: { INSCRITO: 136, POR_CONFIRMAR: 12, EGRESADO: 0, RETIRADO: 4 },
  documentos: {
    completos: 121,
    pendientes: 27,
    porcentaje_completos: 82,
    porcentaje_pendientes: 18,
  },
  alertas_sin_atender: 2,
  desglose_sexo: { M: 76, F: 72 },
  matricula_por_grado: [
    { id_grado: 1, nombre_grado: '1er Grado', total_secciones: 2, inscritos: 52, cupo_total: 60, porcentaje_ocupacion: 87 },
    { id_grado: 2, nombre_grado: '2do Grado', total_secciones: 2, inscritos: 48, cupo_total: 60, porcentaje_ocupacion: 80 },
    { id_grado: 3, nombre_grado: '3er Grado', total_secciones: 2, inscritos: 48, cupo_total: 60, porcentaje_ocupacion: 80 },
  ],
  matricula_por_seccion: [
    { id_seccion: 1, nombre_grado: '1er Grado', letra: 'A', turno: 'MAÑANA', ocupados: 30, cupo_maximo: 30, disponibles: 0, porcentaje_ocupacion: 100 },
    { id_seccion: 2, nombre_grado: '1er Grado', letra: 'B', turno: 'TARDE', ocupados: 22, cupo_maximo: 30, disponibles: 8, porcentaje_ocupacion: 73 },
    { id_seccion: 3, nombre_grado: '2do Grado', letra: 'A', turno: 'MAÑANA', ocupados: 26, cupo_maximo: 30, disponibles: 4, porcentaje_ocupacion: 87 },
    { id_seccion: 4, nombre_grado: '2do Grado', letra: 'B', turno: 'TARDE', ocupados: 22, cupo_maximo: 30, disponibles: 8, porcentaje_ocupacion: 73 },
  ],
};

function KpiCard({ titulo, valor, detalle, icono: Icono, color = 'navy', to }) {
  const badgeStyles = {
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
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${badgeStyles[color] || badgeStyles.navy}`}
        >
          <Icono className="h-5 w-5" />
        </div>
      </div>

      {(detalle || to) && (
        <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <p className="text-xs font-medium text-slate-500">{detalle}</p>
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

export default function DirectorDashboardPage() {
  const [ciclos, setCiclos] = useState([]);
  const [cicloSeleccionado, setCicloSeleccionado] = useState('');
  const [resumen, setResumen] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [feedback, setFeedback] = useState(null);

  const cargarDatos = useCallback(async (idCiclo = '', recargarCiclos = true) => {
    const tokenActual = localStorage.getItem('token') || '';
    if (import.meta.env.DEV && tokenActual.startsWith('preview.')) {
      setCiclos(DEMO_CICLOS);
      setCicloSeleccionado('1');
      setResumen(DEMO_RESUMEN);
      setFeedback(null);
      setCargando(false);
      return;
    }

    setCargando(true);
    setFeedback(null);
    try {
      const endpointStats = idCiclo
        ? `/estadisticas/resumen?id_ciclo=${idCiclo}`
        : '/estadisticas/resumen';

      if (recargarCiclos) {
        const [ciclosRes, statsRes] = await Promise.all([
          api.get('/ciclos'),
          api.get(endpointStats),
        ]);
        setCiclos(Array.isArray(ciclosRes.data) ? ciclosRes.data : []);
        setResumen(statsRes.data);
        if (!idCiclo && statsRes.data?.ciclo?.id_ciclo) {
          setCicloSeleccionado(String(statsRes.data.ciclo.id_ciclo));
        }
      } else {
        const statsRes = await api.get(endpointStats);
        setResumen(statsRes.data);
      }
    } catch (err) {
      setFeedback({
        tipo: 'error',
        mensaje: err.response?.data?.mensaje || 'No se pudieron cargar las estadísticas del ciclo.',
      });
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarDatos('', true);

    function handleCicloActualizado() {
      cargarDatos('', true);
    }
    window.addEventListener('ciclo-actualizado', handleCicloActualizado);
    return () => window.removeEventListener('ciclo-actualizado', handleCicloActualizado);
  }, [cargarDatos]);

  function handleCambioCiclo(nuevoId) {
    setCicloSeleccionado(nuevoId);
    cargarDatos(nuevoId, false);
  }

  const totalM = resumen?.desglose_sexo?.M ?? 0;
  const totalF = resumen?.desglose_sexo?.F ?? 0;
  const totalSexo = totalM + totalF;
  const pctM = totalSexo > 0 ? Math.round((totalM / totalSexo) * 100) : 0;
  const pctF = totalSexo > 0 ? 100 - pctM : 0;

  const docsCompletos = resumen?.documentos?.completos ?? 0;
  const docsPendientes = resumen?.documentos?.pendientes ?? 0;
  const totalDocs = docsCompletos + docsPendientes;
  const pctCompletos = Math.min(100, Math.max(0, resumen?.documentos?.porcentaje_completos ?? 0));
  const pctPendientes = Math.min(100, Math.max(0, resumen?.documentos?.porcentaje_pendientes ?? 0));

  return (
    <div className="space-y-6">
      {/* Encabezado y controles del ciclo */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-navy-950 sm:text-2xl">
            Panel Estadístico Institucional
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Matrícula, distribución por sexo, estado documental y ocupación por grado y sección.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {ciclos.length > 0 && (
            <div className="relative flex items-center">
              <Calendar className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-blue-700" />
              <select
                aria-label="Seleccionar ciclo escolar"
                value={cicloSeleccionado}
                onChange={(e) => handleCambioCiclo(e.target.value)}
                className="rounded-xl border border-slate-300 bg-slate-50 py-2 pr-8 pl-8 text-xs font-semibold text-navy-900 transition focus:border-blue-700 focus:bg-white focus:ring-2 focus:ring-blue-700/20 focus:outline-none"
              >
                {ciclos.map((c) => (
                  <option key={c.id_ciclo} value={c.id_ciclo}>
                    Ciclo {c.nombre} ({c.estado})
                  </option>
                ))}
              </select>
            </div>
          )}

          <button
            type="button"
            onClick={() => cargarDatos(cicloSeleccionado, true)}
            disabled={cargando}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-navy-900 px-3.5 py-2 text-xs font-semibold text-white shadow-2xs transition hover:bg-navy-800 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${cargando ? 'animate-spin' : ''}`} />
            Actualizar
          </button>
        </div>
      </div>

      <FeedbackBanner feedback={feedback} onClose={() => setFeedback(null)} />

      {cargando ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white"
              />
            ))}
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            {[0, 1].map((i) => (
              <div
                key={i}
                className="h-56 animate-pulse rounded-2xl border border-slate-200 bg-white"
              />
            ))}
          </div>
        </div>
      ) : resumen ? (
        <>
          {/* Tarjetas KPI */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              titulo="Total Inscritos"
              valor={resumen.total_inscritos ?? 0}
              detalle={`Confirmados: ${resumen.desglose_estatus?.INSCRITO ?? 0} · Por confirmar: ${resumen.desglose_estatus?.POR_CONFIRMAR ?? 0}`}
              icono={GraduationCap}
              color="navy"
              to="/director/inscripciones"
            />
            <KpiCard
              titulo="Documentos Completos"
              valor={`${pctCompletos}%`}
              detalle={`${docsCompletos} expedientes al día`}
              icono={CheckCircle2}
              color="emerald"
              to="/director/inscripciones"
            />
            <KpiCard
              titulo="Documentos Pendientes"
              valor={docsPendientes}
              detalle={`${pctPendientes}% con recaudos faltantes`}
              icono={FileWarning}
              color={docsPendientes > 0 ? 'blue' : 'slate'}
              to="/director/inscripciones"
            />
            <KpiCard
              titulo="Alertas Sin Atender"
              valor={resumen.alertas_sin_atender ?? 0}
              detalle={
                resumen.alertas_sin_atender > 0
                  ? 'Requieren revisión en bandeja'
                  : 'Sin alertas pendientes'
              }
              icono={AlertTriangle}
              color={resumen.alertas_sin_atender > 0 ? 'red' : 'emerald'}
              to="/director/alertas"
            />
          </div>

          {/* Distribución por sexo + estado documental */}
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="mb-5 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy-900/10 text-navy-900">
                    <Users className="h-4 w-4" />
                  </div>
                  <h3 className="text-base font-bold text-navy-950">Distribución por Sexo</h3>
                </div>
                <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                  Total activo: {totalSexo}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-navy-900" />
                    <p className="text-xs font-bold tracking-wide text-slate-600 uppercase">
                      Masculino (M)
                    </p>
                  </div>
                  <p className="mt-2 text-2xl font-extrabold text-navy-950">{totalM}</p>
                  <p className="mt-0.5 text-xs font-medium text-slate-500">
                    {pctM}% de la matrícula
                  </p>
                </div>

                <div className="rounded-xl border border-blue-200/70 bg-blue-50/60 p-4">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-blue-600" />
                    <p className="text-xs font-bold tracking-wide text-blue-900 uppercase">
                      Femenino (F)
                    </p>
                  </div>
                  <p className="mt-2 text-2xl font-extrabold text-navy-950">{totalF}</p>
                  <p className="mt-0.5 text-xs font-medium text-blue-800/80">
                    {pctF}% de la matrícula
                  </p>
                </div>
              </div>

              <div className="mt-5 flex h-3 w-full overflow-hidden rounded-full bg-slate-200">
                {totalSexo > 0 && (
                  <>
                    <div
                      className="bg-navy-900 transition-all"
                      style={{ width: `${pctM}%` }}
                      title={`Masculino: ${pctM}%`}
                    />
                    <div
                      className="bg-blue-600 transition-all"
                      style={{ width: `${pctF}%` }}
                      title={`Femenino: ${pctF}%`}
                    />
                  </>
                )}
              </div>
            </section>

            {/* Recaudos y desglose de estatus */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="mb-5 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                    <CheckCircle2 className="h-4 w-4" />
                  </div>
                  <h3 className="text-base font-bold text-navy-950">
                    Estado de Recaudos y Estatus
                  </h3>
                </div>
                <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                  Ciclo {resumen.ciclo?.nombre || 'Vigente'}
                </span>
              </div>

              <div className="space-y-5">
                <div>
                  <div className="mb-2 flex justify-between text-xs font-semibold">
                    <span className="text-emerald-700">Completos ({docsCompletos})</span>
                    <span className="text-slate-600">Pendientes ({docsPendientes})</span>
                  </div>
                  <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-200">
                    {totalDocs > 0 && (
                      <>
                        <div
                          className="bg-emerald-600 transition-all"
                          style={{ width: `${pctCompletos}%` }}
                          title={`Completos: ${pctCompletos}%`}
                        />
                        <div
                          className="bg-slate-400 transition-all"
                          style={{ width: `${pctPendientes}%` }}
                          title={`Pendientes: ${pctPendientes}%`}
                        />
                      </>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[
                    { label: 'Inscritos', val: resumen.desglose_estatus?.INSCRITO ?? 0 },
                    { label: 'Por Confirmar', val: resumen.desglose_estatus?.POR_CONFIRMAR ?? 0 },
                    { label: 'Egresados', val: resumen.desglose_estatus?.EGRESADO ?? 0 },
                    { label: 'Retirados', val: resumen.desglose_estatus?.RETIRADO ?? 0 },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="rounded-xl border border-slate-200/80 bg-slate-50 p-3 text-center"
                    >
                      <p className="text-xl font-extrabold text-navy-950">{item.val}</p>
                      <p className="mt-0.5 text-[11px] font-medium text-slate-500">{item.label}</p>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </div>

          {/* Matrícula por Grado */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy-900/10 text-navy-900">
                  <Layers className="h-4 w-4" />
                </div>
                <h3 className="text-base font-bold text-navy-950">Matrícula por Grado</h3>
              </div>
              <Link
                to="/director/academico"
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-navy-900 hover:underline"
              >
                Gestionar grados y secciones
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
                        <div>
                          <p className="font-bold text-navy-950">{g.nombre_grado}</p>
                          <p className="text-xs text-slate-500">
                            {g.total_secciones}{' '}
                            {g.total_secciones === 1 ? 'sección' : 'secciones'}
                          </p>
                        </div>
                        <span className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-navy-900">
                          {g.inscritos} / {g.cupo_total}
                        </span>
                      </div>

                      <div className="mt-3.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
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
                No hay grados registrados en este ciclo escolar.
              </p>
            )}
          </section>

          {/* Ocupación detallada por Sección */}
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-6 py-4">
              <h3 className="text-base font-bold text-navy-950">
                Ocupación Detallada por Sección
              </h3>
              <Link
                to="/director/respaldos"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-navy-900 transition hover:border-blue-300 hover:bg-blue-50"
              >
                <HardDriveUpload className="h-3.5 w-3.5 text-blue-700" />
                Respaldos en Drive
              </Link>
            </div>

            {resumen.matricula_por_seccion?.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold tracking-wider text-slate-500 uppercase">
                      <th className="px-6 py-3.5">Grado</th>
                      <th className="px-4 py-3.5">Sección</th>
                      <th className="px-4 py-3.5">Turno</th>
                      <th className="px-4 py-3.5">Ocupación</th>
                      <th className="px-4 py-3.5">Disponibles</th>
                      <th className="px-6 py-3.5">Progreso</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {resumen.matricula_por_seccion.map((sec) => {
                      const pct = Math.min(100, Math.max(0, Number(sec.porcentaje_ocupacion) || 0));
                      const llena = sec.disponibles === 0;

                      return (
                        <tr key={sec.id_seccion} className="transition hover:bg-slate-50/80">
                          <td className="px-6 py-3.5 font-semibold text-navy-950">
                            {sec.nombre_grado}
                          </td>
                          <td className="px-4 py-3.5">
                            <span className="inline-flex items-center rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-navy-900">
                              Sección {sec.letra}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-xs font-medium text-slate-600">
                            {sec.turno}
                          </td>
                          <td className="px-4 py-3.5 font-semibold text-slate-800">
                            {sec.ocupados} / {sec.cupo_maximo}
                          </td>
                          <td className="px-4 py-3.5">
                            <span
                              className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-bold ${llena
                                  ? 'border-red-200 bg-red-50 text-red-700'
                                  : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                }`}
                            >
                              {llena ? 'Llena' : `${sec.disponibles} cupos`}
                            </span>
                          </td>
                          <td className="w-52 px-6 py-3.5">
                            <div className="flex items-center gap-2.5">
                              <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200">
                                <div
                                  className={`h-full rounded-full transition-all ${llena ? 'bg-red-600' : 'bg-blue-700'
                                    }`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                              <span className="w-10 text-right text-xs font-semibold text-slate-600">
                                {pct}%
                              </span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="p-6 text-center text-sm text-slate-500">
                No hay secciones creadas en este ciclo escolar.
              </p>
            )}
          </section>
        </>
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="text-sm font-semibold text-navy-950">
            No se pudo mostrar el resumen estadístico
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Verifica la conexión con el servidor e intenta actualizar nuevamente.
          </p>
          <button
            type="button"
            onClick={() => cargarDatos(cicloSeleccionado, true)}
            className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-navy-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-navy-800"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Reintentar
          </button>
        </div>
      )}
    </div>
  );
}