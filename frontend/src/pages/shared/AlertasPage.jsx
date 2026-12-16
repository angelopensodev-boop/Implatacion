// src/pages/shared/AlertasPage.jsx
import { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, CheckCheck, Clock, FileWarning, Layers, RefreshCw, User } from 'lucide-react';
import api from '../../services/api';
import { FeedbackBanner } from '../../components/FeedbackToast';

const DEMO_ALERTAS_INICIALES = [
  {
    id_alerta: 1,
    tipo_alerta: 'NUEVA_SECCION_SECRETARIA',
    nombre_ciclo: '2026-2027 (Demo)',
    titulo: 'Sección de emergencia creada en 1er Grado',
    mensaje:
      'Secretaría habilitó la Sección "C" (Turno Tarde) tras alcanzarse el cupo máximo en las secciones A y B.',
    destino_nombre: 'Dirección',
    creada_en: new Date(Date.now() - 1000 * 60 * 45).toISOString(),
    leida: 0,
  },
  {
    id_alerta: 2,
    tipo_alerta: 'DOCUMENTOS_PENDIENTES',
    nombre_ciclo: '2026-2027 (Demo)',
    titulo: 'Expediente con recaudos faltantes',
    mensaje:
      'El estudiante Mateo Rojas (2do Grado "A") tiene pendiente consignar copia de partida de nacimiento y certificado de vacunas.',
    destino_nombre: 'Secretaría / Representante',
    creada_en: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(),
    leida: 0,
  },
  {
    id_alerta: 3,
    tipo_alerta: 'DOCUMENTOS_PENDIENTES',
    nombre_ciclo: '2026-2027 (Demo)',
    titulo: 'Recaudos verificados y completados',
    mensaje:
      'El representante de Sofía Pérez consignó la constancia de niño sano pendiente en Secretaría.',
    destino_nombre: 'Secretaría',
    creada_en: new Date(Date.now() - 1000 * 60 * 60 * 28).toISOString(),
    leida: 1,
  },
];

const TIPO_ALERTA_CONFIG = {
  NUEVA_SECCION_SECRETARIA: {
    label: 'Sección de emergencia',
    badgeClass: 'border-blue-200 bg-blue-50 text-blue-800',
    iconBgClass: 'bg-blue-50 text-blue-700',
    Icono: Layers,
  },
  DOCUMENTOS_PENDIENTES: {
    label: 'Documentos pendientes',
    badgeClass: 'border-slate-300 bg-slate-100 text-navy-900',
    iconBgClass: 'bg-navy-900/10 text-navy-900',
    Icono: FileWarning,
  },
};

function obtenerConfigTipo(tipo) {
  if (TIPO_ALERTA_CONFIG[tipo]) return TIPO_ALERTA_CONFIG[tipo];
  const labelLimpio = tipo ? String(tipo).replace(/_/g, ' ').toLowerCase() : 'Notificación';
  return {
    label: labelLimpio.charAt(0).toUpperCase() + labelLimpio.slice(1),
    badgeClass: 'border-slate-200 bg-slate-100 text-slate-700',
    iconBgClass: 'bg-slate-100 text-slate-600',
    Icono: Bell,
  };
}

