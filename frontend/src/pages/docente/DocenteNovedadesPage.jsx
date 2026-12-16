// src/pages/docente/DocenteNovedadesPage.jsx
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Calendar,
  Clock,
  Eye,
  EyeOff,
  MessageSquarePlus,
  RefreshCw,
  Send,
  User,
  Users,
} from 'lucide-react';
import api from '../../services/api';
import { FeedbackBanner } from '../../components/FeedbackToast';

const DEMO_SECCIONES = [
  {
    id_seccion: 1,
    nombre_grado: '1er Grado',
    letra: 'A',
    nombre_turno: 'MAÑANA',
    estudiantes: [
      {
        id_estudiante: 101,
        cedula_escolar: '11912345678',
        apellidos: 'Rojas Silva',
        nombres: 'Mateo Alejandro',
      },
      {
        id_estudiante: 102,
        cedula_escolar: '11923456789',
        apellidos: 'Pérez Mendoza',
        nombres: 'Sofía Valentina',
      },
      {
        id_estudiante: 103,
        cedula_escolar: '11934567890',
        apellidos: 'Giménez Escalona',
        nombres: 'Diego Andrés',
      },
    ],
  },
  {
    id_seccion: 2,
    nombre_grado: '1er Grado',
    letra: 'B',
    nombre_turno: 'TARDE',
    estudiantes: [
      {
        id_estudiante: 104,
        cedula_escolar: '12045678901',
        apellidos: 'Alvarado Torres',
        nombres: 'Camila Victoria',
      },
    ],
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

function obtenerFechaLocalHoy() {
  const ahora = new Date();
  const anio = ahora.getFullYear();
  const mes = String(ahora.getMonth() + 1).padStart(2, '0');
  const dia = String(ahora.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

export default function DocenteNovedadesPage() {
  const [searchParams] = useSearchParams();
  const seccionInicial = searchParams.get('seccion') || '';

  const [secciones, setSecciones] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [publicadasSesion, setPublicadasSesion] = useState([]);

  // Form
  const [alcance, setAlcance] = useState('SECCION'); // 'SECCION' | 'ESTUDIANTE'
  const [idSeccion, setIdSeccion] = useState(seccionInicial);
  const [idEstudiante, setIdEstudiante] = useState('');
  const [titulo, setTitulo] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [fechaEvento, setFechaEvento] = useState(() => obtenerFechaLocalHoy());
  const [visibleRepresentante, setVisibleRepresentante] = useState(true);

  const cargarSecciones = useCallback(async (limpiarFeedback = false) => {
    if (limpiarFeedback) setFeedback(null);

    if (esModoDemo()) {
      setSecciones(DEMO_SECCIONES);
      setIdSeccion((prev) => {
        if (prev && DEMO_SECCIONES.some((s) => String(s.id_seccion) === String(prev))) {
          return String(prev);
        }
        return String(DEMO_SECCIONES[0].id_seccion);
      });
      setCargando(false);
      return;
    }

    setCargando(true);
    try {
      const { data } = await api.get('/docente/mis-secciones');
      const lista = extraerLista(data, 'secciones');
      setSecciones(lista);
      if (lista.length > 0) {
        setIdSeccion((prev) => {
          if (prev && lista.some((s) => String(s.id_seccion) === String(prev))) {
            return String(prev);
          }
          return String(lista[0].id_seccion);
        });
      }
    } catch (err) {
      setFeedback({
        tipo: 'error',
        mensaje: err.response?.data?.mensaje || 'No se pudieron cargar tus secciones.',
      });
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarSecciones(false);

    function handleCicloActualizado() {
      cargarSecciones(false);
    }
    window.addEventListener('ciclo-actualizado', handleCicloActualizado);
    return () => window.removeEventListener('ciclo-actualizado', handleCicloActualizado);
  }, [cargarSecciones]);

  const seccionActual = useMemo(
    () => secciones.find((s) => String(s.id_seccion) === String(idSeccion)) || null,
    [secciones, idSeccion]
  );

  const estudiantesSeccion = useMemo(
    () => seccionActual?.estudiantes || [],
    [seccionActual]
  );

  useEffect(() => {
    if (alcance === 'ESTUDIANTE' && estudiantesSeccion.length > 0) {
      setIdEstudiante((prev) => {
        if (prev && estudiantesSeccion.some((e) => String(e.id_estudiante) === String(prev))) {
          return prev;
        }
        return String(estudiantesSeccion[0].id_estudiante);
      });
    } else if (alcance === 'SECCION') {
      setIdEstudiante('');
    }
  }, [alcance, estudiantesSeccion]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!idSeccion || !titulo.trim() || !descripcion.trim() || !fechaEvento) {
      setFeedback({
        tipo: 'error',
        mensaje: 'Sección, título, descripción y fecha del evento son obligatorios.',
      });
      return;
    }

    if (alcance === 'ESTUDIANTE' && !idEstudiante) {
      setFeedback({
        tipo: 'error',
        mensaje: 'Selecciona el estudiante al que va dirigida la novedad.',
      });
      return;
    }

    const estudianteObj = estudiantesSeccion.find(
      (est) => String(est.id_estudiante) === String(idEstudiante)
    );
    const resumenLocal = {
      id: Date.now(),
      alcance,
      destino:
        alcance === 'ESTUDIANTE' && estudianteObj
          ? `${estudianteObj.apellidos}, ${estudianteObj.nombres}`
          : `${seccionActual?.nombre_grado || 'Sección'} · Sección ${seccionActual?.letra || ''}`,
      titulo: titulo.trim(),
      descripcion: descripcion.trim(),
      fecha_evento: fechaEvento,
      visible_representante: visibleRepresentante,
    };

    setEnviando(true);
    setFeedback(null);

    if (esModoDemo()) {
      setPublicadasSesion((prev) => [resumenLocal, ...prev]);
      setFeedback({
        tipo: 'exito',
        mensaje: 'Novedad registrada exitosamente (modo demostración).',
      });
      setTitulo('');
      setDescripcion('');
      setEnviando(false);
      return;
    }

    try {
      const { data } = await api.post('/docente/novedades', {
        alcance,
        id_seccion: Number(idSeccion),
        id_estudiante: alcance === 'ESTUDIANTE' ? Number(idEstudiante) : null,
        titulo: titulo.trim(),
        descripcion: descripcion.trim(),
        fecha_evento: fechaEvento,
        visible_representante: visibleRepresentante,
      });

      setPublicadasSesion((prev) => [resumenLocal, ...prev]);
      setFeedback({
        tipo: 'exito',
        mensaje: data.mensaje || 'Novedad registrada exitosamente.',
      });
      setTitulo('');
      setDescripcion('');
    } catch (err) {
      setFeedback({
        tipo: 'error',
        mensaje: err.response?.data?.mensaje || 'No se pudo registrar la novedad.',
      });
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Encabezado */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-navy-950 sm:text-2xl">
            Registro de Novedades y Eventos
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Reporta observaciones, logros, incidencias o convocatorias para una sección completa o
            un estudiante específico.
          </p>
        </div>

        <button
          type="button"
          onClick={() => cargarSecciones(true)}
          disabled={cargando}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-navy-900 transition hover:bg-slate-50 disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${cargando ? 'animate-spin' : ''}`} />
          Actualizar
        </button>
      </div>

      <FeedbackBanner feedback={feedback} onClose={() => setFeedback(null)} />

      {/* Formulario de novedad */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="mb-5 flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
            <MessageSquarePlus className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-base font-bold text-navy-950">Nueva Observación o Evento</h3>
            <p className="text-xs text-slate-500">
              Completa los detalles del reporte y elige si será visible en el portal familiar.
            </p>
          </div>
        </div>

        {cargando ? (
          <div className="h-52 animate-pulse rounded-xl bg-slate-100" />
        ) : secciones.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-10 text-center">
            <p className="text-sm font-semibold text-navy-950">Sin secciones asignadas</p>
            <p className="mt-1 text-xs text-slate-500">
              No tienes secciones asignadas en el ciclo activo para reportar novedades.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Selector de alcance */}
            <div>
              <p className="mb-2 text-xs font-bold tracking-wider text-slate-600 uppercase">
                Alcance del Reporte *
              </p>
              <div
                role="group"
                aria-label="Alcance del reporte"
                className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1"
              >
                <button
                  type="button"
                  aria-pressed={alcance === 'SECCION'}
                  onClick={() => setAlcance('SECCION')}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold transition ${alcance === 'SECCION'
                      ? 'bg-navy-900 text-white shadow-2xs'
                      : 'text-slate-600 hover:bg-white hover:text-navy-900'
                    }`}
                >
                  <Users className="h-3.5 w-3.5" />
                  Toda la Sección
                </button>
                <button
                  type="button"
                  aria-pressed={alcance === 'ESTUDIANTE'}
                  onClick={() => setAlcance('ESTUDIANTE')}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold transition ${alcance === 'ESTUDIANTE'
                      ? 'bg-navy-900 text-white shadow-2xs'
                      : 'text-slate-600 hover:bg-white hover:text-navy-900'
                    }`}
                >
                  <User className="h-3.5 w-3.5" />
                  Estudiante Específico
                </button>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label
                  htmlFor="nov-seccion"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Sección *
                </label>
                <select
                  id="nov-seccion"
                  value={idSeccion}
                  onChange={(e) => setIdSeccion(e.target.value)}
                  disabled={enviando}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20 focus:outline-none disabled:bg-slate-100"
                >
                  {secciones.map((s) => (
                    <option key={s.id_seccion} value={s.id_seccion}>
                      {s.nombre_grado} · Sección {s.letra} ({s.nombre_turno})
                    </option>
                  ))}
                </select>
              </div>

              {alcance === 'ESTUDIANTE' && (
                <div>
                  <label
                    htmlFor="nov-estudiante"
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    Estudiante *
                  </label>
                  <select
                    id="nov-estudiante"
                    value={idEstudiante}
                    onChange={(e) => setIdEstudiante(e.target.value)}
                    disabled={enviando || estudiantesSeccion.length === 0}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20 focus:outline-none disabled:bg-slate-100"
                  >
                    {estudiantesSeccion.length === 0 ? (
                      <option value="">Sin alumnos inscritos en esta sección</option>
                    ) : (
                      estudiantesSeccion.map((est) => (
                        <option key={est.id_estudiante} value={est.id_estudiante}>
                          {est.apellidos}, {est.nombres} ({est.cedula_escolar})
                        </option>
                      ))
                    )}
                  </select>
                </div>
              )}

              <div>
                <label
                  htmlFor="nov-fecha"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Fecha del Evento *
                </label>
                <div className="relative">
                  <Calendar className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="nov-fecha"
                    type="date"
                    required
                    value={fechaEvento}
                    onChange={(e) => setFechaEvento(e.target.value)}
                    disabled={enviando}
                    className="w-full rounded-xl border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20 focus:outline-none disabled:bg-slate-100"
                  />
                </div>
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="nov-titulo" className="text-xs font-semibold text-slate-700">
                  Título *
                </label>
                <span className="text-[11px] font-medium text-slate-400">
                  {titulo.length} / 150
                </span>
              </div>
              <input
                id="nov-titulo"
                type="text"
                required
                maxLength={150}
                placeholder="Ej. Reunión de representantes / Excelente participación en clase"
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                disabled={enviando}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20 focus:outline-none disabled:bg-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="nov-descripcion"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Descripción detallada *
              </label>
              <textarea
                id="nov-descripcion"
                rows={4}
                required
                placeholder="Describe la observación, logro, incidencia o convocatoria con claridad..."
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
                disabled={enviando}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20 focus:outline-none disabled:bg-slate-100"
              />
            </div>

            {/* Visibilidad en Portal del Representante */}
            <label
              className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition ${visibleRepresentante
                  ? 'border-blue-200 bg-blue-50/50'
                  : 'border-slate-200 bg-slate-50'
                }`}
            >
              <input
                type="checkbox"
                checked={visibleRepresentante}
                onChange={(e) => setVisibleRepresentante(e.target.checked)}
                disabled={enviando}
                className="mt-0.5 h-4 w-4 rounded accent-navy-900"
              />
              <div className="min-w-0">
                <span className="flex items-center gap-1.5 text-sm font-bold text-navy-950">
                  {visibleRepresentante ? (
                    <Eye className="h-4 w-4 text-blue-700" />
                  ) : (
                    <EyeOff className="h-4 w-4 text-slate-500" />
                  )}
                  Visible en el Portal del Representante
                </span>
                <p className="mt-0.5 text-xs text-slate-500">
                  {visibleRepresentante
                    ? 'Los padres y tutores vinculados podrán leer este reporte desde su módulo de Boletín y Novedades.'
                    : 'Quedará guardado únicamente como registro interno para Dirección y el docente.'}
                </p>
              </div>
            </label>

            <div>
              <button
                type="submit"
                disabled={enviando || (alcance === 'ESTUDIANTE' && estudiantesSeccion.length === 0)}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-navy-900 px-5 py-2.5 text-sm font-semibold text-white shadow-2xs transition hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Send className="h-4 w-4 text-blue-200" />
                {enviando ? 'Publicando...' : 'Publicar Novedad'}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Registro rápido de novedades publicadas en esta sesión */}
      {publicadasSesion.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="mb-4 flex items-center gap-2">
            <Clock className="h-4 w-4 text-blue-700" />
            <h3 className="text-sm font-bold text-navy-950">
              Publicadas en esta sesión ({publicadasSesion.length})
            </h3>
          </div>

          <div className="space-y-3">
            {publicadasSesion.map((item) => (
              <article
                key={item.id}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-navy-900">
                      {item.alcance === 'ESTUDIANTE' ? 'Estudiante' : 'Sección'}: {item.destino}
                    </span>
                    <span className="text-xs font-medium text-slate-500">
                      Fecha: {item.fecha_evento}
                    </span>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${item.visible_representante
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-slate-200 bg-white text-slate-600'
                      }`}
                  >
                    {item.visible_representante ? (
                      <>
                        <Eye className="h-3 w-3" />
                        Visible a representantes
                      </>
                    ) : (
                      <>
                        <EyeOff className="h-3 w-3" />
                        Solo interno
                      </>
                    )}
                  </span>
                </div>

                <h4 className="mt-2 text-sm font-bold text-navy-950">{item.titulo}</h4>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">{item.descripcion}</p>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}