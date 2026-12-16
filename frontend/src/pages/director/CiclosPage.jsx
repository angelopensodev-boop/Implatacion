// src/pages/director/CiclosPage.jsx
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Mail,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import api from '../../services/api';
import { FeedbackBanner } from '../../components/FeedbackToast';
import ConfirmModal from '../../components/ConfirmModal';

const DEMO_CICLOS_INICIALES = [
  {
    id_ciclo: 1,
    nombre: '2026-2027 (Demo)',
    correo_google: 'ebbfeliciano2027@gmail.com',
    fecha_inicio: '2026-09-16',
    fecha_cierre: null,
    estado: 'ACTIVO',
  },
  {
    id_ciclo: 2,
    nombre: '2025-2026 (Demo)',
    correo_google: 'ebbfeliciano2026@gmail.com',
    fecha_inicio: '2025-09-15',
    fecha_cierre: '2026-07-31',
    estado: 'CERRADO',
  },
];

function esModoDemo() {
  const tokenActual = localStorage.getItem('token') || '';
  return import.meta.env.DEV && tokenActual.startsWith('preview.');
}

function formatearFechaCorta(valor) {
  if (!valor) return 'Sin fecha';
  return String(valor).slice(0, 10);
}

export default function CiclosPage() {
  const demoCiclosRef = useRef(DEMO_CICLOS_INICIALES);

  const [ciclos, setCiclos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [feedback, setFeedback] = useState(null);

  // Formulario nuevo ciclo
  const [nombre, setNombre] = useState('');
  const [correoGoogle, setCorreoGoogle] = useState('');
  const [fechaInicio, setFechaInicio] = useState('');
  const [estado, setEstado] = useState('ACTIVO');
  const [creando, setCreando] = useState(false);

  // Modal Promover
  const [modalPromover, setModalPromover] = useState(null);
  const [idCicloDestino, setIdCicloDestino] = useState('');
  const [promoviendo, setPromoviendo] = useState(false);
  const [resumenPromocion, setResumenPromocion] = useState(null);

  // Modal Depurar
  const [modalDepurar, setModalDepurar] = useState(null);
  const [depurando, setDepurando] = useState(false);

  const cargarCiclos = useCallback(async (limpiarFeedback = false) => {
    if (limpiarFeedback) setFeedback(null);

    if (esModoDemo()) {
      setCiclos([...demoCiclosRef.current]);
      setCargando(false);
      return;
    }

    setCargando(true);
    try {
      const { data } = await api.get('/ciclos');
      setCiclos(Array.isArray(data) ? data : []);
    } catch (err) {
      setFeedback({
        tipo: 'error',
        mensaje: err.response?.data?.mensaje || 'No se pudieron cargar los ciclos escolares.',
      });
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarCiclos(false);
  }, [cargarCiclos]);

  async function handleCrearCiclo(e) {
    e.preventDefault();
    if (!nombre.trim() || !correoGoogle.trim() || !fechaInicio) {
      setFeedback({
        tipo: 'error',
        mensaje: 'Nombre, correo Google y fecha de inicio son obligatorios.',
      });
      return;
    }

    setCreando(true);
    setFeedback(null);

    if (esModoDemo()) {
      const nuevoId =
        demoCiclosRef.current.reduce((max, item) => Math.max(max, item.id_ciclo), 0) + 1;
      const listaActualizada =
        estado === 'ACTIVO'
          ? demoCiclosRef.current.map((item) =>
            item.estado === 'ACTIVO'
              ? { ...item, estado: 'CERRADO', fecha_cierre: fechaInicio }
              : item
          )
          : [...demoCiclosRef.current];

      demoCiclosRef.current = [
        {
          id_ciclo: nuevoId,
          nombre: nombre.trim(),
          correo_google: correoGoogle.trim(),
          fecha_inicio: fechaInicio,
          fecha_cierre: estado === 'CERRADO' ? fechaInicio : null,
          estado,
        },
        ...listaActualizada,
      ];

      setFeedback({
        tipo: 'exito',
        mensaje: 'Ciclo escolar creado exitosamente (modo demostración).',
      });
      setNombre('');
      setCorreoGoogle('');
      setFechaInicio('');
      window.dispatchEvent(new Event('ciclo-actualizado'));
      await cargarCiclos(false);
      setCreando(false);
      return;
    }

    try {
      const { data } = await api.post('/ciclos', {
        nombre: nombre.trim(),
        correo_google: correoGoogle.trim(),
        fecha_inicio: fechaInicio,
        estado,
      });
      setFeedback({
        tipo: 'exito',
        mensaje: data.mensaje || 'Ciclo escolar creado exitosamente.',
      });
      setNombre('');
      setCorreoGoogle('');
      setFechaInicio('');
      window.dispatchEvent(new Event('ciclo-actualizado'));
      await cargarCiclos(false);
    } catch (err) {
      setFeedback({
        tipo: 'error',
        mensaje: err.response?.data?.mensaje || 'Error al crear el ciclo escolar.',
      });
    } finally {
      setCreando(false);
    }
  }

  function abrirModalPromover(cicloOrigen) {
    const otros = ciclos.filter((c) => c.id_ciclo !== cicloOrigen.id_ciclo);
    if (otros.length === 0) {
      setFeedback({
        tipo: 'error',
        mensaje: 'Debes crear primero un ciclo escolar destino para ejecutar la promoción anual.',
      });
      return;
    }
    const destinoPreferido = otros.find((c) => c.estado === 'ACTIVO') || otros[0];
    setIdCicloDestino(String(destinoPreferido.id_ciclo));
    setModalPromover(cicloOrigen);
  }

  async function confirmarPromocion() {
    if (!modalPromover || !idCicloDestino) return;
    setPromoviendo(true);
    setFeedback(null);

    if (esModoDemo()) {
      const demoResultado = {
        id_ciclo_origen: modalPromover.id_ciclo,
        id_ciclo_destino: Number(idCicloDestino),
        total_promovidos: 118,
        total_egresados: 24,
        omitidos_duplicados: 2,
        ultimo_grado: { nombre: '6to Grado' },
      };
      setResumenPromocion(demoResultado);
      setFeedback({
        tipo: 'exito',
        titulo: 'Promoción anual completada (modo demostración)',
        mensaje: `Promovidos: ${demoResultado.total_promovidos} (POR_CONFIRMAR) · Egresados: ${demoResultado.total_egresados} · Duplicados omitidos: ${demoResultado.omitidos_duplicados}.`,
        persistente: true,
      });
      setModalPromover(null);
      setPromoviendo(false);
      return;
    }

    try {
      const { data } = await api.post(`/ciclos/${modalPromover.id_ciclo}/promover`, {
        id_ciclo_destino: Number(idCicloDestino),
      });
      setResumenPromocion(data);
      setFeedback({
        tipo: 'exito',
        titulo: 'Promoción anual completada',
        mensaje: `Promovidos: ${data.total_promovidos} (POR_CONFIRMAR) · Egresados: ${data.total_egresados} · Duplicados omitidos: ${data.omitidos_duplicados}.`,
        persistente: true,
      });
      setModalPromover(null);
    } catch (err) {
      setFeedback({
        tipo: 'error',
        mensaje: err.response?.data?.mensaje || 'Error al ejecutar la promoción anual.',
      });
      setModalPromover(null);
    } finally {
      setPromoviendo(false);
    }
  }

  async function confirmarDepuracion() {
    if (!modalDepurar) return;
    setDepurando(true);
    setFeedback(null);

    if (esModoDemo()) {
      setFeedback({
        tipo: 'exito',
        mensaje: 'Pre-inscripciones pendientes depuradas (modo demostración). Registros eliminados: 5.',
      });
      setModalDepurar(null);
      setDepurando(false);
      return;
    }

    try {
      const { data } = await api.delete(`/ciclos/${modalDepurar.id_ciclo}/depurar-pendientes`);
      setFeedback({
        tipo: 'exito',
        mensaje: `${data.mensaje} Registros eliminados: ${data.eliminados}.`,
      });
      setModalDepurar(null);
    } catch (err) {
      setFeedback({
        tipo: 'error',
        mensaje: err.response?.data?.mensaje || 'Error al depurar pre-inscripciones pendientes.',
      });
      setModalDepurar(null);
    } finally {
      setDepurando(false);
    }
  }

  const hayMultiplesCiclos = ciclos.length >= 2;

  return (
    <div className="space-y-6">
      {/* Encabezado */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-navy-950 sm:text-2xl">
            Ciclos Escolares y Promoción Anual
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Administra los períodos escolares, promueve estudiantes al siguiente grado y depura
            cupos sin ratificar.
          </p>
        </div>

        <button
          type="button"
          onClick={() => cargarCiclos(true)}
          disabled={cargando}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-navy-900 transition hover:bg-slate-50 disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${cargando ? 'animate-spin' : ''}`} />
          Actualizar
        </button>
      </div>

      <FeedbackBanner feedback={feedback} onClose={() => setFeedback(null)} />

      {/* Formulario Nuevo Ciclo */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="mb-5 flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
            <Plus className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-base font-bold text-navy-950">Crear Nuevo Ciclo Escolar</h3>
            <p className="text-xs text-slate-500">
              Cada ciclo queda vinculado a una cuenta de Google Drive institucional para respaldos.
            </p>
          </div>
        </div>

        <form onSubmit={handleCrearCiclo} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label
              htmlFor="ciclo-nombre"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Nombre del ciclo *
            </label>
            <input
              id="ciclo-nombre"
              type="text"
              required
              placeholder="Ej. 2027-2028"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              disabled={creando}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20 focus:outline-none disabled:bg-slate-100"
            />
          </div>

          <div className="lg:col-span-2">
            <label
              htmlFor="ciclo-correo"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Correo Google del ciclo *
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="ciclo-correo"
                type="email"
                required
                placeholder="ebbfeliciano2028@gmail.com"
                value={correoGoogle}
                onChange={(e) => setCorreoGoogle(e.target.value)}
                disabled={creando}
                className="w-full rounded-xl border border-slate-300 bg-white py-2 pr-3.5 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20 focus:outline-none disabled:bg-slate-100"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="ciclo-inicio"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Fecha de inicio *
            </label>
            <input
              id="ciclo-inicio"
              type="date"
              required
              value={fechaInicio}
              onChange={(e) => setFechaInicio(e.target.value)}
              disabled={creando}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20 focus:outline-none disabled:bg-slate-100"
            />
          </div>

          <div>
            <label
              htmlFor="ciclo-estado"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Estado inicial
            </label>
            <select
              id="ciclo-estado"
              value={estado}
              onChange={(e) => setEstado(e.target.value)}
              disabled={creando}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20 focus:outline-none disabled:bg-slate-100"
            >
              <option value="ACTIVO">ACTIVO (cierra el anterior)</option>
              <option value="CERRADO">CERRADO</option>
            </select>
          </div>

          <div className="pt-1 sm:col-span-2 lg:col-span-5">
            <button
              type="submit"
              disabled={creando}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-navy-900 px-5 py-2.5 text-sm font-semibold text-white shadow-2xs transition hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Plus className="h-4 w-4 text-blue-200" />
              {creando ? 'Creando ciclo...' : 'Crear Ciclo Escolar'}
            </button>
          </div>
        </form>
      </section>

      {/* Resumen de la última promoción ejecutada */}
      {resumenPromocion && (
        <section className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-700" />
              <h3 className="text-sm font-bold text-emerald-950">
                Resultado de Promoción (Origen #{resumenPromocion.id_ciclo_origen} → Destino #
                {resumenPromocion.id_ciclo_destino})
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setResumenPromocion(null)}
              className="cursor-pointer rounded-lg p-1 text-emerald-700 transition hover:bg-emerald-100"
              aria-label="Cerrar resumen de promoción"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3.5 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-emerald-200/70 bg-white p-3.5">
              <p className="text-xs font-medium text-slate-500">Promovidos (POR_CONFIRMAR)</p>
              <p className="mt-1 text-2xl font-extrabold text-navy-950">
                {resumenPromocion.total_promovidos ?? 0}
              </p>
            </div>
            <div className="rounded-xl border border-emerald-200/70 bg-white p-3.5">
              <p className="text-xs font-medium text-slate-500">
                Egresados ({resumenPromocion.ultimo_grado?.nombre || 'Último grado'})
              </p>
              <p className="mt-1 text-2xl font-extrabold text-emerald-700">
                {resumenPromocion.total_egresados ?? 0}
              </p>
            </div>
            <div className="rounded-xl border border-emerald-200/70 bg-white p-3.5">
              <p className="text-xs font-medium text-slate-500">Omitidos (ya existentes)</p>
              <p className="mt-1 text-2xl font-extrabold text-slate-700">
                {resumenPromocion.omitidos_duplicados ?? 0}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Listado de ciclos */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy-900/10 text-navy-900">
              <Calendar className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-navy-950">Ciclos Registrados</h3>
              <p className="text-xs text-slate-500">
                {ciclos.length} {ciclos.length === 1 ? 'ciclo registrado' : 'ciclos registrados'}
              </p>
            </div>
          </div>
        </div>

        {cargando ? (
          <div className="p-6">
            <div className="h-36 animate-pulse rounded-xl bg-slate-100" />
          </div>
        ) : ciclos.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-semibold text-navy-950">No hay ciclos registrados</p>
            <p className="mt-1 text-xs text-slate-500">
              Crea el primer ciclo escolar usando el formulario superior.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold tracking-wider text-slate-500 uppercase">
                  <th className="px-6 py-3.5">Ciclo</th>
                  <th className="px-4 py-3.5">Correo Google</th>
                  <th className="px-4 py-3.5">Inicio / Cierre</th>
                  <th className="px-4 py-3.5">Estado</th>
                  <th className="px-6 py-3.5 text-right">Acciones de Cierre</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ciclos.map((c) => {
                  const activo = c.estado === 'ACTIVO';
                  return (
                    <tr key={c.id_ciclo} className="transition hover:bg-slate-50/80">
                      <td className="px-6 py-3.5 font-bold text-navy-950">
                        {c.nombre}{' '}
                        <span className="ml-1 rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-500">
                          #{c.id_ciclo}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-xs font-medium text-slate-600">
                        {c.correo_google || 'Sin correo'}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600">
                        {formatearFechaCorta(c.fecha_inicio)} →{' '}
                        {c.fecha_cierre ? formatearFechaCorta(c.fecha_cierre) : 'Vigente'}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold ${activo
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              : 'border-slate-200 bg-slate-100 text-slate-600'
                            }`}
                        >
                          {activo && <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />}
                          {c.estado}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <div className="inline-flex flex-wrap justify-end gap-2">
                          <button
                            type="button"
                            disabled={!hayMultiplesCiclos}
                            title={
                              hayMultiplesCiclos
                                ? 'Promover estudiantes al siguiente ciclo escolar'
                                : 'Crea un ciclo destino primero para poder promover'
                            }
                            onClick={() => abrirModalPromover(c)}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-navy-900 transition hover:border-navy-900 hover:bg-navy-900 hover:text-white disabled:cursor-not-allowed disabled:opacity-45"
                          >
                            <ArrowUpRight className="h-3.5 w-3.5" />
                            Promover
                          </button>
                          <button
                            type="button"
                            onClick={() => setModalDepurar(c)}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-600 hover:text-white"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Depurar Pendientes
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Modal Confirmación Promoción */}
      <ConfirmModal
        abierto={Boolean(modalPromover)}
        titulo={`Promover matrícula desde ${modalPromover?.nombre}`}
        descripcion="Se tomarán los estudiantes INSCRITO de este ciclo: quienes cursen el último grado (6to grado) pasarán a EGRESADO y el resto será pre-inscrito en el grado siguiente (orden + 1) del ciclo destino con estatus POR_CONFIRMAR."
        textoConfirmar="Ejecutar Promoción"
        cargando={promoviendo}
        onCancel={() => setModalPromover(null)}
        onConfirm={confirmarPromocion}
      >
        <div>
          <label
            htmlFor="ciclo-destino-select"
            className="mb-1.5 block text-xs font-bold text-slate-700"
          >
            Ciclo escolar destino (debe tener grados y secciones creadas)
          </label>
          <select
            id="ciclo-destino-select"
            value={idCicloDestino}
            onChange={(e) => setIdCicloDestino(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20 focus:outline-none"
          >
            {ciclos
              .filter((c) => c.id_ciclo !== modalPromover?.id_ciclo)
              .map((c) => (
                <option key={c.id_ciclo} value={c.id_ciclo}>
                  {c.nombre} ({c.estado}) — ID #{c.id_ciclo}
                </option>
              ))}
          </select>
        </div>
      </ConfirmModal>

      {/* Modal Confirmación Depurar Pendientes */}
      <ConfirmModal
        abierto={Boolean(modalDepurar)}
        titulo={`Depurar pendientes del ciclo ${modalDepurar?.nombre}`}
        descripcion="Esta acción eliminará permanentemente todas las pre-inscripciones que quedaron en estatus POR_CONFIRMAR tras vencer el plazo de ratificación. Las inscripciones confirmadas (INSCRITO) no se verán afectadas."
        textoConfirmar="Eliminar POR_CONFIRMAR"
        variante="danger"
        cargando={depurando}
        onCancel={() => setModalDepurar(null)}
        onConfirm={confirmarDepuracion}
      />
    </div>
  );
}