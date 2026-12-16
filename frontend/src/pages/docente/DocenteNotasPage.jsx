// src/pages/docente/DocenteNotasPage.jsx
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FileSpreadsheet, Plus, RefreshCw, Save, Search } from 'lucide-react';
import api from '../../services/api';
import { FeedbackBanner } from '../../components/FeedbackToast';

const LAPSOS = [
  { value: '1ER_LAPSO', label: '1er Lapso' },
  { value: '2DO_LAPSO', label: '2do Lapso' },
  { value: '3ER_LAPSO', label: '3er Lapso' },
  { value: 'FINAL', label: 'Evaluación Final' },
];

const AREAS_BASE = ['matematica', 'lenguaje', 'ciencias', 'sociales'];

const AREA_LABELS = {
  matematica: 'Matemática',
  lenguaje: 'Lenguaje',
  ciencias: 'Ciencias',
  sociales: 'Sociales',
};

const DEMO_SECCIONES = [
  {
    id_seccion: 1,
    nombre_grado: '1er Grado',
    letra: 'A',
    nombre_turno: 'MAÑANA',
    estudiantes: [
      {
        id_inscripcion: 11,
        cedula_escolar: '11912345678',
        apellidos: 'Rojas Silva',
        nombres: 'Mateo Alejandro',
      },
      {
        id_inscripcion: 12,
        cedula_escolar: '11923456789',
        apellidos: 'Pérez Mendoza',
        nombres: 'Sofía Valentina',
      },
      {
        id_inscripcion: 13,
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
        id_inscripcion: 21,
        cedula_escolar: '12045678901',
        apellidos: 'Alvarado Torres',
        nombres: 'Camila Victoria',
      },
    ],
  },
];