function formatearFecha(valor) {
  if (!valor) return 'Fecha no disponible';
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return 'Fecha no disponible';
  return fecha.toLocaleString('es-VE', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function esModoDemo() {
  const tokenActual = localStorage.getItem('token') || '';
  return import.meta.env.DEV && tokenActual.startsWith('preview.');
}

export default function AlertasPage() {
  const demoAlertasRef = useRef(DEMO_ALERTAS_INICIALES);

  const [alertas, setAlertas] = useState([]);
  const [filtro, setFiltro] = useState('0'); // '0' pendientes, '1' atendidas, 'todas'
  const [cargando, setCargando] = useState(true);
  const [procesandoId, setProcesandoId] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const cargarAlertas = useCallback(
    async (limpiarFeedback = true) => {
      if (limpiarFeedback) setFeedback(null);

      if (esModoDemo()) {
        const filtradas =
          filtro === 'todas'
            ? demoAlertasRef.current
            : demoAlertasRef.current.filter((a) => String(a.leida ? 1 : 0) === filtro);
        setAlertas(filtradas);
        setCargando(false);
        return;
      }

      setCargando(true);
      try {
        const url = filtro === 'todas' ? '/alertas' : `/alertas?leida=${filtro}`;
        const { data } = await api.get(url);
        setAlertas(Array.isArray(data) ? data : []);
      } catch (err) {
        setFeedback({
          tipo: 'error',
          mensaje: err.response?.data?.mensaje || 'No se pudieron cargar las alertas del sistema.',
        });
      } finally {
        setCargando(false);
      }
    },
    [filtro]
  );

  useEffect(() => {
    cargarAlertas(true);
  }, [cargarAlertas]);

  async function handleAtender(idAlerta) {
    setProcesandoId(idAlerta);
    setFeedback(null);

    if (esModoDemo()) {
      demoAlertasRef.current = demoAlertasRef.current.map((a) =>
        a.id_alerta === idAlerta ? { ...a, leida: 1 } : a
      );
      setFeedback({
        tipo: 'exito',
        mensaje: 'Alerta marcada como atendida (modo demostración).',
      });
      await cargarAlertas(false);
      setProcesandoId(null);
      return;
    }

    try {
      const { data } = await api.patch(`/alertas/${idAlerta}/atender`);
      setFeedback({
        tipo: 'exito',
        mensaje: data.mensaje || 'Alerta marcada como atendida.',
      });
      await cargarAlertas(false);
    } catch (err) {
      setFeedback({
        tipo: 'error',
        mensaje: err.response?.data?.mensaje || 'Error al atender la alerta.',
      });
    } finally {
      setProcesandoId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Encabezado y controles */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-navy-950 sm:text-2xl">
            Bandeja de Alertas del Sistema
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Notificaciones automáticas por secciones de emergencia y documentos pendientes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="tablist"
            aria-label="Filtrar alertas por estado"
            className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1"
          >
            {[
              { id: '0', label: 'Pendientes' },
              { id: '1', label: 'Atendidas' },
              { id: 'todas', label: 'Todas' },
            ].map((tab) => {
              const activo = filtro === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={activo}
                  onClick={() => setFiltro(tab.id)}
                  className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition ${activo
                      ? 'bg-navy-900 text-white shadow-2xs'
                      : 'text-slate-600 hover:bg-white hover:text-navy-900'
                    }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => cargarAlertas(true)}
            disabled={cargando}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-navy-900 transition hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${cargando ? 'animate-spin' : ''}`} />
            Actualizar
          </button>
        </div>
      </div>

      <FeedbackBanner feedback={feedback} onClose={() => setFeedback(null)} />

      {cargando ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      ) : alertas.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
            <Bell className="h-6 w-6" />
          </div>
          <p className="mt-3 text-sm font-bold text-navy-950">No hay alertas para mostrar</p>
          <p className="mt-1 text-xs text-slate-500">
            Cambia el filtro superior o actualiza para revisar nuevas notificaciones.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {alertas.map((alerta) => {
            const leida = Boolean(alerta.leida);
            const config = obtenerConfigTipo(alerta.tipo_alerta);
            const IconoTipo = config.Icono;

            return (
              <article
                key={alerta.id_alerta}
                className={`flex flex-col justify-between gap-4 rounded-2xl border p-5 shadow-xs transition sm:flex-row sm:items-center ${leida
                    ? 'border-slate-200 bg-slate-50/70'
                    : 'border-slate-200 border-l-4 border-l-blue-700 bg-white hover:shadow-sm'
                  }`}
              >
                <div className="flex items-start gap-3.5">
                  <div
                    className={`mt-0.5 hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl sm:flex ${leida ? 'bg-slate-200/70 text-slate-500' : config.iconBgClass
                      }`}
                  >
                    <IconoTipo className="h-5 w-5" />
                  </div>

                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${config.badgeClass}`}
                      >
                        {config.label}
                      </span>

                      {alerta.nombre_ciclo && (
                        <span className="text-xs font-medium text-slate-500">
                          Ciclo {alerta.nombre_ciclo}
                        </span>
                      )}

                      {leida ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                          <CheckCheck className="h-3 w-3" />
                          Atendida
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700">
                          <Clock className="h-3 w-3" />
                          Pendiente
                        </span>
                      )}
                    </div>

                    <h3
                      className={`text-base font-bold ${leida ? 'text-slate-700' : 'text-navy-950'
                        }`}
                    >
                      {alerta.titulo}
                    </h3>

                    <p className="text-sm leading-relaxed text-slate-600">{alerta.mensaje}</p>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-xs text-slate-400">
                      {alerta.destino_nombre && (
                        <span className="inline-flex items-center gap-1 font-medium text-slate-500">
                          <User className="h-3.5 w-3.5 text-slate-400" />
                          Dirigida a: {alerta.destino_nombre}
                        </span>
                      )}
                      <span>{formatearFecha(alerta.creada_en)}</span>
                    </div>
                  </div>
                </div>

                {!leida && (
                  <button
                    type="button"
                    disabled={procesandoId === alerta.id_alerta}
                    onClick={() => handleAtender(alerta.id_alerta)}
                    className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-navy-900 px-4 py-2.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <CheckCheck className="h-4 w-4 text-blue-200" />
                    {procesandoId === alerta.id_alerta ? 'Marcando...' : 'Marcar como atendida'}
                  </button>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}