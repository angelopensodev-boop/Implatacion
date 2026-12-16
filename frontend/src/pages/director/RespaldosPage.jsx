// src/pages/director/RespaldosPage.jsx
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Cloud,
  DatabaseBackup,
  ExternalLink,
  HardDrive,
  Info,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import api from '../../services/api';
import { FeedbackBanner } from '../../components/FeedbackToast';

const DEMO_CICLO_ACTIVO = {
  id_ciclo: 1,
  nombre: '2026-2027 (Demo)',
  correo_google: 'ebbfeliciano2027@gmail.com',
  estado: 'ACTIVO',
  drive_root_id: null,
};

const DEMO_RESPALDOS_INICIALES = [
  {
    id_respaldo: 1,
    creado_en: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
    nombre_archivo: 'respaldo_2026-2027_completo.json',
    tipo_respaldo: 'MANUAL',
    drive_file_id: '1A2b3C4d5E6f7G8h9I0j',
    ejecutado_por: 'Carlos Mendoza',
    estado: 'EXITOSO',
    detalle_error: null,
  },
  {
    id_respaldo: 2,
    creado_en: new Date(Date.now() - 1000 * 60 * 60 * 72).toISOString(),
    nombre_archivo: 'respaldo_2026-2027_contingencia.json',
    tipo_respaldo: 'AUTOMATICO',
    drive_file_id: null,
    ejecutado_por: 'Sistema',
    estado: 'EXITOSO',
    detalle_error: null,
  },
];