const DEMO_NOTAS_INICIALES = {
  '1::1ER_LAPSO': [
    {
      id_inscripcion: 11,
      calificaciones_json: {
        matematica: 'A',
        lenguaje: 'A',
        ciencias: 'B',
        sociales: 'A',
        observacion: 'Participación activa y excelente lectura.',
      },
    },
    {
      id_inscripcion: 12,
      calificaciones_json: {
        matematica: 'A',
        lenguaje: 'A',
        ciencias: 'A',
        sociales: 'A',
        observacion: 'Desempeño sobresaliente en todas las áreas.',
      },
    },
  ],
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
      return JSON.parse(raw);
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

function obtenerLabelLapso(valor) {
  return LAPSOS.find((l) => l.value === valor)?.label || valor;
}

export default function DocenteNotasPage() {
  const [searchParams] = useSearchParams();
  const seccionInicial = searchParams.get('seccion') || '';

  const demoNotasRef = useRef(DEMO_NOTAS_INICIALES);

  const [secciones, setSecciones] = useState([]);
  const [idSeccion, setIdSeccion] = useState(seccionInicial);
  const [lapso, setLapso] = useState('1ER_LAPSO');

  const [areas, setAreas] = useState(AREAS_BASE);
  const [nuevaArea, setNuevaArea] = useState('');
  const [filtroEstudiante, setFiltroEstudiante] = useState('');

  // Mapa { [id_inscripcion]: { matematica: '18', ..., observacion: '...' } }
  const [borradores, setBorradores] = useState({});
  const [filasSucias, setFilasSucias] = useState(new Set());

  const [cargandoSecciones, setCargandoSecciones] = useState(true);
  const [cargandoNotas, setCargandoNotas] = useState(false);
  const [guardandoId, setGuardandoId] = useState(null);
  const [guardandoTodos, setGuardandoTodos] = useState(false);
  const [feedback, setFeedback] = useState(null);

  // 1. Cargar secciones asignadas al docente
  const cargarMisSecciones = useCallback(async () => {
    if (esModoDemo()) {
      setSecciones(DEMO_SECCIONES);
      setIdSeccion((prev) => {
        if (prev && DEMO_SECCIONES.some((s) => String(s.id_seccion) === String(prev))) {
          return String(prev);
        }
        return String(DEMO_SECCIONES[0].id_seccion);
      });
      setCargandoSecciones(false);
      return;
    }

    setCargandoSecciones(true);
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
      setCargandoSecciones(false);
    }
  }, []);

  useEffect(() => {
    cargarMisSecciones();

    function handleCicloActualizado() {
      cargarMisSecciones();
    }
    window.addEventListener('ciclo-actualizado', handleCicloActualizado);
    return () => window.removeEventListener('ciclo-actualizado', handleCicloActualizado);
  }, [cargarMisSecciones]);

  const seccionActual = useMemo(
    () => secciones.find((s) => String(s.id_seccion) === String(idSeccion)) || null,
    [secciones, idSeccion]
  );

  // 2. Cargar notas de la sección y lapso seleccionados
  const cargarNotas = useCallback(
    async (limpiarFeedback = false) => {
      if (!idSeccion) return;
      if (limpiarFeedback) setFeedback(null);

      const aplicarFilas = (notasRows) => {
        const areasDetectadas = new Set(AREAS_BASE);
        const nuevoMapa = {};

        for (const n of notasRows) {
          const cal = parseCalificaciones(n.calificaciones_json);
          const fila = {};
          for (const [k, v] of Object.entries(cal)) {
            if (k !== 'observacion') areasDetectadas.add(k);
            fila[k] = v !== undefined && v !== null ? String(v) : '';
          }
          nuevoMapa[n.id_inscripcion] = fila;
        }

        setAreas(Array.from(areasDetectadas));
        setBorradores(nuevoMapa);
        setFilasSucias(new Set());
      };

      if (esModoDemo()) {
        const clave = `${idSeccion}::${lapso}`;
        aplicarFilas(demoNotasRef.current[clave] || []);
        setCargandoNotas(false);
        return;
      }

      setCargandoNotas(true);
      try {
        const { data } = await api.get(
          `/docente/notas/${idSeccion}?lapso=${encodeURIComponent(lapso)}`
        );
        aplicarFilas(extraerLista(data, 'notas'));
      } catch (err) {
        setFeedback({
          tipo: 'error',
          mensaje: err.response?.data?.mensaje || 'Error al consultar las calificaciones.',
        });
      } finally {
        setCargandoNotas(false);
      }
    },
    [idSeccion, lapso]
  );

  useEffect(() => {
    cargarNotas(false);
  }, [cargarNotas]);

  const estudiantesFiltrados = useMemo(() => {
    const lista = seccionActual?.estudiantes || [];
    const q = filtroEstudiante.trim().toLowerCase();
    if (!q) return lista;
    return lista.filter((est) => {
      const cedula = String(est.cedula_escolar || '').toLowerCase();
      const nombre = `${est.apellidos || ''} ${est.nombres || ''}`.toLowerCase();
      return cedula.includes(q) || nombre.includes(q);
    });
  }, [seccionActual, filtroEstudiante]);

  function handleCampoChange(idInscripcion, campo, valor) {
    setBorradores((prev) => ({
      ...prev,
      [idInscripcion]: {
        ...(prev[idInscripcion] || {}),
        [campo]: valor,
      },
    }));
    setFilasSucias((prev) => {
      const next = new Set(prev);
      next.add(idInscripcion);
      return next;
    });
  }

  function construirPayloadCalificaciones(idInscripcion) {
    const fila = borradores[idInscripcion] || {};
    const cal = {};
    for (const area of areas) {
      const trimmed = String(fila[area] ?? '').trim();
      if (trimmed !== '') {
        const num = Number(trimmed);
        cal[area] = Number.isNaN(num) ? trimmed : num;
      }
    }
    const obsTrimmed = String(fila.observacion ?? '').trim();
    if (obsTrimmed) {
      cal.observacion = obsTrimmed;
    }
    return cal;
  }

  function guardarNotaEnDemo(idInscripcion, cal) {
    const clave = `${idSeccion}::${lapso}`;
    const actuales = demoNotasRef.current[clave] || [];
    const existe = actuales.some((item) => item.id_inscripcion === idInscripcion);
    demoNotasRef.current = {
      ...demoNotasRef.current,
      [clave]: existe
        ? actuales.map((item) =>
          item.id_inscripcion === idInscripcion ? { ...item, calificaciones_json: cal } : item
        )
        : [...actuales, { id_inscripcion: idInscripcion, calificaciones_json: cal }],
    };
  }

  async function guardarFila(est) {
    const cal = construirPayloadCalificaciones(est.id_inscripcion);
    if (Object.keys(cal).length === 0) {
      setFeedback({
        tipo: 'error',
        mensaje: `Ingresa al menos una calificación u observación para ${est.nombres} ${est.apellidos}.`,
      });
      return;
    }

    setGuardandoId(est.id_inscripcion);
    setFeedback(null);

    if (esModoDemo()) {
      guardarNotaEnDemo(est.id_inscripcion, cal);
      setFilasSucias((prev) => {
        const next = new Set(prev);
        next.delete(est.id_inscripcion);
        return next;
      });
      setFeedback({
        tipo: 'exito',
        mensaje: `Calificaciones de ${est.nombres} ${est.apellidos} (${obtenerLabelLapso(lapso)}) guardadas (modo demostración).`,
      });
      setGuardandoId(null);
      return;
    }

    try {
      await api.post('/docente/notas', {
        id_inscripcion: est.id_inscripcion,
        lapso,
        calificaciones_json: cal,
      });
      setFilasSucias((prev) => {
        const next = new Set(prev);
        next.delete(est.id_inscripcion);
        return next;
      });
      setFeedback({
        tipo: 'exito',
        mensaje: `Calificaciones de ${est.nombres} ${est.apellidos} (${obtenerLabelLapso(lapso)}) guardadas correctamente.`,
      });
    } catch (err) {
      setFeedback({
        tipo: 'error',
        mensaje: err.response?.data?.mensaje || 'Error al guardar las calificaciones.',
      });
    } finally {
      setGuardandoId(null);
    }
  }

  async function guardarTodasModificadas() {
    const estudiantes = seccionActual?.estudiantes || [];
    const pendientes = estudiantes.filter((e) => filasSucias.has(e.id_inscripcion));

    if (pendientes.length === 0) {
      setFeedback({
        tipo: 'info',
        mensaje: 'No hay cambios pendientes por guardar.',
      });
      return;
    }

    setGuardandoTodos(true);
    setFeedback(null);

    if (esModoDemo()) {
      let guardadas = 0;
      for (const est of pendientes) {
        const cal = construirPayloadCalificaciones(est.id_inscripcion);
        if (Object.keys(cal).length === 0) continue;
        guardarNotaEnDemo(est.id_inscripcion, cal);
        guardadas++;
      }
      setFilasSucias(new Set());
      setFeedback({
        tipo: 'exito',
        mensaje: `Se guardaron ${guardadas} registro(s) de calificaciones en ${obtenerLabelLapso(lapso)} (modo demostración).`,
      });
      setGuardandoTodos(false);
      return;
    }

    try {
      let guardadas = 0;
      for (const est of pendientes) {
        const cal = construirPayloadCalificaciones(est.id_inscripcion);
        if (Object.keys(cal).length === 0) continue;
        await api.post('/docente/notas', {
          id_inscripcion: est.id_inscripcion,
          lapso,
          calificaciones_json: cal,
        });
        guardadas++;
        setFilasSucias((prev) => {
          const next = new Set(prev);
          next.delete(est.id_inscripcion);
          return next;
        });
      }
      setFeedback({
        tipo: 'exito',
        mensaje: `Se guardaron ${guardadas} registro(s) de calificaciones en ${obtenerLabelLapso(lapso)}.`,
      });
      await cargarNotas(false);
    } catch (err) {
      setFeedback({
        tipo: 'error',
        mensaje: err.response?.data?.mensaje || 'Ocurrió un error al guardar el lote de notas.',
      });
    } finally {
      setGuardandoTodos(false);
    }
  }

  function agregarAreaPersonalizada() {
    const slug = nuevaArea
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');

    if (!slug || slug === 'observacion') {
      setNuevaArea('');
      return;
    }

    if (!areas.includes(slug)) {
      setAreas((prev) => [...prev, slug]);
    }
    setNuevaArea('');
  }

  return (
    <div className="space-y-6">
      {/* Encabezado */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-navy-950 sm:text-2xl">
            Carga de Calificaciones
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Selecciona la sección y el lapso para registrar o actualizar evaluaciones y
            observaciones.
          </p>
        </div>

        <button
          type="button"
          onClick={() => cargarNotas(true)}
          disabled={!idSeccion || cargandoNotas}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-navy-900 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${cargandoNotas ? 'animate-spin' : ''}`} />
          Recargar Notas
        </button>
      </div>

      <FeedbackBanner feedback={feedback} onClose={() => setFeedback(null)} />

      {/* Selectores y acciones */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label
              htmlFor="notas-seccion"
              className="mb-1.5 block text-xs font-bold tracking-wider text-slate-600 uppercase"
            >
              Sección Asignada
            </label>
            <select
              id="notas-seccion"
              value={idSeccion}
              disabled={cargandoSecciones || secciones.length === 0}
              onChange={(e) => setIdSeccion(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-navy-900 focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20 focus:outline-none disabled:bg-slate-100"
            >
              {secciones.length === 0 ? (
                <option value="">Sin secciones asignadas</option>
              ) : (
                secciones.map((s) => (
                  <option key={s.id_seccion} value={s.id_seccion}>
                    {s.nombre_grado} · Sección {s.letra} ({s.nombre_turno})
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label
              htmlFor="notas-lapso"
              className="mb-1.5 block text-xs font-bold tracking-wider text-slate-600 uppercase"
            >
              Lapso / Período
            </label>
            <select
              id="notas-lapso"
              value={lapso}
              onChange={(e) => setLapso(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-navy-900 focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20 focus:outline-none"
            >
              {LAPSOS.map((l) => (
                <option key={l.value} value={l.value}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="notas-nueva-area"
              className="mb-1.5 block text-xs font-bold tracking-wider text-slate-600 uppercase"
            >
              Agregar Área (opcional)
            </label>
            <div className="flex gap-1.5">
              <input
                id="notas-nueva-area"
                type="text"
                placeholder="Ej. deporte, arte"
                value={nuevaArea}
                onChange={(e) => setNuevaArea(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    agregarAreaPersonalizada();
                  }
                }}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20 focus:outline-none"
              />
              <button
                type="button"
                onClick={agregarAreaPersonalizada}
                className="inline-flex cursor-pointer items-center justify-center rounded-xl border border-slate-300 bg-slate-50 px-3 text-navy-900 transition hover:border-navy-900 hover:bg-navy-900 hover:text-white"
                title="Agregar columna de evaluación"
                aria-label="Agregar columna de evaluación"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex items-end">
            <button
              type="button"
              disabled={guardandoTodos || filasSucias.size === 0}
              onClick={guardarTodasModificadas}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-navy-900 px-4 py-2.5 text-sm font-bold text-white shadow-2xs transition hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Save className="h-4 w-4 text-blue-200" />
              {guardandoTodos
                ? 'Guardando lote...'
                : `Guardar Cambios (${filasSucias.size})`}
            </button>
          </div>
        </div>
      </section>

      {/* Tabla editable de calificaciones */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-200 px-6 py-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
              <FileSpreadsheet className="h-4 w-4" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-bold text-navy-950">
                  Planilla de Evaluación —{' '}
                  {seccionActual ? seccionActual.nombre_grado : 'Sin sección'}
                </h3>
                {seccionActual && (
                  <span className="rounded-lg border border-blue-200 bg-blue-50 px-2 py-0.5 text-xs font-bold text-navy-900">
                    Sección {seccionActual.letra}
                  </span>
                )}
                <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                  {obtenerLabelLapso(lapso)}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                {filasSucias.size > 0
                  ? `${filasSucias.size} estudiante(s) con cambios pendientes por guardar.`
                  : 'Puedes ingresar calificaciones numéricas (0–20) o literales (A–E).'}
              </p>
            </div>
          </div>

          {(seccionActual?.estudiantes || []).length > 0 && (
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                aria-label="Filtrar estudiante en la planilla"
                placeholder="Buscar alumno o cédula..."
                value={filtroEstudiante}
                onChange={(e) => setFiltroEstudiante(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-slate-50 py-1.5 pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:bg-white focus:ring-2 focus:ring-blue-700/20 focus:outline-none"
              />
            </div>
          )}
        </div>

        {cargandoSecciones || cargandoNotas ? (
          <div className="p-6">
            <div className="h-44 animate-pulse rounded-xl bg-slate-100" />
          </div>
        ) : !seccionActual || (seccionActual.estudiantes || []).length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-semibold text-navy-950">
              No hay estudiantes inscritos en esta sección para calificar
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Verifica la sección seleccionada o espera a que Secretaría registre matrícula.
            </p>
          </div>
        ) : estudiantesFiltrados.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-semibold text-navy-950">Sin coincidencias en la búsqueda</p>
            <p className="mt-1 text-xs text-slate-500">
              No se encontraron alumnos con el filtro &quot;{filtroEstudiante}&quot;.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold tracking-wider text-slate-500 uppercase">
                  <th className="px-6 py-3.5">Estudiante</th>
                  {areas.map((area) => (
                    <th key={area} className="px-3 py-3.5 text-center">
                      {formatearArea(area)}
                    </th>
                  ))}
                  <th className="px-4 py-3.5">Literal / Observación</th>
                  <th className="px-6 py-3.5 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {estudiantesFiltrados.map((est) => {
                  const fila = borradores[est.id_inscripcion] || {};
                  const modificada = filasSucias.has(est.id_inscripcion);

                  return (
                    <tr
                      key={est.id_inscripcion}
                      className={`transition ${modificada ? 'bg-blue-50/60' : 'hover:bg-slate-50/80'
                        }`}
                    >
                      <td className="px-6 py-3.5">
                        <div className="flex items-center gap-2">
                          <p className="font-semibold text-navy-950">
                            {est.apellidos}, {est.nombres}
                          </p>
                          {modificada && (
                            <span className="rounded-full border border-blue-200 bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-blue-800">
                              Editado
                            </span>
                          )}
                        </div>
                        <p className="font-mono text-[11px] text-slate-500">
                          {est.cedula_escolar || '—'}
                        </p>
                      </td>

                      {areas.map((area) => (
                        <td key={area} className="px-3 py-3.5 text-center">
                          <input
                            type="text"
                            aria-label={`${formatearArea(area)} de ${est.nombres} ${est.apellidos}`}
                            placeholder="0-20 / A"
                            value={fila[area] ?? ''}
                            onChange={(e) =>
                              handleCampoChange(est.id_inscripcion, area, e.target.value)
                            }
                            className="w-20 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-center text-sm font-semibold text-navy-950 placeholder:text-slate-400 focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20 focus:outline-none"
                          />
                        </td>
                      ))}

                      <td className="px-4 py-3.5">
                        <input
                          type="text"
                          aria-label={`Observación de ${est.nombres} ${est.apellidos}`}
                          placeholder="Ej. Excelente desempeño"
                          value={fila.observacion ?? ''}
                          onChange={(e) =>
                            handleCampoChange(est.id_inscripcion, 'observacion', e.target.value)
                          }
                          className="w-52 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20 focus:outline-none"
                        />
                      </td>

                      <td className="px-6 py-3.5 text-right">
                        <button
                          type="button"
                          disabled={guardandoId === est.id_inscripcion || guardandoTodos}
                          onClick={() => guardarFila(est)}
                          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${modificada
                              ? 'bg-navy-900 text-white shadow-2xs hover:bg-navy-800'
                              : 'border border-slate-200 bg-white text-navy-900 hover:border-navy-900 hover:bg-slate-50'
                            } disabled:cursor-not-allowed disabled:opacity-50`}
                        >
                          <Save className={`h-3.5 w-3.5 ${modificada ? 'text-blue-200' : ''}`} />
                          {guardandoId === est.id_inscripcion ? 'Guardando...' : 'Guardar'}
                        </button>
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