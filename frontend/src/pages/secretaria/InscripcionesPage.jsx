// src/pages/secretaria/InscripcionesPage.jsx
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  Filter,
  RefreshCw,
  Search,
  Users,
} from 'lucide-react';
import api from '../../services/api';
import { FeedbackBanner } from '../../components/FeedbackToast';

const DOCUMENTOS_CHECKLIST = [
  { key: 'partida_nacimiento', label: 'Partida de nacimiento', obligatorio: true },
  { key: 'cedula_representante', label: 'Cédula del representante', obligatorio: true },
  { key: 'boleta_anterior', label: 'Boletín o boleta escolar anterior', obligatorio: true },
  { key: 'vacunas', label: 'Tarjeta / certificado de vacunas', obligatorio: false },
  { key: 'fotos', label: 'Fotos tipo carnet', obligatorio: true },
];

const CHECKLIST_INICIAL = {
  partida_nacimiento: true,
  cedula_representante: true,
  boleta_anterior: true,
  vacunas: true,
  fotos: true,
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

const DEMO_GRADOS = [
  { id_grado: 1, nombre: '1er Grado', orden: 1 },
  { id_grado: 2, nombre: '2do Grado', orden: 2 },
  { id_grado: 3, nombre: '3er Grado', orden: 3 },
];

const DEMO_SECCIONES_INICIALES = [
  {
    id_seccion: 1,
    id_grado: 1,
    nombre_grado: '1er Grado',
    letra: 'A',
    nombre_turno: 'MAÑANA',
    nombre_docente: 'María González',
    inscritos_actual: 30,
    cupo_maximo: 30,
  },
  {
    id_seccion: 2,
    id_grado: 1,
    nombre_grado: '1er Grado',
    letra: 'B',
    nombre_turno: 'TARDE',
    nombre_docente: 'José Ramírez',
    inscritos_actual: 22,
    cupo_maximo: 30,
  },
  {
    id_seccion: 3,
    id_grado: 2,
    nombre_grado: '2do Grado',
    letra: 'A',
    nombre_turno: 'MAÑANA',
    nombre_docente: 'Carmen Pérez',
    inscritos_actual: 24,
    cupo_maximo: 30,
  },
  {
    id_seccion: 4,
    id_grado: 3,
    nombre_grado: '3er Grado',
    letra: 'A',
    nombre_turno: 'TARDE',
    nombre_docente: 'Luis Torrealba',
    inscritos_actual: 19,
    cupo_maximo: 30,
  },
];

const DEMO_ESTUDIANTES = [
  {
    id_estudiante: 101,
    cedula_escolar: '11912345678',
    nombres: 'Mateo Alejandro',
    apellidos: 'Rojas Silva',
    sexo: 'M',
  },
  {
    id_estudiante: 102,
    cedula_escolar: '11823456789',
    nombres: 'Sofía Valentina',
    apellidos: 'Pérez Mendoza',
    sexo: 'F',
  },
  {
    id_estudiante: 103,
    cedula_escolar: '12034567890',
    nombres: 'Diego Andrés',
    apellidos: 'Giménez Escalona',
    sexo: 'M',
  },
  {
    id_estudiante: 104,
    cedula_escolar: '12145678901',
    nombres: 'Camila Victoria',
    apellidos: 'Alvarado Torres',
    sexo: 'F',
  },
];

const DEMO_INSCRIPCIONES_INICIALES = [
  {
    id_inscripcion: 1,
    id_estudiante: 101,
    id_seccion: 3,
    id_grado: 2,
    cedula_escolar: '11912345678',
    nombres_estudiante: 'Mateo Alejandro',
    apellidos_estudiante: 'Rojas Silva',
    nombre_grado: '2do Grado',
    letra: 'A',
    nombre_turno: 'MAÑANA',
    estatus: 'INSCRITO',
    documentos_completos: 0,
    fecha_inscripcion: new Date(Date.now() - 1000 * 60 * 60 * 48).toISOString(),
  },
  {
    id_inscripcion: 2,
    id_estudiante: 102,
    id_seccion: 2,
    id_grado: 1,
    cedula_escolar: '11823456789',
    nombres_estudiante: 'Sofía Valentina',
    apellidos_estudiante: 'Pérez Mendoza',
    nombre_grado: '1er Grado',
    letra: 'B',
    nombre_turno: 'TARDE',
    estatus: 'POR_CONFIRMAR',
    documentos_completos: 1,
    fecha_inscripcion: new Date(Date.now() - 1000 * 60 * 60 * 12).toISOString(),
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

export default function InscripcionesPage() {
  const demoSeccionesRef = useRef(DEMO_SECCIONES_INICIALES);
  const demoInscripcionesRef = useRef(DEMO_INSCRIPCIONES_INICIALES);

  const [estudiantes, setEstudiantes] = useState([]);
  const [grados, setGrados] = useState([]);
  const [secciones, setSecciones] = useState([]);
  const [inscripciones, setInscripciones] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [feedback, setFeedback] = useState(null);

  // Wizard paso a paso
  const [paso, setPaso] = useState(1);
  const [busqEst, setBusqEst] = useState('');
  const [filtroGradoWizard, setFiltroGradoWizard] = useState('');
  const [idEstudiante, setIdEstudiante] = useState('');
  const [idSeccion, setIdSeccion] = useState('');
  const [checklist, setChecklist] = useState(CHECKLIST_INICIAL);
  const [enviando, setEnviando] = useState(false);

  // Filtros tabla inscritos
  const [filtroGrado, setFiltroGrado] = useState('');
  const [filtroSeccion, setFiltroSeccion] = useState('');
  const [filtroTexto, setFiltroTexto] = useState('');

  const cargarTodo = useCallback(async (limpiarFeedback = false) => {
    if (limpiarFeedback) setFeedback(null);

    if (esModoDemo()) {
      setEstudiantes(DEMO_ESTUDIANTES);
      setGrados(DEMO_GRADOS);
      setSecciones([...demoSeccionesRef.current]);
      setInscripciones([...demoInscripcionesRef.current]);
      setCargando(false);
      return;
    }

    setCargando(true);
    try {
      const [estRes, gradosRes, secRes, inscRes] = await Promise.all([
        api.get('/estudiantes'),
        api.get('/grados'),
        api.get('/secciones'),
        api.get('/inscripciones'),
      ]);
      setEstudiantes(extraerLista(estRes.data, 'estudiantes'));
      setGrados(extraerLista(gradosRes.data, 'grados'));
      setSecciones(extraerLista(secRes.data, 'secciones'));
      setInscripciones(extraerLista(inscRes.data, 'inscripciones'));
    } catch (err) {
      setFeedback({
        tipo: 'error',
        mensaje: err.response?.data?.mensaje || 'No se pudieron cargar los datos de matrícula.',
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

  const estudiantesInscritosSet = useMemo(
    () => new Set(inscripciones.map((i) => i.id_estudiante)),
    [inscripciones]
  );

  const estudiantesFiltradosWizard = useMemo(() => {
    const q = busqEst.trim().toLowerCase();
    if (!q) return estudiantes;
    return estudiantes.filter((e) => {
      const cedula = String(e.cedula_escolar || '').toLowerCase();
      const nombreCompleto = `${e.nombres || ''} ${e.apellidos || ''}`.toLowerCase();
      return cedula.includes(q) || nombreCompleto.includes(q);
    });
  }, [estudiantes, busqEst]);

  const seccionesFiltradasWizard = useMemo(() => {
    if (!filtroGradoWizard) return secciones;
    return secciones.filter((s) => String(s.id_grado) === String(filtroGradoWizard));
  }, [secciones, filtroGradoWizard]);

  const seccionesParaFiltroTabla = useMemo(() => {
    if (!filtroGrado) return secciones;
    return secciones.filter((s) => String(s.id_grado) === String(filtroGrado));
  }, [secciones, filtroGrado]);

  const estudianteSeleccionado = estudiantes.find(
    (e) => String(e.id_estudiante) === String(idEstudiante)
  );
  const seccionSeleccionada = secciones.find(
    (s) => String(s.id_seccion) === String(idSeccion)
  );

  const documentosFaltantesObligatorios = useMemo(
    () => DOCUMENTOS_CHECKLIST.filter((d) => d.obligatorio && !checklist[d.key]),
    [checklist]
  );
  const faltanObligatorios = documentosFaltantesObligatorios.length > 0;

  const inscripcionesFiltradas = useMemo(() => {
    return inscripciones.filter((i) => {
      if (filtroGrado) {
        const sec = secciones.find((s) => s.id_seccion === i.id_seccion);
        const gradoInscripcion = i.id_grado ?? sec?.id_grado;
        if (!gradoInscripcion || String(gradoInscripcion) !== String(filtroGrado)) return false;
      }
      if (filtroSeccion && String(i.id_seccion) !== String(filtroSeccion)) {
        return false;
      }
      if (filtroTexto.trim()) {
        const q = filtroTexto.trim().toLowerCase();
        const matchNombre = `${i.nombres_estudiante || ''} ${i.apellidos_estudiante || ''}`
          .toLowerCase()
          .includes(q);
        const matchCedula = String(i.cedula_escolar || '').toLowerCase().includes(q);
        if (!matchNombre && !matchCedula) return false;
      }
      return true;
    });
  }, [inscripciones, secciones, filtroGrado, filtroSeccion, filtroTexto]);

  function handleCambioFiltroGrado(nuevoGrado) {
    setFiltroGrado(nuevoGrado);
    setFiltroSeccion('');
  }

  function puedeIrAlPaso(numeroPaso) {
    if (numeroPaso === 1) return true;
    if (numeroPaso === 2) return Boolean(idEstudiante);
    if (numeroPaso === 3) return Boolean(idEstudiante && idSeccion);
    return false;
  }

  async function handleConfirmarInscripcion(e) {
    e.preventDefault();
    if (!idEstudiante || !idSeccion) {
      setFeedback({
        tipo: 'error',
        mensaje: 'Debes seleccionar un estudiante y una sección con cupo disponible.',
      });
      return;
    }

    setEnviando(true);
    setFeedback(null);

    if (esModoDemo()) {
      const est = DEMO_ESTUDIANTES.find((item) => String(item.id_estudiante) === String(idEstudiante));
      const sec = demoSeccionesRef.current.find(
        (item) => String(item.id_seccion) === String(idSeccion)
      );
      const nuevoId =
        demoInscripcionesRef.current.reduce((max, item) => Math.max(max, item.id_inscripcion), 0) +
        1;

      demoSeccionesRef.current = demoSeccionesRef.current.map((item) =>
        String(item.id_seccion) === String(idSeccion)
          ? { ...item, inscritos_actual: item.inscritos_actual + 1 }
          : item
      );

      demoInscripcionesRef.current = [
        {
          id_inscripcion: nuevoId,
          id_estudiante: Number(idEstudiante),
          id_seccion: Number(idSeccion),
          id_grado: sec?.id_grado,
          cedula_escolar: est?.cedula_escolar || '',
          nombres_estudiante: est?.nombres || '',
          apellidos_estudiante: est?.apellidos || '',
          nombre_grado: sec?.nombre_grado || '',
          letra: sec?.letra || '',
          nombre_turno: sec?.nombre_turno || '',
          estatus: 'INSCRITO',
          documentos_completos: faltanObligatorios ? 0 : 1,
          fecha_inscripcion: new Date().toISOString(),
        },
        ...demoInscripcionesRef.current,
      ];

      setFeedback({
        tipo: faltanObligatorios ? 'info' : 'exito',
        titulo: 'Inscripción registrada exitosamente (modo demostración)',
        mensaje: faltanObligatorios
          ? `Inscripción #${nuevoId} guardada con documentos pendientes. Se generó alerta automática en alertas_sistema.`
          : `Inscripción #${nuevoId} guardada con expediente completo.`,
        persistente: true,
      });

      setIdEstudiante('');
      setIdSeccion('');
      setBusqEst('');
      setFiltroGradoWizard('');
      setChecklist(CHECKLIST_INICIAL);
      setPaso(1);
      await cargarTodo(false);
      setEnviando(false);
      return;
    }

    try {
      const { data } = await api.post('/inscripciones', {
        id_estudiante: Number(idEstudiante),
        id_seccion: Number(idSeccion),
        checklist_documentos: checklist,
      });

      setFeedback({
        tipo: data.alerta_documentos ? 'info' : 'exito',
        titulo: 'Inscripción registrada exitosamente',
        mensaje: data.alerta_documentos
          ? `Inscripción #${data.id_inscripcion} guardada con documentos pendientes. Se generó alerta automática en alertas_sistema.`
          : `Inscripción #${data.id_inscripcion} guardada con expediente completo.`,
        persistente: true,
      });

      setIdEstudiante('');
      setIdSeccion('');
      setBusqEst('');
      setFiltroGradoWizard('');
      setChecklist(CHECKLIST_INICIAL);
      setPaso(1);
      await cargarTodo(false);
    } catch (err) {
      setFeedback({
        tipo: 'error',
        mensaje: err.response?.data?.mensaje || 'No se pudo completar la inscripción.',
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
            Inscripciones y Control de Cupos
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Matrícula paso a paso con verificación de cupos en vivo y checklist de recaudos físicos.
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

      {/* Wizard Paso a Paso */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="mb-6 flex flex-col justify-between gap-4 border-b border-slate-100 pb-4 md:flex-row md:items-center">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy-900/10 text-navy-900">
              <ClipboardCheck className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-navy-950">Nueva Inscripción</h3>
              <p className="text-xs text-slate-500">
                Completa los tres pasos para formalizar la matrícula en el ciclo activo.
              </p>
            </div>
          </div>

          <nav aria-label="Pasos de inscripción" className="flex flex-wrap items-center gap-2">
            {[
              { n: 1, label: 'Estudiante', completado: Boolean(idEstudiante) && paso > 1 },
              { n: 2, label: 'Sección y Cupo', completado: Boolean(idSeccion) && paso > 2 },
              { n: 3, label: 'Documentos', completado: false },
            ].map((s) => {
              const activo = paso === s.n;
              const habilitado = puedeIrAlPaso(s.n);

              return (
                <button
                  key={s.n}
                  type="button"
                  disabled={!habilitado}
                  onClick={() => setPaso(s.n)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${activo
                      ? 'cursor-pointer border-navy-900 bg-navy-900 text-white shadow-2xs'
                      : s.completado
                        ? 'cursor-pointer border-blue-200 bg-blue-50 text-navy-900 hover:bg-blue-100'
                        : habilitado
                          ? 'cursor-pointer border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                          : 'cursor-not-allowed border-slate-200 bg-slate-50 text-slate-400 opacity-70'
                    }`}
                >
                  <span
                    className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] ${activo
                        ? 'bg-white/20 text-white'
                        : s.completado
                          ? 'bg-blue-700 text-white'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                  >
                    {s.completado ? <Check className="h-2.5 w-2.5" /> : s.n}
                  </span>
                  {s.label}
                </button>
              );
            })}
          </nav>
        </div>

        <form onSubmit={handleConfirmarInscripcion}>
          {/* PASO 1: ESTUDIANTE */}
          {paso === 1 && (
            <div className="space-y-4">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div className="relative w-full max-w-md">
                  <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    aria-label="Filtrar estudiante por cédula escolar o nombre"
                    placeholder="Filtrar estudiante por cédula escolar o nombre..."
                    value={busqEst}
                    onChange={(e) => setBusqEst(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white py-2 pr-3.5 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20 focus:outline-none"
                  />
                </div>
                <p className="text-xs font-medium text-slate-500">
                  Mostrando {estudiantesFiltradosWizard.length} de {estudiantes.length} estudiantes
                </p>
              </div>

              {cargando ? (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {[0, 1, 2].map((i) => (
                    <div
                      key={i}
                      className="h-20 animate-pulse rounded-xl border border-slate-200 bg-slate-50"
                    />
                  ))}
                </div>
              ) : estudiantesFiltradosWizard.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center">
                  <p className="text-sm font-semibold text-navy-950">
                    No se encontraron estudiantes
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Verifica el término de búsqueda o registra al estudiante primero en el módulo de
                    Representantes y Estudiantes.
                  </p>
                </div>
              ) : (
                <div className="grid max-h-68 gap-3 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
                  {estudiantesFiltradosWizard.map((est) => {
                    const yaInscrito = estudiantesInscritosSet.has(est.id_estudiante);
                    const seleccionado = String(idEstudiante) === String(est.id_estudiante);

                    return (
                      <button
                        key={est.id_estudiante}
                        type="button"
                        disabled={yaInscrito}
                        onClick={() => setIdEstudiante(String(est.id_estudiante))}
                        className={`flex items-start justify-between gap-2 rounded-xl border p-3.5 text-left transition ${yaInscrito
                            ? 'cursor-not-allowed border-slate-200 bg-slate-50 opacity-60'
                            : seleccionado
                              ? 'cursor-pointer border-blue-700 bg-blue-50/70 ring-2 ring-blue-700/20'
                              : 'cursor-pointer border-slate-200 bg-white hover:border-blue-300 hover:bg-slate-50/60'
                          }`}
                      >
                        <div className="min-w-0">
                          <p className="truncate font-bold text-navy-950">
                            {est.nombres} {est.apellidos}
                          </p>
                          <p className="mt-0.5 font-mono text-xs text-slate-500">
                            {est.cedula_escolar || 'Sin cédula'} · Sexo: {est.sexo || '-'}
                          </p>
                          {yaInscrito && (
                            <span className="mt-1.5 inline-block rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                              Ya inscrito en este ciclo
                            </span>
                          )}
                        </div>

                        {!yaInscrito && (
                          <span
                            className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition ${seleccionado
                                ? 'border-blue-700 bg-blue-700 text-white'
                                : 'border-slate-300 bg-white text-transparent'
                              }`}
                            aria-hidden="true"
                          >
                            <Check className="h-3 w-3" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="flex justify-end border-t border-slate-100 pt-4">
                <button
                  type="button"
                  disabled={!idEstudiante}
                  onClick={() => setPaso(2)}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-navy-900 px-5 py-2.5 text-sm font-semibold text-white shadow-2xs transition hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Continuar a Sección
                  <ArrowRight className="h-4 w-4 text-blue-200" />
                </button>
              </div>
            </div>
          )}

          {/* PASO 2: SECCIÓN Y CONTROL DE CUPOS */}
          {paso === 2 && (
            <div className="space-y-4">
              <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 sm:flex-row sm:items-center">
                {estudianteSeleccionado && (
                  <p className="text-sm text-slate-600">
                    Estudiante:{' '}
                    <strong className="text-navy-950">
                      {estudianteSeleccionado.nombres} {estudianteSeleccionado.apellidos}
                    </strong>{' '}
                    <span className="font-mono text-xs text-slate-500">
                      ({estudianteSeleccionado.cedula_escolar})
                    </span>
                  </p>
                )}

                {grados.length > 0 && (
                  <div className="relative flex items-center">
                    <Filter className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-slate-400" />
                    <select
                      aria-label="Filtrar secciones por grado"
                      value={filtroGradoWizard}
                      onChange={(e) => setFiltroGradoWizard(e.target.value)}
                      className="rounded-lg border border-slate-300 bg-white py-1.5 pr-7 pl-8 text-xs font-semibold text-navy-900 focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20 focus:outline-none"
                    >
                      <option value="">Todos los grados</option>
                      {grados.map((g) => (
                        <option key={g.id_grado} value={g.id_grado}>
                          {g.nombre}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {seccionesFiltradasWizard.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center">
                  <p className="text-sm font-semibold text-navy-950">
                    No hay secciones disponibles para el filtro seleccionado
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Cambia el grado o habilita una sección de emergencia si todos los cupos están
                    llenos.
                  </p>
                </div>
              ) : (
                <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                  {seccionesFiltradasWizard.map((sec) => {
                    const cupoMax = Number(sec.cupo_maximo) || 0;
                    const ocupados = Number(sec.inscritos_actual) || 0;
                    const disponibles = Math.max(0, cupoMax - ocupados);
                    const pct = cupoMax > 0 ? Math.min(100, Math.round((ocupados / cupoMax) * 100)) : 0;
                    const llena = disponibles === 0;
                    const seleccionada = String(idSeccion) === String(sec.id_seccion);

                    return (
                      <button
                        key={sec.id_seccion}
                        type="button"
                        disabled={llena}
                        onClick={() => setIdSeccion(String(sec.id_seccion))}
                        className={`rounded-xl border p-4 text-left transition ${llena
                            ? 'cursor-not-allowed border-red-200 bg-red-50/50 opacity-70'
                            : seleccionada
                              ? 'cursor-pointer border-blue-700 bg-blue-50/70 ring-2 ring-blue-700/20'
                              : 'cursor-pointer border-slate-200 bg-white hover:border-blue-300 hover:bg-slate-50/60'
                          }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-bold text-navy-950">
                            {sec.nombre_grado} · Sección {sec.letra}
                          </p>
                          <span className="rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                            {sec.nombre_turno}
                          </span>
                        </div>

                        <p className="mt-1 text-xs text-slate-500">
                          Docente: {sec.nombre_docente || 'Sin asignar'}
                        </p>

                        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                          <div
                            className={`h-full rounded-full ${llena ? 'bg-red-600' : 'bg-blue-700'}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>

                        <div className="mt-2.5 flex items-center justify-between text-xs font-bold">
                          <span className="text-slate-700">
                            Ocupados: {ocupados} / {cupoMax}
                          </span>
                          <span className={llena ? 'text-red-700' : 'text-emerald-700'}>
                            {llena ? 'Cupo agotado' : `${disponibles} disponibles`}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="flex justify-between border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setPaso(1)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Atrás
                </button>
                <button
                  type="button"
                  disabled={!idSeccion}
                  onClick={() => setPaso(3)}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-navy-900 px-5 py-2.5 text-sm font-semibold text-white shadow-2xs transition hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Continuar a Documentos
                  <ArrowRight className="h-4 w-4 text-blue-200" />
                </button>
              </div>
            </div>
          )}

          {/* PASO 3: CHECKLIST DE DOCUMENTOS */}
          {paso === 3 && (
            <div className="space-y-5">
              <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700 sm:grid-cols-2">
                <div>
                  <p className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                    Estudiante seleccionado
                  </p>
                  <p className="mt-1 font-bold text-navy-950">
                    {estudianteSeleccionado?.nombres} {estudianteSeleccionado?.apellidos}
                  </p>
                  <p className="font-mono text-xs text-slate-500">
                    {estudianteSeleccionado?.cedula_escolar}
                  </p>
                </div>

                <div>
                  <p className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                    Sección destino
                  </p>
                  <p className="mt-1 font-bold text-navy-950">
                    {seccionSeleccionada?.nombre_grado} · Sección {seccionSeleccionada?.letra}
                  </p>
                  <p className="text-xs text-slate-500">
                    Turno {seccionSeleccionada?.nombre_turno} · Docente:{' '}
                    {seccionSeleccionada?.nombre_docente || 'Sin asignar'}
                  </p>
                </div>
              </div>

              <div>
                <p className="mb-3 flex items-center gap-2 text-xs font-bold tracking-wider text-navy-900 uppercase">
                  <FileCheck2 className="h-4 w-4 text-blue-700" />
                  Checklist de Documentos Físicos Entregados
                </p>

                <div className="grid gap-2.5 sm:grid-cols-2">
                  {DOCUMENTOS_CHECKLIST.map((doc) => {
                    const marcado = Boolean(checklist[doc.key]);
                    return (
                      <label
                        key={doc.key}
                        className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm transition ${marcado
                            ? 'border-blue-200 bg-blue-50/40'
                            : doc.obligatorio
                              ? 'border-red-200 bg-red-50/40'
                              : 'border-slate-200 bg-white hover:border-slate-300'
                          }`}
                      >
                        <span className="flex items-center gap-2.5 font-medium text-slate-800">
                          <input
                            type="checkbox"
                            checked={marcado}
                            onChange={(e) =>
                              setChecklist((prev) => ({ ...prev, [doc.key]: e.target.checked }))
                            }
                            className="h-4 w-4 rounded accent-navy-900"
                          />
                          {doc.label}
                        </span>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${doc.obligatorio
                              ? 'bg-navy-900/10 text-navy-900'
                              : 'bg-slate-100 text-slate-500'
                            }`}
                        >
                          {doc.obligatorio ? 'Obligatorio' : 'Opcional'}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {faltanObligatorios ? (
                <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-900">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                  <div>
                    <p className="font-bold">
                      Expediente incompleto: se generará una alerta automática de documentos
                      pendientes
                    </p>
                    <p className="mt-1 text-red-800">
                      Faltan:{' '}
                      {documentosFaltantesObligatorios.map((d) => d.label).join(', ')}. El
                      estudiante quedará inscrito y se notificará a Secretaría y al Representante.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-semibold text-emerald-900">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  Expediente obligatorio completo. Listo para confirmar la matrícula.
                </div>
              )}

              <div className="flex justify-between border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setPaso(2)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Atrás
                </button>
                <button
                  type="submit"
                  disabled={enviando}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-navy-900 px-6 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <ClipboardCheck className="h-4 w-4 text-blue-200" />
                  {enviando ? 'Registrando matrícula...' : 'Confirmar Inscripción'}
                </button>
              </div>
            </div>
          )}
        </form>
      </section>

      {/* Tabla filtrable de inscritos */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-200 px-6 py-4 lg:flex-row lg:items-center">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
              <Users className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-navy-950">
                Estudiantes Inscritos ({inscripcionesFiltradas.length})
              </h3>
              <p className="text-xs text-slate-500">
                Consulta rápida por cédula escolar, nombre, grado o sección.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                aria-label="Buscar alumno o cédula escolar"
                placeholder="Buscar alumno o cédula..."
                value={filtroTexto}
                onChange={(e) => setFiltroTexto(e.target.value)}
                className="rounded-xl border border-slate-300 bg-slate-50 py-1.5 pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:bg-white focus:ring-2 focus:ring-blue-700/20 focus:outline-none"
              />
            </div>

            <select
              aria-label="Filtrar inscritos por grado"
              value={filtroGrado}
              onChange={(e) => handleCambioFiltroGrado(e.target.value)}
              className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-navy-900 focus:border-blue-700 focus:bg-white focus:ring-2 focus:ring-blue-700/20 focus:outline-none"
            >
              <option value="">Todos los grados</option>
              {grados.map((g) => (
                <option key={g.id_grado} value={g.id_grado}>
                  {g.nombre}
                </option>
              ))}
            </select>

            <select
              aria-label="Filtrar inscritos por sección"
              value={filtroSeccion}
              onChange={(e) => setFiltroSeccion(e.target.value)}
              className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-navy-900 focus:border-blue-700 focus:bg-white focus:ring-2 focus:ring-blue-700/20 focus:outline-none"
            >
              <option value="">Todas las secciones</option>
              {seccionesParaFiltroTabla.map((s) => (
                <option key={s.id_seccion} value={s.id_seccion}>
                  {s.nombre_grado} · Sección {s.letra} ({s.nombre_turno})
                </option>
              ))}
            </select>
          </div>
        </div>

        {cargando ? (
          <div className="p-6">
            <div className="h-36 animate-pulse rounded-xl bg-slate-100" />
          </div>
        ) : inscripcionesFiltradas.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-semibold text-navy-950">
              No hay inscripciones que coincidan con el filtro
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Ajusta los filtros superiores o registra una nueva inscripción desde el asistente.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold tracking-wider text-slate-500 uppercase">
                  <th className="px-6 py-3.5">Cédula Escolar</th>
                  <th className="px-4 py-3.5">Estudiante</th>
                  <th className="px-4 py-3.5">Grado / Sección</th>
                  <th className="px-4 py-3.5">Estatus</th>
                  <th className="px-4 py-3.5">Documentos</th>
                  <th className="px-6 py-3.5">Fecha</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {inscripcionesFiltradas.map((i) => {
                  const estatusInfo = ESTATUS_CONFIG[i.estatus] || {
                    label: i.estatus || 'Sin estatus',
                    badgeClass: 'border-slate-200 bg-slate-100 text-slate-700',
                  };

                  return (
                    <tr key={i.id_inscripcion} className="transition hover:bg-slate-50/80">
                      <td className="px-6 py-3.5 font-mono text-xs font-semibold text-navy-900">
                        {i.cedula_escolar || 'Sin cédula'}
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-navy-950">
                        {i.nombres_estudiante} {i.apellidos_estudiante}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                          {i.nombre_grado}
                          <span className="rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-navy-900">
                            Sección {i.letra}
                          </span>
                          <span className="text-slate-400">({i.nombre_turno})</span>
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${estatusInfo.badgeClass}`}
                        >
                          {estatusInfo.label}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        {i.documentos_completos ? (
                          <span className="inline-flex rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                            Completos
                          </span>
                        ) : (
                          <span className="inline-flex rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-[11px] font-bold text-red-700">
                            Pendientes
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-3.5 text-xs text-slate-500">
                        {formatearFecha(i.fecha_inscripcion)}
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