// src/pages/secretaria/SeccionesEmergenciaPage.jsx
import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Bell, Layers, RefreshCw } from 'lucide-react';
import api from '../../services/api';
import { FeedbackBanner } from '../../components/FeedbackToast';

export default function SeccionesEmergenciaPage() {
  const [grados, setGrados] = useState([]);
  const [secciones, setSecciones] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [feedback, setFeedback] = useState(null);

  const [idGrado, setIdGrado] = useState('');
  const [idTurno, setIdTurno] = useState('1');
  const [letra, setLetra] = useState('');
  const [cupoMaximo, setCupoMaximo] = useState('30');
  const [enviando, setEnviando] = useState(false);

  const cargarTodo = useCallback(async () => {
    setCargando(true);
    try {
      const [gradosRes, secRes] = await Promise.all([
        api.get('/grados'),
        api.get('/secciones'),
      ]);
      const listaGrados = gradosRes.data?.grados || [];
      setGrados(listaGrados);
      setSecciones(secRes.data?.secciones || []);
      if (listaGrados.length > 0) {
        setIdGrado((prev) => prev || String(listaGrados[0].id_grado));
      }
    } catch (err) {
      setFeedback({
        tipo: 'error',
        mensaje: err.response?.data?.mensaje || 'No se pudieron cargar las secciones.',
      });
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarTodo();
  }, [cargarTodo]);

  async function handleCrearSeccion(e) {
    e.preventDefault();
    if (!idGrado || !letra.trim()) {
      setFeedback({
        tipo: 'error',
        mensaje: 'Selecciona el grado e indica la letra para la nueva sección.',
      });
      return;
    }

    setEnviando(true);
    setFeedback(null);
    try {
      const { data } = await api.post('/secciones', {
        id_grado: Number(idGrado),
        id_turno: Number(idTurno),
        letra: letra.trim().toUpperCase(),
        cupo_maximo: Number(cupoMaximo) || 30,
      });

      setFeedback({
        tipo: 'exito',
        titulo: 'Sección de emergencia creada',
        mensaje: data.alerta_generada
          ? `Sección #${data.id_seccion} habilitada. Se envió automáticamente la alerta de notificación al Director.`
          : `Sección #${data.id_seccion} habilitada exitosamente.`,
        persistente: true,
      });
      setLetra('');
      await cargarTodo();
    } catch (err) {
      setFeedback({
        tipo: 'error',
        mensaje:
          err.response?.data?.mensaje || 'No se pudo crear la sección de emergencia.',
      });
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">
            Apertura de Secciones de Emergencia
          </h1>
          <p className="text-sm text-slate-500">
            Supervisa la saturación de cupos y habilita secciones extraordinarias cuando sea
            necesario.
          </p>
        </div>

        <button
          type="button"
          onClick={cargarTodo}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-navy-900 hover:bg-slate-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${cargando ? 'animate-spin' : ''}`} />
          Actualizar
        </button>
      </div>

      <div className="flex items-start gap-3 rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm text-navy-900">
        <Bell className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" />
        <div>
          <p className="font-bold">Notificación automática al Director</p>
          <p className="text-xs text-slate-600">
            Cada vez que Secretaría abre una nueva sección de emergencia, el sistema genera
            automáticamente una alerta (<code>NUEVA_SECCION_SECRETARIA</code>) en el panel del
            Director para su supervisión y asignación de docente.
          </p>
        </div>
      </div>

      <FeedbackBanner feedback={feedback} onClose={() => setFeedback(null)} />

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="mb-4 flex items-center gap-2">
          <Layers className="h-5 w-5 text-blue-700" />
          <h2 className="text-base font-bold text-navy-900">Abrir Nueva Sección</h2>
        </div>

        <form onSubmit={handleCrearSeccion} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-600">Grado *</label>
            <select
              value={idGrado}
              onChange={(e) => setIdGrado(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
            >
              {grados.length === 0 ? (
                <option value="">No hay grados en el ciclo activo</option>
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
            <label className="mb-1 block text-xs font-semibold text-slate-600">Turno *</label>
            <select
              value={idTurno}
              onChange={(e) => setIdTurno(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
            >
              <option value="1">MAÑANA</option>
              <option value="2">TARDE</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Letra *</label>
            <input
              type="text"
              maxLength={5}
              placeholder="Ej. C"
              value={letra}
              onChange={(e) => setLetra(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm uppercase focus:border-blue-700 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Cupo Máximo
            </label>
            <input
              type="number"
              min="1"
              value={cupoMaximo}
              onChange={(e) => setCupoMaximo(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-5">
            <button
              type="submit"
              disabled={enviando || grados.length === 0}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-navy-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-navy-800 disabled:opacity-60"
            >
              <Bell className="h-4 w-4 text-blue-200" />
              {enviando
                ? 'Abriendo sección y enviando alerta...'
                : 'Abrir Sección y Notificar al Director'}
            </button>
          </div>
        </form>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="mb-4 text-base font-bold text-navy-900">
          Estado Actual de Secciones ({secciones.length})
        </h2>

        {cargando ? (
          <div className="h-32 animate-pulse rounded-xl bg-slate-100" />
        ) : secciones.length === 0 ? (
          <p className="text-sm text-slate-500">No hay secciones en el ciclo activo.</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {secciones.map((sec) => {
              const libres = Math.max(0, sec.cupo_maximo - sec.inscritos_actual);
              const pct =
                sec.cupo_maximo > 0
                  ? Math.round((sec.inscritos_actual / sec.cupo_maximo) * 100)
                  : 0;
              const llena = libres === 0;

              return (
                <article
                  key={sec.id_seccion}
                  className={`rounded-2xl border p-4 ${
                    llena
                      ? 'border-red-300 bg-red-50/40'
                      : 'border-slate-200 bg-slate-50/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-bold text-navy-900">
                        {sec.nombre_grado} &quot;{sec.letra}&quot;
                      </h3>
                      <p className="text-xs text-slate-500">
                        Turno {sec.nombre_turno} · {sec.nombre_docente || 'Sin docente'}
                      </p>
                    </div>
                    {llena && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-[10px] font-bold text-red-700">
                        <AlertTriangle className="h-3 w-3" />
                        Cupo agotado
                      </span>
                    )}
                  </div>

                  <div className="mt-3">
                    <div className="mb-1 flex justify-between text-xs font-semibold">
                      <span>
                        {sec.inscritos_actual} / {sec.cupo_maximo} inscritos
                      </span>
                      <span className={llena ? 'text-red-700' : 'text-emerald-700'}>
                        {libres} libres
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        className={`h-full rounded-full ${
                          llena ? 'bg-red-500' : pct >= 80 ? 'bg-blue-600' : 'bg-navy-800'
                        }`}
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>
                  </div>

                  {Boolean(sec.creada_por_secretaria) && (
                    <p className="mt-2.5 text-[11px] font-semibold text-blue-700">
                      Abierta por Secretaría
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