const TIPO_RESPALDO_LABELS = {
  MANUAL: 'Manual',
  AUTOMATICO: 'Automático',
  CIERRE_CICLO: 'Cierre de ciclo',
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

function formatearFechaHora(valor) {
  if (!valor) return 'Sin fecha';
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return 'Sin fecha';
  return fecha.toLocaleString('es-VE', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function obtenerEtiquetaTipo(tipo) {
  const clave = String(tipo || '').toUpperCase();
  if (TIPO_RESPALDO_LABELS[clave]) return TIPO_RESPALDO_LABELS[clave];
  if (!clave) return 'General';
  const limpio = clave.replace(/_/g, ' ').toLowerCase();
  return limpio.charAt(0).toUpperCase() + limpio.slice(1);
}

export default function RespaldosPage() {
  const demoRespaldosRef = useRef(DEMO_RESPALDOS_INICIALES);

  const [cicloActivo, setCicloActivo] = useState(null);
  const [respaldos, setRespaldos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [respaldando, setRespaldando] = useState(false);
  const [vinculando, setVinculando] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const cargarTodo = useCallback(async (limpiarFeedback = false) => {
    if (limpiarFeedback) setFeedback(null);

    if (esModoDemo()) {
      setCicloActivo(DEMO_CICLO_ACTIVO);
      setRespaldos([...demoRespaldosRef.current]);
      setCargando(false);
      return;
    }

    setCargando(true);
    try {
      const [cicloRes, respRes] = await Promise.all([
        api.get('/ciclos/activo'),
        api.get('/drive/respaldos'),
      ]);
      setCicloActivo(cicloRes.data || null);
      setRespaldos(extraerLista(respRes.data, 'respaldos'));
    } catch (err) {
      setFeedback({
        tipo: 'error',
        mensaje: err.response?.data?.mensaje || 'No se pudo cargar el módulo de respaldos.',
      });
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarTodo(false);

    function handleCicloActualizado() {
      cargarTodo(false);
    }
    window.addEventListener('ciclo-actualizado', handleCicloActualizado);
    return () => window.removeEventListener('ciclo-actualizado', handleCicloActualizado);
  }, [cargarTodo]);

  const ultimoExitoso = useMemo(
    () => respaldos.find((r) => String(r.estado || '').toUpperCase() === 'EXITOSO') || null,
    [respaldos]
  );

  async function handleVincularDrive() {
    setVinculando(true);
    setFeedback(null);

    if (esModoDemo()) {
      setFeedback({
        tipo: 'info',
        titulo: 'Modo demostración activo',
        mensaje:
          'Al conectar el backend con credenciales de Google Drive, este botón abrirá el flujo oficial de autorización OAuth 2.0 para el ciclo activo.',
      });
      setVinculando(false);
      return;
    }

    try {
      const { data } = await api.get('/drive/auth-url');
      if (data?.url) {
        window.open(data.url, '_blank', 'noopener,noreferrer');
        setFeedback({
          tipo: 'info',
          titulo: 'Autorización iniciada',
          mensaje:
            'Se abrió la ventana de autorización de Google Drive. Al finalizar, actualiza esta página para verificar la vinculación.',
        });
      } else {
        setFeedback({
          tipo: 'info',
          titulo: 'Enlace de autorización no disponible',
          mensaje:
            'El servidor no devolvió un enlace de Google Drive. Los respaldos permanecerán en contingencia local.',
        });
      }
    } catch (err) {
      setFeedback({
        tipo: 'info',
        titulo: 'Google Drive pendiente por configurar',
        mensaje:
          err.response?.data?.mensaje ||
          'La integración con Google Drive aún no está configurada en el servidor. Los respaldos se guardarán localmente.',
      });
    } finally {
      setVinculando(false);
    }
  }

  async function handleRespaldarAhora() {
    setRespaldando(true);
    setFeedback(null);

    if (esModoDemo()) {
      const nuevoId =
        demoRespaldosRef.current.reduce((max, item) => Math.max(max, item.id_respaldo), 0) + 1;
      const marcaTiempo = new Date().toISOString().slice(0, 10);
      const nombreArchivo = `respaldo_2026-2027_${marcaTiempo}_${nuevoId}.json`;

      demoRespaldosRef.current = [
        {
          id_respaldo: nuevoId,
          creado_en: new Date().toISOString(),
          nombre_archivo: nombreArchivo,
          tipo_respaldo: 'MANUAL',
          drive_file_id: null,
          ejecutado_por: 'Dirección (Demo)',
          estado: 'EXITOSO',
          detalle_error: null,
        },
        ...demoRespaldosRef.current,
      ];

      setFeedback({
        tipo: 'exito',
        titulo: 'Respaldo guardado en contingencia local (modo demostración)',
        mensaje: `Archivo: ${nombreArchivo} · Estudiantes: 148, Inscripciones: 148.`,
        persistente: true,
      });
      await cargarTodo(false);
      setRespaldando(false);
      return;
    }

    try {
      const { data } = await api.post('/drive/respaldar');
      setFeedback({
        tipo: 'exito',
        titulo:
          data.modo === 'GOOGLE_DRIVE'
            ? 'Respaldo subido a Google Drive'
            : 'Respaldo guardado en contingencia local',
        mensaje: `Archivo: ${data.nombre_archivo} · Estudiantes: ${data.resumen_conteos?.estudiantes ?? 0}, Inscripciones: ${data.resumen_conteos?.inscripciones ?? 0}.`,
        persistente: true,
      });
      await cargarTodo(false);
    } catch (err) {
      setFeedback({
        tipo: 'error',
        mensaje: err.response?.data?.mensaje || 'Error al generar el respaldo manual.',
      });
      await cargarTodo(false);
    } finally {
      setRespaldando(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Encabezado */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-navy-950 sm:text-2xl">
            Respaldos y Google Drive
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Vinculación de la cuenta Google del ciclo escolar activo, respaldos completos e
            historial de copias de seguridad.
          </p>
        </div>

        <button
          type="button"
          onClick={() => cargarTodo(true)}
          disabled={cargando}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-navy-900 transition hover:bg-slate-50 disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${cargando ? 'animate-spin' : ''}`} />
          Actualizar
        </button>
      </div>

      <FeedbackBanner feedback={feedback} onClose={() => setFeedback(null)} />

      {/* Panel de acciones */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Cuenta Google Drive */}
        <section className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                  <Cloud className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-navy-950">
                    Cuenta Google Drive del Ciclo
                  </h3>
                  <p className="text-xs text-slate-500">
                    {cicloActivo
                      ? `${cicloActivo.nombre} · ${cicloActivo.correo_google || 'Sin correo asignado'}`
                      : 'Sin ciclo escolar activo'}
                  </p>
                </div>
              </div>

              {cicloActivo && (
                <span
                  className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${cicloActivo.drive_root_id
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border-slate-200 bg-slate-100 text-slate-600'
                    }`}
                >
                  {cicloActivo.drive_root_id ? 'Vinculado' : 'Local'}
                </span>
              )}
            </div>

            <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed text-slate-600">
              {cicloActivo?.drive_root_id ? (
                <div className="flex items-start gap-2.5 text-emerald-800">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <div>
                    <p className="font-bold">Google Drive vinculado correctamente</p>
                    <p className="mt-0.5 font-mono text-[11px] text-emerald-700">
                      Carpeta raíz ID: {cicloActivo.drive_root_id}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex items-start gap-2.5">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-navy-800" />
                  <p>
                    No hay carpeta de Google Drive vinculada todavía para este ciclo. Mientras no se
                    complete la autorización OAuth 2.0, las copias se almacenan automáticamente en{' '}
                    <strong className="text-navy-900">modo contingencia local</strong>.
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              disabled={vinculando || !cicloActivo}
              onClick={handleVincularDrive}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-navy-900 transition hover:border-navy-900 hover:bg-navy-900 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              <ExternalLink className="h-4 w-4" />
              {vinculando
                ? 'Generando enlace...'
                : cicloActivo?.drive_root_id
                  ? 'Reautorizar Google Drive'
                  : 'Vincular Google Drive'}
            </button>
          </div>
        </section>

        {/* Tarjeta de Respaldo Manual */}
        <section className="relative flex flex-col justify-between overflow-hidden rounded-2xl border border-navy-900 bg-gradient-to-br from-navy-950 via-navy-900 to-navy-800 p-6 text-white shadow-sm">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-16 -right-16 h-48 w-48 rounded-full bg-blue-500/15 blur-2xl"
          />

          <div className="relative z-10">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-blue-200">
                <DatabaseBackup className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">Respaldo Manual Completo</h3>
                <p className="text-xs text-slate-300">
                  Exporta grados, secciones, estudiantes, representantes, inscripciones y
                  calificaciones en formato JSON.
                </p>
              </div>
            </div>

            <div className="mt-5 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-xs text-slate-200">
              {ultimoExitoso ? (
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-blue-300" />
                  <span>
                    Última copia exitosa:{' '}
                    <strong className="text-white">
                      {formatearFechaHora(ultimoExitoso.creado_en)}
                    </strong>
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-slate-300">
                  <Clock className="h-4 w-4 shrink-0 text-blue-300" />
                  <span>Aún no se registran respaldos exitosos en este ciclo.</span>
                </div>
              )}
            </div>
          </div>

          <div className="relative z-10 mt-6">
            <button
              type="button"
              disabled={respaldando || !cicloActivo}
              onClick={handleRespaldarAhora}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-navy-950 shadow-sm transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <DatabaseBackup className="h-4 w-4 text-blue-700" />
              {respaldando ? 'Generando respaldo...' : 'Ejecutar Respaldo Ahora'}
            </button>
          </div>
        </section>
      </div>

      {/* Tabla histórica */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy-900/10 text-navy-900">
              <HardDrive className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-navy-950">
                Historial de Respaldos ({respaldos.length})
              </h3>
              <p className="text-xs text-slate-500">
                Registro cronológico de copias generadas en Google Drive y en contingencia local.
              </p>
            </div>
          </div>
        </div>

        {cargando ? (
          <div className="p-6">
            <div className="h-36 animate-pulse rounded-xl bg-slate-100" />
          </div>
        ) : respaldos.length === 0 ? (
          <div className="p-10 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <DatabaseBackup className="h-6 w-6" />
            </div>
            <p className="mt-3 text-sm font-semibold text-navy-950">
              Aún no se han ejecutado respaldos en el ciclo activo
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Usa el botón superior para generar la primera copia de seguridad del período.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold tracking-wider text-slate-500 uppercase">
                  <th className="px-6 py-3.5">Fecha</th>
                  <th className="px-4 py-3.5">Archivo</th>
                  <th className="px-4 py-3.5">Tipo</th>
                  <th className="px-4 py-3.5">Destino</th>
                  <th className="px-4 py-3.5">Ejecutado por</th>
                  <th className="px-6 py-3.5">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {respaldos.map((r) => {
                  const exitoso = String(r.estado || '').toUpperCase() === 'EXITOSO';
                  const driveId = r.drive_file_id ? String(r.drive_file_id) : '';

                  return (
                    <tr key={r.id_respaldo} className="transition hover:bg-slate-50/80">
                      <td className="px-6 py-3.5 text-xs whitespace-nowrap text-slate-600">
                        {formatearFechaHora(r.creado_en)}
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-mono text-xs font-semibold text-navy-950">
                          {r.nombre_archivo || 'Sin nombre'}
                        </p>
                        {!exitoso && r.detalle_error && (
                          <p className="mt-1 text-[11px] font-medium text-red-700">
                            {r.detalle_error}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="inline-flex rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                          {obtenerEtiquetaTipo(r.tipo_respaldo)}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        {driveId ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 font-semibold text-blue-800">
                            <Cloud className="h-3.5 w-3.5" />
                            Drive ({driveId.slice(0, 10)}...)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 font-semibold text-slate-700">
                            <HardDrive className="h-3.5 w-3.5 text-navy-800" />
                            Contingencia local
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-xs font-medium text-slate-600">
                        {r.ejecutado_por || 'Sistema'}
                      </td>
                      <td className="px-6 py-3.5">
                        {exitoso ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                            <CheckCircle2 className="h-3 w-3" />
                            Exitoso
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-[11px] font-bold text-red-700">
                            <XCircle className="h-3 w-3" />
                            Fallido
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}