// src/pages/secretaria/RepresentantesEstudiantesPage.jsx
import { useCallback, useEffect, useState } from 'react';
import {
  Eye,
  GraduationCap,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import api from '../../services/api';
import { FeedbackBanner } from '../../components/FeedbackToast';

const PARENTESCOS = [
  { id: 1, nombre: 'MADRE' },
  { id: 2, nombre: 'PADRE' },
  { id: 3, nombre: 'TUTOR_LEGAL' },
];

export default function RepresentantesEstudiantesPage({ defaultTab = 'estudiantes' }) {
  const [tab, setTab] = useState(defaultTab); // 'estudiantes' | 'representantes'
  const [feedback, setFeedback] = useState(null);

  // ── Estado Representantes ──
  const [representantes, setRepresentantes] = useState([]);
  const [busqRep, setBusqRep] = useState('');
  const [cargandoReps, setCargandoReps] = useState(true);
  const [repDetalle, setRepDetalle] = useState(null);

  // Form Representante
  const [repCedula, setRepCedula] = useState('');
  const [repNombres, setRepNombres] = useState('');
  const [repApellidos, setRepApellidos] = useState('');
  const [repTelefono, setRepTelefono] = useState('');
  const [repCorreo, setRepCorreo] = useState('');
  const [repUsuario, setRepUsuario] = useState('');
  const [repPassword, setRepPassword] = useState('');
  const [guardandoRep, setGuardandoRep] = useState(false);

  // ── Estado Estudiantes ──
  const [estudiantes, setEstudiantes] = useState([]);
  const [busqEst, setBusqEst] = useState('');
  const [cargandoEst, setCargandoEst] = useState(true);
  const [estDetalle, setEstDetalle] = useState(null);

  // Form Estudiante
  const [cedulaEscolar, setCedulaEscolar] = useState('');
  const [cedulaIdentidad, setCedulaIdentidad] = useState('');
  const [estNombres, setEstNombres] = useState('');
  const [estApellidos, setEstApellidos] = useState('');
  const [fechaNacimiento, setFechaNacimiento] = useState('');
  const [sexo, setSexo] = useState('M');
  const [direccion, setDireccion] = useState('');
  const [vinculos, setVinculos] = useState([
    { id_usuario_representante: '', id_parentesco: '1', es_contacto_principal: true },
  ]);
  const [guardandoEst, setGuardandoEst] = useState(false);

  const cargarRepresentantes = useCallback(async (termino = '') => {
    setCargandoReps(true);
    try {
      let url = '/representantes';
      const limpio = termino.trim();
      if (limpio) {
        const pareceCedula = /^[VEve-]?\d/.test(limpio);
        url += pareceCedula
          ? `?cedula=${encodeURIComponent(limpio)}`
          : `?nombre=${encodeURIComponent(limpio)}`;
      }
      const { data } = await api.get(url);
      setRepresentantes(Array.isArray(data) ? data : []);
    } catch (err) {
      setFeedback({
        tipo: 'error',
        mensaje: err.response?.data?.mensaje || 'No se pudieron cargar los representantes.',
      });
    } finally {
      setCargandoReps(false);
    }
  }, []);

  const cargarEstudiantes = useCallback(async (termino = '') => {
    setCargandoEst(true);
    try {
      let url = '/estudiantes';
      const limpio = termino.trim();
      if (limpio) {
        const pareceCedulaEscolar = /^(ESC|\d)/i.test(limpio);
        url += pareceCedulaEscolar
          ? `?cedula_escolar=${encodeURIComponent(limpio)}`
          : `?nombre=${encodeURIComponent(limpio)}`;
      }
      const { data } = await api.get(url);
      setEstudiantes(Array.isArray(data) ? data : []);
    } catch (err) {
      setFeedback({
        tipo: 'error',
        mensaje: err.response?.data?.mensaje || 'No se pudieron cargar los estudiantes.',
      });
    } finally {
      setCargandoEst(false);
    }
  }, []);

  useEffect(() => {
    setTab(defaultTab);
  }, [defaultTab]);

  useEffect(() => {
    cargarRepresentantes('');
    cargarEstudiantes('');
  }, [cargarRepresentantes, cargarEstudiantes]);

  // ── Crear Representante ──
  async function handleCrearRepresentante(e) {
    e.preventDefault();
    if (!repCedula.trim() || !repNombres.trim() || !repApellidos.trim() || !repPassword) {
      setFeedback({
        tipo: 'error',
        mensaje: 'Cédula, nombres, apellidos y contraseña inicial son obligatorios.',
      });
      return;
    }

    setGuardandoRep(true);
    setFeedback(null);
    try {
      const { data } = await api.post('/representantes', {
        cedula: repCedula.trim(),
        nombres: repNombres.trim(),
        apellidos: repApellidos.trim(),
        telefono: repTelefono.trim() || null,
        correo: repCorreo.trim() || null,
        nombre_usuario: repUsuario.trim() || null,
        password: repPassword,
      });

      setFeedback({
        tipo: 'exito',
        mensaje: data.cuenta_existente
          ? `Representante vinculado a cuenta existente (ID #${data.id_usuario}).`
          : `Representante registrado con cuenta de portal (ID #${data.id_usuario}).`,
      });
      setRepCedula('');
      setRepNombres('');
      setRepApellidos('');
      setRepTelefono('');
      setRepCorreo('');
      setRepUsuario('');
      setRepPassword('');
      await cargarRepresentantes(busqRep);

      // Pre-seleccionar en el formulario de estudiante si está vacío
      setVinculos((prev) => {
        if (prev.length === 1 && !prev[0].id_usuario_representante) {
          return [{ ...prev[0], id_usuario_representante: String(data.id_usuario) }];
        }
        return prev;
      });
    } catch (err) {
      setFeedback({
        tipo: 'error',
        mensaje: err.response?.data?.mensaje || 'Error al registrar representante.',
      });
    } finally {
      setGuardandoRep(false);
    }
  }

  // ── Crear Estudiante ──
  async function handleCrearEstudiante(e) {
    e.preventDefault();
    if (
      !cedulaEscolar.trim() ||
      !estNombres.trim() ||
      !estApellidos.trim() ||
      !fechaNacimiento
    ) {
      setFeedback({
        tipo: 'error',
        mensaje: 'Cédula escolar, nombres, apellidos y fecha de nacimiento son obligatorios.',
      });
      return;
    }

    const vinculosValidos = vinculos.filter(
      (v) => v.id_usuario_representante && v.id_parentesco
    );
    if (vinculosValidos.length === 0) {
      setFeedback({
        tipo: 'error',
        mensaje: 'Debes vincular al menos un representante con su parentesco.',
      });
      return;
    }

    setGuardandoEst(true);
    setFeedback(null);
    try {
      const { data } = await api.post('/estudiantes', {
        cedula_escolar: cedulaEscolar.trim().toUpperCase(),
        cedula_identidad: cedulaIdentidad.trim() || null,
        nombres: estNombres.trim(),
        apellidos: estApellidos.trim(),
        fecha_nacimiento: fechaNacimiento,
        sexo,
        direccion: direccion.trim() || null,
        representantes: vinculosValidos.map((v) => ({
          id_usuario_representante: Number(v.id_usuario_representante),
          id_parentesco: Number(v.id_parentesco),
          es_contacto_principal: Boolean(v.es_contacto_principal),
        })),
      });

      setFeedback({
        tipo: 'exito',
        mensaje: `${data.mensaje} (ID Estudiante #${data.id_estudiante})`,
      });
      setCedulaEscolar('');
      setCedulaIdentidad('');
      setEstNombres('');
      setEstApellidos('');
      setFechaNacimiento('');
      setDireccion('');
      await cargarEstudiantes(busqEst);
    } catch (err) {
      setFeedback({
        tipo: 'error',
        mensaje: err.response?.data?.mensaje || 'No se pudo registrar el estudiante.',
      });
    } finally {
      setGuardandoEst(false);
    }
  }

  async function verDetalleRepresentante(id) {
    try {
      const { data } = await api.get(`/representantes/${id}`);
      setRepDetalle(data);
    } catch (err) {
      setFeedback({
        tipo: 'error',
        mensaje: err.response?.data?.mensaje || 'No se pudo cargar el detalle.',
      });
    }
  }

  async function verDetalleEstudiante(id) {
    try {
      const { data } = await api.get(`/estudiantes/${id}`);
      setEstDetalle(data);
    } catch (err) {
      setFeedback({
        tipo: 'error',
        mensaje: err.response?.data?.mensaje || 'No se pudo cargar el perfil del estudiante.',
      });
    }
  }

  function actualizarVinculo(idx, campo, valor) {
    setVinculos((prev) =>
      prev.map((v, i) => (i === idx ? { ...v, [campo]: valor } : v))
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Representantes y Estudiantes</h1>
          <p className="text-sm text-slate-500">
            Busca o registra representantes con cuenta de portal y vincula a sus estudiantes.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setTab('estudiantes')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
              tab === 'estudiantes'
                ? 'bg-navy-900 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <GraduationCap className="h-4 w-4" />
            Estudiantes ({estudiantes.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('representantes')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
              tab === 'representantes'
                ? 'bg-navy-900 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Users className="h-4 w-4" />
            Representantes ({representantes.length})
          </button>
        </div>
      </div>

      <FeedbackBanner feedback={feedback} onClose={() => setFeedback(null)} />

      {/* ════════════════════ TAB REPRESENTANTES ════════════════════ */}
      {tab === 'representantes' && (
        <div className="space-y-6">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="mb-4 flex items-center gap-2">
              <UserPlus className="h-5 w-5 text-gold-600" />
              <h2 className="text-base font-bold text-navy-900">
                Registrar Nuevo Representante
              </h2>
            </div>

            <form onSubmit={handleCrearRepresentante} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Cédula *</label>
                <input
                  type="text"
                  placeholder="V-14555666"
                  value={repCedula}
                  onChange={(e) => setRepCedula(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-navy-800 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Nombres *</label>
                <input
                  type="text"
                  value={repNombres}
                  onChange={(e) => setRepNombres(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-navy-800 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Apellidos *
                </label>
                <input
                  type="text"
                  value={repApellidos}
                  onChange={(e) => setRepApellidos(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-navy-800 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Teléfono</label>
                <input
                  type="text"
                  placeholder="0424-0000000"
                  value={repTelefono}
                  onChange={(e) => setRepTelefono(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-navy-800 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Usuario portal
                </label>
                <input
                  type="text"
                  placeholder="Ej. mrodriguez"
                  value={repUsuario}
                  onChange={(e) => setRepUsuario(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-navy-800 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Correo</label>
                <input
                  type="email"
                  placeholder="rep@correo.com"
                  value={repCorreo}
                  onChange={(e) => setRepCorreo(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-navy-800 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Contraseña portal *
                </label>
                <input
                  type="password"
                  placeholder="Clave temporal"
                  value={repPassword}
                  onChange={(e) => setRepPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-navy-800 focus:outline-none"
                />
              </div>

              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={guardandoRep}
                  className="w-full cursor-pointer rounded-xl bg-navy-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-navy-800 disabled:opacity-60"
                >
                  {guardandoRep ? 'Guardando...' : 'Registrar Representante'}
                </button>
              </div>
            </form>
          </section>

          {/* Buscador y listado representantes */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <h2 className="text-base font-bold text-navy-900">Directorio de Representantes</h2>
              <div className="flex gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Buscar por cédula o nombre..."
                    value={busqRep}
                    onChange={(e) => {
                      setBusqRep(e.target.value);
                      cargarRepresentantes(e.target.value);
                    }}
                    className="w-64 rounded-xl border border-slate-300 py-1.5 pr-3 pl-9 text-sm focus:border-navy-800 focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => cargarRepresentantes(busqRep)}
                  className="cursor-pointer rounded-xl border border-slate-200 p-2 text-navy-900 hover:bg-slate-50"
                >
                  <RefreshCw className={`h-4 w-4 ${cargandoReps ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>

            {cargandoReps ? (
              <div className="h-32 animate-pulse rounded-xl bg-slate-100" />
            ) : representantes.length === 0 ? (
              <p className="text-sm text-slate-500">No se encontraron representantes.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-bold text-slate-500 uppercase">
                      <th className="pb-3 pr-4">Cédula</th>
                      <th className="pb-3 pr-4">Nombres y Apellidos</th>
                      <th className="pb-3 pr-4">Teléfono</th>
                      <th className="pb-3 pr-4">Usuario / Correo</th>
                      <th className="pb-3 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {representantes.map((r) => (
                      <tr key={r.id_usuario} className="hover:bg-slate-50/70">
                        <td className="py-3 pr-4 font-mono text-xs font-semibold text-slate-700">
                          {r.cedula}
                        </td>
                        <td className="py-3 pr-4 font-semibold text-navy-900">
                          {r.nombres} {r.apellidos}
                        </td>
                        <td className="py-3 pr-4 text-xs text-slate-600">{r.telefono || '—'}</td>
                        <td className="py-3 pr-4 text-xs text-slate-600">
                          {r.nombre_usuario || r.correo || '—'}
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex gap-2">
                            <button
                              type="button"
                              onClick={() => verDetalleRepresentante(r.id_usuario)}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-navy-900 hover:bg-slate-100"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              Representados
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setVinculos([
                                  {
                                    id_usuario_representante: String(r.id_usuario),
                                    id_parentesco: '1',
                                    es_contacto_principal: true,
                                  },
                                ]);
                                setTab('estudiantes');
                              }}
                              className="cursor-pointer rounded-lg bg-gold-100 px-2.5 py-1 text-xs font-bold text-gold-700 hover:bg-gold-500 hover:text-navy-950"
                            >
                              + Vincular Hijo
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* ════════════════════ TAB ESTUDIANTES ════════════════════ */}
      {tab === 'estudiantes' && (
        <div className="space-y-6">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <GraduationCap className="h-5 w-5 text-gold-600" />
                <h2 className="text-base font-bold text-navy-900">Registrar Nuevo Estudiante</h2>
              </div>
              {representantes.length === 0 && (
                <button
                  type="button"
                  onClick={() => setTab('representantes')}
                  className="cursor-pointer text-xs font-bold text-amber-700 underline"
                >
                  Primero registra un representante →
                </button>
              )}
            </div>

            <form onSubmit={handleCrearEstudiante} className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Cédula Escolar (única) *
                  </label>
                  <input
                    type="text"
                    placeholder="Ej. ESC-2026-001"
                    value={cedulaEscolar}
                    onChange={(e) => setCedulaEscolar(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm uppercase focus:border-navy-800 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Cédula Identidad (opcional)
                  </label>
                  <input
                    type="text"
                    placeholder="V-32000111"
                    value={cedulaIdentidad}
                    onChange={(e) => setCedulaIdentidad(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-navy-800 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Nombres *</label>
                  <input
                    type="text"
                    value={estNombres}
                    onChange={(e) => setEstNombres(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-navy-800 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Apellidos *
                  </label>
                  <input
                    type="text"
                    value={estApellidos}
                    onChange={(e) => setEstApellidos(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-navy-800 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Fecha de Nacimiento *
                  </label>
                  <input
                    type="date"
                    value={fechaNacimiento}
                    onChange={(e) => setFechaNacimiento(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-navy-800 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Sexo *</label>
                  <select
                    value={sexo}
                    onChange={(e) => setSexo(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-navy-800 focus:outline-none"
                  >
                    <option value="M">Masculino (M)</option>
                    <option value="F">Femenino (F)</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Dirección de habitación
                  </label>
                  <input
                    type="text"
                    placeholder="Av. Principal, Sector..."
                    value={direccion}
                    onChange={(e) => setDireccion(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-navy-800 focus:outline-none"
                  />
                </div>
              </div>

              {/* Vínculos con representantes */}
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold tracking-wide text-navy-900 uppercase">
                    Representantes Vinculados *
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      setVinculos((prev) => [
                        ...prev,
                        {
                          id_usuario_representante: '',
                          id_parentesco: '2',
                          es_contacto_principal: false,
                        },
                      ])
                    }
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-navy-900 shadow-2xs hover:bg-slate-100"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Agregar otro vínculo
                  </button>
                </div>

                {vinculos.map((v, idx) => (
                  <div key={idx} className="grid items-center gap-3 sm:grid-cols-12">
                    <div className="sm:col-span-5">
                      <select
                        value={v.id_usuario_representante}
                        onChange={(e) =>
                          actualizarVinculo(idx, 'id_usuario_representante', e.target.value)
                        }
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-navy-800 focus:outline-none"
                      >
                        <option value="">-- Seleccionar Representante --</option>
                        {representantes.map((r) => (
                          <option key={r.id_usuario} value={r.id_usuario}>
                            {r.cedula} — {r.nombres} {r.apellidos}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-3">
                      <select
                        value={v.id_parentesco}
                        onChange={(e) => actualizarVinculo(idx, 'id_parentesco', e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-navy-800 focus:outline-none"
                      >
                        {PARENTESCOS.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.nombre}
                          </option>
                        ))}
                      </select>
                    </div>

                    <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700 sm:col-span-3">
                      <input
                        type="checkbox"
                        checked={v.es_contacto_principal}
                        onChange={(e) =>
                          actualizarVinculo(idx, 'es_contacto_principal', e.target.checked)
                        }
                        className="h-4 w-4 accent-navy-900"
                      />
                      Contacto principal
                    </label>

                    <div className="text-right sm:col-span-1">
                      {vinculos.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setVinculos((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="cursor-pointer rounded-lg p-1.5 text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="submit"
                disabled={guardandoEst}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-navy-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-60"
              >
                <Plus className="h-4 w-4 text-gold-400" />
                {guardandoEst ? 'Registrando...' : 'Registrar Estudiante'}
              </button>
            </form>
          </section>

          {/* Listado y buscador de estudiantes */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <h2 className="text-base font-bold text-navy-900">Directorio de Estudiantes</h2>
              <div className="flex gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Cédula escolar o nombre..."
                    value={busqEst}
                    onChange={(e) => {
                      setBusqEst(e.target.value);
                      cargarEstudiantes(e.target.value);
                    }}
                    className="w-64 rounded-xl border border-slate-300 py-1.5 pr-3 pl-9 text-sm focus:border-navy-800 focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => cargarEstudiantes(busqEst)}
                  className="cursor-pointer rounded-xl border border-slate-200 p-2 text-navy-900 hover:bg-slate-50"
                >
                  <RefreshCw className={`h-4 w-4 ${cargandoEst ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>

            {cargandoEst ? (
              <div className="h-32 animate-pulse rounded-xl bg-slate-100" />
            ) : estudiantes.length === 0 ? (
              <p className="text-sm text-slate-500">No se encontraron estudiantes.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-bold text-slate-500 uppercase">
                      <th className="pb-3 pr-4">Cédula Escolar</th>
                      <th className="pb-3 pr-4">Nombres y Apellidos</th>
                      <th className="pb-3 pr-4">Sexo</th>
                      <th className="pb-3 pr-4">Fecha Nac.</th>
                      <th className="pb-3 text-right">Ficha</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {estudiantes.map((e) => (
                      <tr key={e.id_estudiante} className="hover:bg-slate-50/70">
                        <td className="py-3 pr-4 font-mono text-xs font-semibold text-navy-900">
                          {e.cedula_escolar}
                        </td>
                        <td className="py-3 pr-4 font-semibold text-slate-800">
                          {e.nombres} {e.apellidos}
                        </td>
                        <td className="py-3 pr-4">
                          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700">
                            {e.sexo}
                          </span>
                        </td>
                        <td className="py-3 pr-4 text-xs text-slate-600">
                          {e.fecha_nacimiento?.slice(0, 10)}
                        </td>
                        <td className="py-3 text-right">
                          <button
                            type="button"
                            onClick={() => verDetalleEstudiante(e.id_estudiante)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-navy-900 hover:bg-slate-100"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Ver Perfil
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Modal detalle Representante */}
      {repDetalle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/65 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between bg-navy-900 px-5 py-4 text-white">
              <h3 className="font-bold">
                Representados de {repDetalle.representante?.nombres}{' '}
                {repDetalle.representante?.apellidos}
              </h3>
              <button
                type="button"
                onClick={() => setRepDetalle(null)}
                className="cursor-pointer rounded-lg p-1 text-slate-300 hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-3 p-5">
              <p className="text-xs text-slate-500">
                Cédula: {repDetalle.representante?.cedula} · Teléfono:{' '}
                {repDetalle.representante?.telefono || 'N/A'}
              </p>
              {repDetalle.estudiantes?.length > 0 ? (
                <div className="space-y-2">
                  {repDetalle.estudiantes.map((e) => (
                    <div key={e.id_estudiante} className="rounded-xl border border-slate-200 p-3 text-sm">
                      <p className="font-bold text-navy-900">
                        {e.nombres} {e.apellidos}
                      </p>
                      <p className="text-xs text-slate-500">
                        {e.cedula_escolar} · Parentesco: {e.nombre_parentesco}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500">Sin estudiantes vinculados.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal detalle Estudiante */}
      {estDetalle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/65 p-4 backdrop-blur-xs">
          <div className="w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between bg-navy-900 px-5 py-4 text-white">
              <h3 className="font-bold">
                Ficha de {estDetalle.estudiante?.nombres} {estDetalle.estudiante?.apellidos}
              </h3>
              <button
                type="button"
                onClick={() => setEstDetalle(null)}
                className="cursor-pointer rounded-lg p-1 text-slate-300 hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="max-h-[75vh] space-y-4 overflow-y-auto p-5 text-sm">
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-xs">
                <p>
                  <strong>Cédula Escolar:</strong> {estDetalle.estudiante?.cedula_escolar}
                </p>
                <p>
                  <strong>Sexo:</strong> {estDetalle.estudiante?.sexo}
                </p>
                <p>
                  <strong>Nacimiento:</strong>{' '}
                  {estDetalle.estudiante?.fecha_nacimiento?.slice(0, 10)}
                </p>
                <p>
                  <strong>Dirección:</strong> {estDetalle.estudiante?.direccion || 'N/A'}
                </p>
              </div>

              <div>
                <h4 className="mb-2 text-xs font-bold text-slate-500 uppercase">
                  Representantes Vinculados
                </h4>
                {estDetalle.representantes?.map((r) => (
                  <div
                    key={r.id_estudiante_representante}
                    className="mb-1.5 rounded-xl border border-slate-200 p-2.5 text-xs"
                  >
                    <strong>
                      {r.nombres} {r.apellidos}
                    </strong>{' '}
                    ({r.nombre_parentesco}) · {r.cedula} · {r.telefono || 'Sin teléfono'}
                  </div>
                ))}
              </div>

              <div>
                <h4 className="mb-2 text-xs font-bold text-slate-500 uppercase">
                  Historial de Inscripciones
                </h4>
                {estDetalle.inscripciones?.length > 0 ? (
                  estDetalle.inscripciones.map((i) => (
                    <div
                      key={i.id_inscripcion}
                      className="mb-1.5 rounded-xl border border-slate-200 p-2.5 text-xs"
                    >
                      Ciclo <strong>{i.nombre_ciclo}</strong> — {i.nombre_grado} &quot;{i.letra}
                      &quot; ({i.nombre_turno}) · <strong>{i.estatus}</strong>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-500">Sin inscripciones registradas.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
