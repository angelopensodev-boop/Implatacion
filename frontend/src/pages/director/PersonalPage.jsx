// src/pages/director/PersonalPage.jsx
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Eye,
  EyeOff,
  Filter,
  KeyRound,
  Mail,
  Phone,
  RefreshCw,
  Search,
  ShieldCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import api from '../../services/api';
import { FeedbackBanner } from '../../components/FeedbackToast';

const TIPOS_PERSONAL = [
  { id: '1', label: 'DIRECTIVO', rolDefault: '1' },
  { id: '2', label: 'DOCENTE', rolDefault: '3' },
  { id: '3', label: 'ADMINISTRATIVO', rolDefault: '2' },
  { id: '4', label: 'OBRERO', rolDefault: null },
];

const TIPO_BADGES = {
  DIRECTIVO: 'border-navy-900/20 bg-navy-900/10 text-navy-900',
  DOCENTE: 'border-blue-200 bg-blue-50 text-blue-800',
  ADMINISTRATIVO: 'border-slate-300 bg-slate-100 text-navy-900',
  OBRERO: 'border-slate-200 bg-slate-50 text-slate-600',
};

const DEMO_PERSONAL_INICIAL = [
  {
    id_personal: 1,
    cedula: 'V-14567890',
    nombres: 'Carlos Eduardo',
    apellidos: 'Mendoza López',
    tipo_personal: 'DIRECTIVO',
    cargo: 'Director del Plantel',
    telefono: '0414-5123456',
    id_usuario: 1,
    nombre_usuario: 'director.feliciano',
  },
  {
    id_personal: 2,
    cedula: 'V-18234567',
    nombres: 'María Alejandra',
    apellidos: 'González Pérez',
    tipo_personal: 'DOCENTE',
    cargo: 'Docente de Aula (1er Grado)',
    telefono: '0424-5678901',
    id_usuario: 10,
    nombre_usuario: 'mgonzalez',
  },
  {
    id_personal: 3,
    cedula: 'V-19345678',
    nombres: 'Ana Lucía',
    apellidos: 'Torrealba Silva',
    tipo_personal: 'ADMINISTRATIVO',
    cargo: 'Secretaria Escolar',
    telefono: '0412-5432109',
    id_usuario: 2,
    nombre_usuario: 'secretaria.feliciano',
  },
  {
    id_personal: 4,
    cedula: 'V-16789012',
    nombres: 'Pedro José',
    apellidos: 'Escalona',
    tipo_personal: 'OBRERO',
    cargo: 'Mantenimiento General',
    telefono: '0416-5987654',
    id_usuario: null,
    nombre_usuario: null,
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

export default function PersonalPage() {
  const demoPersonalRef = useRef(DEMO_PERSONAL_INICIAL);

  const [personal, setPersonal] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [feedback, setFeedback] = useState(null);

  // Filtros de la nómina
  const [filtroTexto, setFiltroTexto] = useState('');
  const [filtroTipo, setFiltroTipo] = useState('TODOS');

  // Formulario
  const [idTipoPersonal, setIdTipoPersonal] = useState('2'); // 2 = DOCENTE
  const [cedula, setCedula] = useState('');
  const [nombres, setNombres] = useState('');
  const [apellidos, setApellidos] = useState('');
  const [cargo, setCargo] = useState('');
  const [telefono, setTelefono] = useState('');

  const [crearUsuario, setCrearUsuario] = useState(true);
  const [nombreUsuario, setNombreUsuario] = useState('');
  const [correo, setCorreo] = useState('');
  const [password, setPassword] = useState('');
  const [mostrarPassword, setMostrarPassword] = useState(false);
  const [idRol, setIdRol] = useState('3'); // 3 = DOCENTE
  const [guardando, setGuardando] = useState(false);

  const cargarPersonal = useCallback(async (limpiarFeedback = false) => {
    if (limpiarFeedback) setFeedback(null);

    if (esModoDemo()) {
      setPersonal([...demoPersonalRef.current]);
      setCargando(false);
      return;
    }

    setCargando(true);
    try {
      const { data } = await api.get('/personal');
      setPersonal(extraerLista(data, 'personal'));
    } catch (err) {
      setFeedback({
        tipo: 'error',
        mensaje: err.response?.data?.mensaje || 'No se pudo cargar el listado de personal.',
      });
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarPersonal(false);

    function handleCicloActualizado() {
      cargarPersonal(false);
    }
    window.addEventListener('ciclo-actualizado', handleCicloActualizado);
    return () => window.removeEventListener('ciclo-actualizado', handleCicloActualizado);
  }, [cargarPersonal]);

  const personalFiltrado = useMemo(() => {
    return personal.filter((p) => {
      if (filtroTipo !== 'TODOS' && String(p.tipo_personal || '').toUpperCase() !== filtroTipo) {
        return false;
      }
      if (filtroTexto.trim()) {
        const q = filtroTexto.trim().toLowerCase();
        const ced = String(p.cedula || '').toLowerCase();
        const nombre = `${p.nombres || ''} ${p.apellidos || ''}`.toLowerCase();
        const cargoTxt = String(p.cargo || '').toLowerCase();
        const userTxt = String(p.nombre_usuario || '').toLowerCase();
        if (!ced.includes(q) && !nombre.includes(q) && !cargoTxt.includes(q) && !userTxt.includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [personal, filtroTipo, filtroTexto]);

  function handleCambioTipoPersonal(nuevoTipo) {
    setIdTipoPersonal(nuevoTipo);
    const config = TIPOS_PERSONAL.find((t) => t.id === nuevoTipo);
    if (config?.rolDefault) {
      setIdRol(config.rolDefault);
      setCrearUsuario(true);
    } else {
      setCrearUsuario(false);
    }
  }

  function limpiarFormulario() {
    setCedula('');
    setNombres('');
    setApellidos('');
    setCargo('');
    setTelefono('');
    setNombreUsuario('');
    setCorreo('');
    setPassword('');
    setMostrarPassword(false);
  }

  async function handleRegistrar(e) {
    e.preventDefault();
    if (!cedula.trim() || !nombres.trim() || !apellidos.trim() || !cargo.trim()) {
      setFeedback({
        tipo: 'error',
        mensaje: 'Cédula, nombres, apellidos y cargo son obligatorios.',
      });
      return;
    }

    if (crearUsuario) {
      if (!nombreUsuario.trim() && !correo.trim()) {
        setFeedback({
          tipo: 'error',
          mensaje:
            'Indica al menos un nombre de usuario o un correo electrónico para habilitar la cuenta de acceso.',
        });
        return;
      }
      if (!password || password.length < 6) {
        setFeedback({
          tipo: 'error',
          mensaje: 'La contraseña temporal debe tener al menos 6 caracteres.',
        });
        return;
      }
    }

    setGuardando(true);
    setFeedback(null);

    if (esModoDemo()) {
      const nuevoId =
        demoPersonalRef.current.reduce((max, item) => Math.max(max, item.id_personal), 0) + 1;
      const tipoLabel =
        TIPOS_PERSONAL.find((t) => t.id === idTipoPersonal)?.label || 'DOCENTE';

      demoPersonalRef.current = [
        {
          id_personal: nuevoId,
          cedula: cedula.trim().toUpperCase(),
          nombres: nombres.trim(),
          apellidos: apellidos.trim(),
          tipo_personal: tipoLabel,
          cargo: cargo.trim(),
          telefono: telefono.trim() || null,
          id_usuario: crearUsuario ? 100 + nuevoId : null,
          nombre_usuario: crearUsuario ? nombreUsuario.trim() || correo.trim() : null,
        },
        ...demoPersonalRef.current,
      ];

      setFeedback({
        tipo: 'exito',
        mensaje: crearUsuario
          ? 'Personal registrado y cuenta temporal creada exitosamente (modo demostración).'
          : 'Personal institucional registrado exitosamente (modo demostración).',
      });
      limpiarFormulario();
      await cargarPersonal(false);
      setGuardando(false);
      return;
    }

    try {
      const { data } = await api.post('/personal', {
        id_tipo_personal: Number(idTipoPersonal),
        cedula: cedula.trim(),
        nombres: nombres.trim(),
        apellidos: apellidos.trim(),
        cargo: cargo.trim(),
        telefono: telefono.trim() || null,
        crear_usuario: crearUsuario,
        nombre_usuario: crearUsuario ? nombreUsuario.trim() || null : null,
        correo: crearUsuario ? correo.trim() || null : null,
        password: crearUsuario ? password : null,
        id_rol: crearUsuario ? Number(idRol) : null,
      });

      setFeedback({
        tipo: 'exito',
        mensaje: data.cuenta_creada
          ? 'Personal registrado y cuenta de usuario creada exitosamente.'
          : 'Personal institucional registrado exitosamente.',
      });
      limpiarFormulario();
      await cargarPersonal(false);
    } catch (err) {
      setFeedback({
        tipo: 'error',
        mensaje: err.response?.data?.mensaje || 'No se pudo registrar el personal.',
      });
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Encabezado */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-navy-950 sm:text-2xl">
            Personal Institucional
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Registro de directivos, docentes, personal administrativo y obrero del ciclo activo.
          </p>
        </div>

        <button
          type="button"
          onClick={() => cargarPersonal(true)}
          disabled={cargando}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-navy-900 transition hover:bg-slate-50 disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${cargando ? 'animate-spin' : ''}`} />
          Actualizar
        </button>
      </div>

      <FeedbackBanner feedback={feedback} onClose={() => setFeedback(null)} />

      {/* Formulario registro */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="mb-5 flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy-900/10 text-navy-900">
            <UserPlus className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-base font-bold text-navy-950">Registrar Personal</h3>
            <p className="text-xs text-slate-500">
              Únicamente Dirección puede crear y autorizar cuentas del personal en el sistema.
            </p>
          </div>
        </div>

        <form onSubmit={handleRegistrar} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label
                htmlFor="pers-tipo"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Tipo de Personal *
              </label>
              <select
                id="pers-tipo"
                value={idTipoPersonal}
                onChange={(e) => handleCambioTipoPersonal(e.target.value)}
                disabled={guardando}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20 focus:outline-none disabled:bg-slate-100"
              >
                {TIPOS_PERSONAL.map((tipo) => (
                  <option key={tipo.id} value={tipo.id}>
                    {tipo.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="pers-cedula"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Cédula *
              </label>
              <input
                id="pers-cedula"
                type="text"
                required
                placeholder="V-18234567"
                value={cedula}
                onChange={(e) => setCedula(e.target.value)}
                disabled={guardando}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20 focus:outline-none disabled:bg-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="pers-cargo"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Cargo *
              </label>
              <input
                id="pers-cargo"
                type="text"
                required
                placeholder="Ej. Docente de Aula"
                value={cargo}
                onChange={(e) => setCargo(e.target.value)}
                disabled={guardando}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20 focus:outline-none disabled:bg-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="pers-nombres"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Nombres *
              </label>
              <input
                id="pers-nombres"
                type="text"
                required
                placeholder="Ej. María Alejandra"
                value={nombres}
                onChange={(e) => setNombres(e.target.value)}
                disabled={guardando}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20 focus:outline-none disabled:bg-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="pers-apellidos"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Apellidos *
              </label>
              <input
                id="pers-apellidos"
                type="text"
                required
                placeholder="Ej. González Pérez"
                value={apellidos}
                onChange={(e) => setApellidos(e.target.value)}
                disabled={guardando}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20 focus:outline-none disabled:bg-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="pers-telefono"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Teléfono
              </label>
              <div className="relative">
                <Phone className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="pers-telefono"
                  type="text"
                  placeholder="0414-0000000"
                  value={telefono}
                  onChange={(e) => setTelefono(e.target.value)}
                  disabled={guardando}
                  className="w-full rounded-xl border border-slate-300 bg-white py-2 pr-3.5 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20 focus:outline-none disabled:bg-slate-100"
                />
              </div>
            </div>
          </div>

          {/* Toggle de cuenta de acceso */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 sm:p-5">
            <label className="flex cursor-pointer items-center gap-2.5 text-sm font-bold text-navy-950">
              <input
                type="checkbox"
                checked={crearUsuario}
                onChange={(e) => setCrearUsuario(e.target.checked)}
                disabled={guardando}
                className="h-4 w-4 rounded accent-navy-900"
              />
              <KeyRound className="h-4 w-4 text-blue-700" />
              Habilitar cuenta de acceso al sistema
            </label>
            <p className="mt-1 pl-6 text-xs text-slate-500">
              Si activas esta opción, el trabajador recibirá credenciales provisionales y el sistema
              le solicitará actualizar su contraseña al ingresar por primera vez.
            </p>

            {crearUsuario && (
              <div className="mt-4 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label
                    htmlFor="pers-usuario"
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    Nombre de usuario
                  </label>
                  <input
                    id="pers-usuario"
                    type="text"
                    placeholder="Ej. jrodriguez"
                    value={nombreUsuario}
                    onChange={(e) => setNombreUsuario(e.target.value)}
                    disabled={guardando}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20 focus:outline-none disabled:bg-slate-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="pers-correo"
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    Correo electrónico
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="pers-correo"
                      type="email"
                      placeholder="correo@ebbfeliciano.edu.ve"
                      value={correo}
                      onChange={(e) => setCorreo(e.target.value)}
                      disabled={guardando}
                      className="w-full rounded-xl border border-slate-300 bg-white py-2 pr-3.5 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20 focus:outline-none disabled:bg-slate-100"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="pers-password"
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    Contraseña temporal *
                  </label>
                  <div className="relative">
                    <input
                      id="pers-password"
                      type={mostrarPassword ? 'text' : 'password'}
                      placeholder="Mín. 6 caracteres"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      disabled={guardando}
                      className="w-full rounded-xl border border-slate-300 bg-white py-2 pr-10 pl-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20 focus:outline-none disabled:bg-slate-100"
                    />
                    <button
                      type="button"
                      onClick={() => setMostrarPassword((prev) => !prev)}
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer rounded-md p-1 text-slate-400 transition hover:text-slate-600"
                      aria-label={mostrarPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                    >
                      {mostrarPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="pers-rol"
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    Rol en el sistema
                  </label>
                  <select
                    id="pers-rol"
                    value={idRol}
                    onChange={(e) => setIdRol(e.target.value)}
                    disabled={guardando}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20 focus:outline-none disabled:bg-slate-100"
                  >
                    <option value="1">DIRECTOR</option>
                    <option value="2">SECRETARIA</option>
                    <option value="3">DOCENTE</option>
                  </select>
                </div>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={guardando}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-navy-900 px-5 py-2.5 text-sm font-semibold text-white shadow-2xs transition hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <UserPlus className="h-4 w-4 text-blue-200" />
            {guardando ? 'Registrando...' : 'Registrar Personal'}
          </button>
        </form>
      </section>

      {/* Tabla de personal */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-200 px-6 py-4 lg:flex-row lg:items-center">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
              <Users className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-navy-950">
                Nómina Activa ({personalFiltrado.length})
              </h3>
              <p className="text-xs text-slate-500">
                Listado general del personal registrado y estado de sus cuentas de acceso.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                aria-label="Buscar personal por cédula, nombre o cargo"
                placeholder="Buscar cédula, nombre o cargo..."
                value={filtroTexto}
                onChange={(e) => setFiltroTexto(e.target.value)}
                className="rounded-xl border border-slate-300 bg-slate-50 py-1.5 pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:bg-white focus:ring-2 focus:ring-blue-700/20 focus:outline-none"
              />
            </div>

            <div className="relative flex items-center">
              <Filter className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-slate-400" />
              <select
                aria-label="Filtrar personal por tipo"
                value={filtroTipo}
                onChange={(e) => setFiltroTipo(e.target.value)}
                className="rounded-xl border border-slate-300 bg-slate-50 py-1.5 pr-7 pl-8 text-xs font-semibold text-navy-900 focus:border-blue-700 focus:bg-white focus:ring-2 focus:ring-blue-700/20 focus:outline-none"
              >
                <option value="TODOS">Todos los tipos</option>
                {TIPOS_PERSONAL.map((tipo) => (
                  <option key={tipo.id} value={tipo.label}>
                    {tipo.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {cargando ? (
          <div className="p-6">
            <div className="h-36 animate-pulse rounded-xl bg-slate-100" />
          </div>
        ) : personalFiltrado.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-semibold text-navy-950">No hay personal para mostrar</p>
            <p className="mt-1 text-xs text-slate-500">
              {personal.length === 0
                ? 'Registra el primer integrante usando el formulario superior.'
                : 'Prueba ajustando el buscador o el filtro por tipo de personal.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold tracking-wider text-slate-500 uppercase">
                  <th className="px-6 py-3.5">Cédula</th>
                  <th className="px-4 py-3.5">Nombres y Apellidos</th>
                  <th className="px-4 py-3.5">Tipo</th>
                  <th className="px-4 py-3.5">Cargo</th>
                  <th className="px-4 py-3.5">Teléfono</th>
                  <th className="px-6 py-3.5">Cuenta de Acceso</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {personalFiltrado.map((p) => {
                  const tipoUpper = String(p.tipo_personal || '').toUpperCase();
                  return (
                    <tr key={p.id_personal} className="transition hover:bg-slate-50/80">
                      <td className="px-6 py-3.5 font-mono text-xs font-semibold text-slate-700">
                        {p.cedula || '—'}
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-navy-950">
                        {p.nombres} {p.apellidos}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${TIPO_BADGES[tipoUpper] ||
                            'border-slate-200 bg-slate-100 text-slate-700'
                            }`}
                        >
                          {p.tipo_personal || 'Sin tipo'}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-slate-600">{p.cargo || '—'}</td>
                      <td className="px-4 py-3.5 text-xs text-slate-500">{p.telefono || '—'}</td>
                      <td className="px-6 py-3.5 text-xs">
                        {p.id_usuario ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-700">
                            <ShieldCheck className="h-3 w-3" />
                            {p.nombre_usuario || `ID #${p.id_usuario}`}
                          </span>
                        ) : (
                          <span className="inline-flex rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 font-medium text-slate-400">
                            Sin cuenta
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