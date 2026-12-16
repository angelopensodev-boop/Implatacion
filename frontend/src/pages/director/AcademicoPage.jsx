// src/pages/director/AcademicoPage.jsx
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Filter,
  Layers,
  Plus,
  RefreshCw,
  UserCheck,
} from 'lucide-react';
import api from '../../services/api';
import { FeedbackBanner } from '../../components/FeedbackToast';

const DEMO_GRADOS_INICIALES = [
  { id_grado: 1, nombre: '1er Grado', orden: 1 },
  { id_grado: 2, nombre: '2do Grado', orden: 2 },
  { id_grado: 3, nombre: '3er Grado', orden: 3 },
];

const DEMO_DOCENTES_INICIALES = [
  {
    id_usuario: 10,
    nombres: 'María',
    apellidos: 'González',
    tipo_personal: 'DOCENTE',
    cargo: 'Docente de Aula',
  },
  {
    id_usuario: 11,
    nombres: 'José',
    apellidos: 'Ramírez',
    tipo_personal: 'DOCENTE',
    cargo: 'Docente de Aula',
  },
];

const DEMO_SECCIONES_INICIALES = [
  {
    id_seccion: 1,
    id_grado: 1,
    nombre_grado: '1er Grado',
    letra: 'A',
    id_turno: 1,
    nombre_turno: 'MAÑANA',
    nombre_docente: 'María González',
    inscritos_actual: 30,
    cupo_maximo: 30,
    creada_por_secretaria: 0,
  },
  {
    id_seccion: 2,
    id_grado: 1,
    nombre_grado: '1er Grado',
    letra: 'B',
    id_turno: 2,
    nombre_turno: 'TARDE',
    nombre_docente: 'José Ramírez',
    inscritos_actual: 22,
    cupo_maximo: 30,
    creada_por_secretaria: 1,
  },
  {
    id_seccion: 3,
    id_grado: 2,
    nombre_grado: '2do Grado',
    letra: 'A',
    id_turno: 1,
    nombre_turno: 'MAÑANA',
    nombre_docente: null,
    inscritos_actual: 18,
    cupo_maximo: 30,
    creada_por_secretaria: 0,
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

export default function AcademicoPage() {
  const demoGradosRef = useRef(DEMO_GRADOS_INICIALES);
  const demoSeccionesRef = useRef(DEMO_SECCIONES_INICIALES);

  const [grados, setGrados] = useState([]);
  const [secciones, setSecciones] = useState([]);
  const [docentes, setDocentes] = useState([]);
  const [filtroGrado, setFiltroGrado] = useState('TODOS');
  const [cargando, setCargando] = useState(true);
  const [feedback, setFeedback] = useState(null);

  // Form grado
  const [nombreGrado, setNombreGrado] = useState('');
  const [ordenGrado, setOrdenGrado] = useState('');
  const [creandoGrado, setCreandoGrado] = useState(false);

  // Form sección
  const [idGradoSec, setIdGradoSec] = useState('');
  const [idTurno, setIdTurno] = useState('1');
  const [letra, setLetra] = useState('A');
  const [cupoMaximo, setCupoMaximo] = useState('30');
  const [idDocente, setIdDocente] = useState('');
  const [creandoSeccion, setCreandoSeccion] = useState(false);

  const cargarTodo = useCallback(async (limpiarFeedback = false) => {
    if (limpiarFeedback) setFeedback(null);

    if (esModoDemo()) {
      const listaOrdenada = [...demoGradosRef.current].sort((a, b) => a.orden - b.orden);
      setGrados(listaOrdenada);
      setSecciones([...demoSeccionesRef.current]);
      setDocentes(DEMO_DOCENTES_INICIALES);
      if (listaOrdenada.length > 0) {
        setIdGradoSec((prev) => prev || String(listaOrdenada[0].id_grado));
      }
      setCargando(false);
      return;
    }

    setCargando(true);
    try {
      const [gradosRes, secRes, persRes] = await Promise.all([
        api.get('/grados'),
        api.get('/secciones'),
        api.get('/personal'),
      ]);

      const listaGrados = extraerLista(gradosRes.data, 'grados').sort(
        (a, b) => (a.orden ?? 0) - (b.orden ?? 0)
      );
      setGrados(listaGrados);
      setSecciones(extraerLista(secRes.data, 'secciones'));

      const personalConUsuario = extraerLista(persRes.data, 'personal').filter((p) => p.id_usuario);
      setDocentes(personalConUsuario);

      if (listaGrados.length > 0) {
        setIdGradoSec((prev) => prev || String(listaGrados[0].id_grado));
      }
    } catch (err) {
      setFeedback({
        tipo: 'error',
        mensaje: err.response?.data?.mensaje || 'No se pudo cargar la estructura académica.',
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

  const siguienteOrdenSugerido = useMemo(() => {
    if (grados.length === 0) return 1;
    const maxOrden = grados.reduce((max, g) => Math.max(max, Number(g.orden) || 0), 0);
    return maxOrden + 1;
  }, [grados]);

  const seccionesFiltradas = useMemo(() => {
    if (filtroGrado === 'TODOS') return secciones;
    return secciones.filter(
      (s) => String(s.id_grado ?? '') === filtroGrado || s.nombre_grado === filtroGrado
    );
  }, [secciones, filtroGrado]);

  async function handleCrearGrado(e) {
    e.preventDefault();
    const ordenNum = Number(ordenGrado);
    if (!nombreGrado.trim() || ordenGrado === '' || Number.isNaN(ordenNum) || ordenNum < 1) {
      setFeedback({
        tipo: 'error',
        mensaje: 'Indica el nombre del grado y un número de orden válido (mayor o igual a 1).',
      });
      return;
    }

    setCreandoGrado(true);
    setFeedback(null);

    if (esModoDemo()) {
      const nuevoId =
        demoGradosRef.current.reduce((max, g) => Math.max(max, g.id_grado), 0) + 1;
      demoGradosRef.current = [
        ...demoGradosRef.current,
        { id_grado: nuevoId, nombre: nombreGrado.trim(), orden: ordenNum },
      ];
      setFeedback({ tipo: 'exito', mensaje: 'Grado creado exitosamente (modo demostración).' });
      setNombreGrado('');
      setOrdenGrado('');
      await cargarTodo(false);
      setCreandoGrado(false);
      return;
    }

    try {
      const { data } = await api.post('/grados', {
        nombre: nombreGrado.trim(),
        orden: ordenNum,
      });
      setFeedback({ tipo: 'exito', mensaje: data.mensaje || 'Grado creado exitosamente.' });
      setNombreGrado('');
      setOrdenGrado('');
      await cargarTodo(false);
    } catch (err) {
      setFeedback({
        tipo: 'error',
        mensaje: err.response?.data?.mensaje || 'No se pudo crear el grado.',
      });
    } finally {
      setCreandoGrado(false);
    }
  }

  async function handleCrearSeccion(e) {
    e.preventDefault();
    const cupoNum = Number(cupoMaximo);
    if (!idGradoSec || !letra.trim()) {
      setFeedback({
        tipo: 'error',
        mensaje: 'Selecciona un grado e indica la letra de sección.',
      });
      return;
    }
    if (Number.isNaN(cupoNum) || cupoNum < 1) {
      setFeedback({
        tipo: 'error',
        mensaje: 'El cupo máximo debe ser un número mayor o igual a 1.',
      });
      return;
    }

    setCreandoSeccion(true);
    setFeedback(null);

    if (esModoDemo()) {
      const gradoEncontrado = demoGradosRef.current.find(
        (g) => String(g.id_grado) === String(idGradoSec)
      );
      const docenteEncontrado = DEMO_DOCENTES_INICIALES.find(
        (d) => String(d.id_usuario) === String(idDocente)
      );
      const nuevoId =
        demoSeccionesRef.current.reduce((max, s) => Math.max(max, s.id_seccion), 0) + 1;

      demoSeccionesRef.current = [
        ...demoSeccionesRef.current,
        {
          id_seccion: nuevoId,
          id_grado: Number(idGradoSec),
          nombre_grado: gradoEncontrado?.nombre || 'Grado',
          letra: letra.trim().toUpperCase(),
          id_turno: Number(idTurno),
          nombre_turno: idTurno === '1' ? 'MAÑANA' : 'TARDE',
          nombre_docente: docenteEncontrado
            ? `${docenteEncontrado.nombres} ${docenteEncontrado.apellidos}`
            : null,
          inscritos_actual: 0,
          cupo_maximo: cupoNum,
          creada_por_secretaria: 0,
        },
      ];
      setFeedback({ tipo: 'exito', mensaje: 'Sección creada exitosamente (modo demostración).' });
      setIdDocente('');
      await cargarTodo(false);
      setCreandoSeccion(false);
      return;
    }

    try {
      const { data } = await api.post('/secciones', {
        id_grado: Number(idGradoSec),
        id_turno: Number(idTurno),
        letra: letra.trim().toUpperCase(),
        cupo_maximo: cupoNum,
        id_usuario_docente: idDocente ? Number(idDocente) : null,
      });
      setFeedback({
        tipo: 'exito',
        mensaje: data.mensaje || 'Sección creada exitosamente.',
      });
      setIdDocente('');
      await cargarTodo(false);
    } catch (err) {
      setFeedback({
        tipo: 'error',
        mensaje: err.response?.data?.mensaje || 'No se pudo crear la sección.',
      });
    } finally {
      setCreandoSeccion(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Encabezado */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-navy-950 sm:text-2xl">
            Grados y Secciones
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Configura los grados del ciclo activo, abre secciones y asigna docentes responsables.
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

      {/* Formularios en dos columnas */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Crear Grado */}
        <section className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div>
            <div className="mb-5 flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy-900/10 text-navy-900">
                <Layers className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-base font-bold text-navy-950">Crear Grado (Ciclo Activo)</h3>
                <p className="text-xs text-slate-500">
                  El orden define la secuencia para la promoción anual.
                </p>
              </div>
            </div>

            <form onSubmit={handleCrearGrado} className="space-y-4">
              <div className="grid gap-3.5 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="grado-nombre"
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    Nombre del grado *
                  </label>
                  <input
                    id="grado-nombre"
                    type="text"
                    required
                    placeholder="Ej. Inicial, 1er Grado, 6to Grado"
                    value={nombreGrado}
                    onChange={(e) => setNombreGrado(e.target.value)}
                    disabled={creandoGrado}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20 focus:outline-none disabled:bg-slate-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="grado-orden"
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    Orden *
                  </label>
                  <input
                    id="grado-orden"
                    type="number"
                    min="1"
                    required
                    placeholder={`Ej. ${siguienteOrdenSugerido}`}
                    value={ordenGrado}
                    onChange={(e) => setOrdenGrado(e.target.value)}
                    disabled={creandoGrado}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20 focus:outline-none disabled:bg-slate-100"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={creandoGrado}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white shadow-2xs transition hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Plus className="h-4 w-4 text-blue-200" />
                {creandoGrado ? 'Guardando...' : 'Crear Grado'}
              </button>
            </form>
          </div>

          {/* Grados ya registrados en el ciclo */}
          <div className="mt-6 border-t border-slate-100 pt-4">
            <p className="mb-2.5 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
              Grados registrados ({grados.length})
            </p>
            {grados.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {grados.map((g) => (
                  <span
                    key={g.id_grado}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-navy-900"
                  >
                    <span className="flex h-4 w-4 items-center justify-center rounded-md bg-navy-900 text-[10px] font-bold text-white">
                      {g.orden}
                    </span>
                    {g.nombre}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400">
                Aún no hay grados configurados para el ciclo activo.
              </p>
            )}
          </div>
        </section>

        {/* Crear Sección */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="mb-5 flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
              <BookOpen className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-navy-950">Crear Sección y Asignar Docente</h3>
              <p className="text-xs text-slate-500">
                Define turno, letra, cupo máximo y docente titular de aula.
              </p>
            </div>
          </div>

          <form onSubmit={handleCrearSeccion} className="space-y-4">
            <div className="grid gap-3.5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="sec-grado"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Grado *
                </label>
                <select
                  id="sec-grado"
                  value={idGradoSec}
                  onChange={(e) => setIdGradoSec(e.target.value)}
                  disabled={creandoSeccion || grados.length === 0}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20 focus:outline-none disabled:bg-slate-100"
                >
                  {grados.length === 0 ? (
                    <option value="">Sin grados disponibles</option>
                  ) : (
                    grados.map((g) => (
                      <option key={g.id_grado} value={g.id_grado}>
                        {g.nombre} (Orden {g.orden})
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label
                  htmlFor="sec-turno"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Turno *
                </label>
                <select
                  id="sec-turno"
                  value={idTurno}
                  onChange={(e) => setIdTurno(e.target.value)}
                  disabled={creandoSeccion}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20 focus:outline-none disabled:bg-slate-100"
                >
                  <option value="1">MAÑANA</option>
                  <option value="2">TARDE</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="sec-letra"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Letra *
                </label>
                <input
                  id="sec-letra"
                  type="text"
                  maxLength={5}
                  required
                  placeholder="A, B, C..."
                  value={letra}
                  onChange={(e) => setLetra(e.target.value)}
                  disabled={creandoSeccion}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm uppercase text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20 focus:outline-none disabled:bg-slate-100"
                />
              </div>

              <div>
                <label
                  htmlFor="sec-cupo"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Cupo máximo
                </label>
                <input
                  id="sec-cupo"
                  type="number"
                  min="1"
                  value={cupoMaximo}
                  onChange={(e) => setCupoMaximo(e.target.value)}
                  disabled={creandoSeccion}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20 focus:outline-none disabled:bg-slate-100"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="sec-docente"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Docente asignado (opcional)
                </label>
                <select
                  id="sec-docente"
                  value={idDocente}
                  onChange={(e) => setIdDocente(e.target.value)}
                  disabled={creandoSeccion}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20 focus:outline-none disabled:bg-slate-100"
                >
                  <option value="">-- Sin docente asignado --</option>
                  {docentes.map((d) => (
                    <option key={d.id_usuario} value={d.id_usuario}>
                      {d.nombres} {d.apellidos} ({d.tipo_personal} · {d.cargo})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={creandoSeccion || grados.length === 0}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white shadow-2xs transition hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Plus className="h-4 w-4 text-blue-200" />
              {creandoSeccion ? 'Guardando...' : 'Crear Sección'}
            </button>
          </form>
        </section>
      </div>

      {/* Tabla de Secciones */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy-900/10 text-navy-900">
              <UserCheck className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-navy-950">
                Secciones del Ciclo Activo ({seccionesFiltradas.length})
              </h3>
              <p className="text-xs text-slate-500">
                Distribución actual de cupos, turnos y docentes asignados.
              </p>
            </div>
          </div>

          {grados.length > 0 && (
            <div className="relative flex items-center">
              <Filter className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-slate-400" />
              <select
                aria-label="Filtrar secciones por grado"
                value={filtroGrado}
                onChange={(e) => setFiltroGrado(e.target.value)}
                className="rounded-xl border border-slate-300 bg-slate-50 py-1.5 pr-8 pl-8 text-xs font-semibold text-navy-900 transition focus:border-blue-700 focus:bg-white focus:ring-2 focus:ring-blue-700/20 focus:outline-none"
              >
                <option value="TODOS">Todos los grados</option>
                {grados.map((g) => (
                  <option key={g.id_grado} value={String(g.id_grado)}>
                    {g.nombre}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {cargando ? (
          <div className="p-6">
            <div className="h-36 animate-pulse rounded-xl bg-slate-100" />
          </div>
        ) : seccionesFiltradas.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-semibold text-navy-950">
              No hay secciones para mostrar
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {filtroGrado === 'TODOS'
                ? 'Crea la primera sección desde el formulario superior.'
                : 'Prueba cambiando el filtro de grado o crea una nueva sección.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold tracking-wider text-slate-500 uppercase">
                  <th className="px-6 py-3.5">Grado</th>
                  <th className="px-4 py-3.5">Sección</th>
                  <th className="px-4 py-3.5">Turno</th>
                  <th className="px-4 py-3.5">Docente</th>
                  <th className="px-4 py-3.5">Inscritos / Cupo</th>
                  <th className="px-6 py-3.5">Origen</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {seccionesFiltradas.map((s) => {
                  const llena =
                    Number(s.cupo_maximo) > 0 && Number(s.inscritos_actual) >= Number(s.cupo_maximo);
                  return (
                    <tr key={s.id_seccion} className="transition hover:bg-slate-50/80">
                      <td className="px-6 py-3.5 font-semibold text-navy-950">{s.nombre_grado}</td>
                      <td className="px-4 py-3.5">
                        <span className="inline-flex items-center rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-navy-900">
                          Sección {s.letra}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-xs font-medium text-slate-600">
                        {s.nombre_turno}
                      </td>
                      <td className="px-4 py-3.5 text-slate-700">
                        {s.nombre_docente ? (
                          <span className="font-medium text-slate-800">{s.nombre_docente}</span>
                        ) : (
                          <span className="text-xs font-medium text-slate-400">Sin asignar</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold ${llena
                              ? 'border-red-200 bg-red-50 text-red-700'
                              : 'border-slate-200 bg-slate-50 text-navy-900'
                            }`}
                        >
                          {s.inscritos_actual ?? 0} / {s.cupo_maximo ?? 0}
                        </span>
                      </td>
                      <td className="px-6 py-3.5">
                        {s.creada_por_secretaria ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-blue-800">
                            <AlertCircle className="h-3 w-3" />
                            Emergencia Secretaría
                          </span>
                        ) : (
                          <span className="inline-flex rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                            Dirección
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