// src/pages/docente/DocenteSeccionesPage.jsx
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  CalendarClock,
  FileSpreadsheet,
  MessageSquarePlus,
  RefreshCw,
  Search,
  Users,
} from 'lucide-react';
import api from '../../services/api';
import { FeedbackBanner } from '../../components/FeedbackToast';

const DEMO_SECCIONES_DOCENTE = [
  {
    id_seccion: 1,
    nombre_grado: '1er Grado',
    letra: 'A',
    nombre_turno: 'MAÑANA',
    cargo: 'Docente de Aula',
    cupo_maximo: 30,
    horarios_json: {
      Lunes: '7:30 a.m. - 12:00 m. · Lenguaje y Matemática',
      Martes: '7:30 a.m. - 12:00 m. · Ciencias Naturales',
      Miércoles: '7:30 a.m. - 12:00 m. · Educación Física y Cultura',
      Jueves: '7:30 a.m. - 12:00 m. · Identidad y Ciudadanía',
      Viernes: '7:30 a.m. - 12:00 m. · Lectura y Proyecto de Aula',
    },
    estudiantes: [
      {
        id_inscripcion: 11,
        cedula_escolar: '11912345678',
        apellidos: 'Rojas Silva',
        nombres: 'Mateo Alejandro',
        sexo: 'M',
        fecha_nacimiento: '2019-04-12',
        estatus: 'INSCRITO',
      },
      {
        id_inscripcion: 12,
        cedula_escolar: '11923456789',
        apellidos: 'Pérez Mendoza',
        nombres: 'Sofía Valentina',
        sexo: 'F',
        fecha_nacimiento: '2019-07-25',
        estatus: 'INSCRITO',
      },
      {
        id_inscripcion: 13,
        cedula_escolar: '11934567890',
        apellidos: 'Giménez Escalona',
        nombres: 'Diego Andrés',
        sexo: 'M',
        fecha_nacimiento: '2019-02-08',
        estatus: 'POR_CONFIRMAR',
      },
    ],
  },
  {
    id_seccion: 2,
    nombre_grado: '1er Grado',
    letra: 'B',
    nombre_turno: 'TARDE',
    cargo: 'Docente de Aula',
    cupo_maximo: 30,
    horarios_json: [
      { dia: 'Lunes a Viernes', hora: '1:00 p.m. - 5:30 p.m.', materia: 'Jornada Integral' },
    ],
    estudiantes: [
      {
        id_inscripcion: 21,
        cedula_escolar: '12045678901',
        apellidos: 'Alvarado Torres',
        nombres: 'Camila Victoria',
        sexo: 'F',
        fecha_nacimiento: '2020-01-19',
        estatus: 'INSCRITO',
      },
    ],
  },
];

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

function esModoDemo() {
  const tokenActual = localStorage.getItem('token') || '';
  return import.meta.env.DEV && tokenActual.startsWith('preview.');
}

function extraerLista(data, clave) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.[clave])) return data[clave];
  return [];
}

function parseHorario(raw) {
  if (!raw) return null;
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw);
    } catch {
      return raw;
    }
  }
  return raw;
}

function formatearFechaCorta(valor) {
  if (!valor) return '—';
  return String(valor).slice(0, 10);
}

function HorarioBadge({ horariosJson }) {
  const horario = parseHorario(horariosJson);

  if (
    !horario ||
    (Array.isArray(horario) && horario.length === 0) ||
    (typeof horario === 'object' && !Array.isArray(horario) && Object.keys(horario).length === 0)
  ) {
    return <span className="text-xs font-medium text-slate-400">Horario pendiente por asignar</span>;
  }

  if (typeof horario === 'string') {
    return (
      <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700">
        {horario}
      </span>
    );
  }

  if (Array.isArray(horario)) {
    return (
      <div className="flex flex-wrap gap-1.5">
        {horario.map((item, idx) => (
          <span
            key={idx}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700"
          >
            {typeof item === 'object' && item !== null
              ? [item.dia, item.hora, item.materia].filter(Boolean).join(' · ')
              : String(item)}
          </span>
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap gap-1.5">
      {Object.entries(horario).map(([dia, detalle]) => (
        <span
          key={dia}
          className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700"
        >
          <strong className="capitalize text-navy-900">{dia}:</strong>{' '}
          {typeof detalle === 'object' && detalle !== null
            ? Object.values(detalle).filter(Boolean).join(' · ')
            : String(detalle)}
        </span>
      ))}
    </div>
  );
}

export default function DocenteSeccionesPage() {
  const [secciones, setSecciones] = useState([]);
  const [busquedaPorSeccion, setBusquedaPorSeccion] = useState({});
  const [cargando, setCargando] = useState(true);
  const [feedback, setFeedback] = useState(null);

  const cargarSecciones = useCallback(async (limpiarFeedback = true) => {
    if (limpiarFeedback) setFeedback(null);

    if (esModoDemo()) {
      setSecciones(DEMO_SECCIONES_DOCENTE);
      setCargando(false);
      return;
    }

    setCargando(true);
    try {
      const { data } = await api.get('/docente/mis-secciones');
      setSecciones(extraerLista(data, 'secciones'));
    } catch (err) {
      setFeedback({
        tipo: 'error',
        mensaje: err.response?.data?.mensaje || 'No se pudieron cargar tus secciones asignadas.',
      });
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarSecciones(true);

    function handleCicloActualizado() {
      cargarSecciones(false);
    }
    window.addEventListener('ciclo-actualizado', handleCicloActualizado);
    return () => window.removeEventListener('ciclo-actualizado', handleCicloActualizado);
  }, [cargarSecciones]);

  return (
    <div className="space-y-6">
      {/* Encabezado */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-navy-950 sm:text-2xl">
            Mis Secciones y Nómina
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Salones asignados en el ciclo escolar activo, horarios y listado oficial de estudiantes.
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

      {cargando ? (
        <div className="space-y-4">
          {[0, 1].map((i) => (
            <div
              key={i}
              className="h-52 animate-pulse rounded-2xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      ) : secciones.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
            <BookOpen className="h-6 w-6" />
          </div>
          <p className="mt-3 text-sm font-bold text-navy-950">Sin secciones asignadas</p>
          <p className="mt-1 text-xs text-slate-500">
            Dirección aún no te ha asignado una sección en el ciclo escolar activo.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {secciones.map((sec) => {
            const listaEstudiantes = Array.isArray(sec.estudiantes) ? sec.estudiantes : [];
            const totalM = listaEstudiantes.filter((e) => e.sexo === 'M').length;
            const totalF = listaEstudiantes.filter((e) => e.sexo === 'F').length;
            const filtro = (busquedaPorSeccion[sec.id_seccion] || '').trim().toLowerCase();

            const estudiantesFiltrados = filtro
              ? listaEstudiantes.filter((est) => {
                const cedula = String(est.cedula_escolar || '').toLowerCase();
                const nombre = `${est.apellidos || ''} ${est.nombres || ''}`.toLowerCase();
                return cedula.includes(filtro) || nombre.includes(filtro);
              })
              : listaEstudiantes;

            return (
              <section
                key={sec.id_seccion}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs"
              >
                {/* Cabecera de la sección */}
                <div className="flex flex-col justify-between gap-4 border-b border-slate-200 bg-slate-50/80 px-6 py-4 sm:flex-row sm:items-center">
                  <div className="flex items-center gap-3.5">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-navy-900 text-white">
                      <BookOpen className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-lg font-extrabold text-navy-950">{sec.nombre_grado}</h3>
                        <span className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-navy-900">
                          Sección {sec.letra}
                        </span>
                        <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                          Turno {sec.nombre_turno}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        {sec.cargo || 'Docente de Aula'} · Matrícula:{' '}
                        <strong className="text-navy-900">{listaEstudiantes.length}</strong> /{' '}
                        {sec.cupo_maximo ?? 0}{' '}
                        <span className="text-slate-400">
                          (M: {totalM} · F: {totalF})
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Link
                      to={`/docente/notas?seccion=${sec.id_seccion}`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-navy-900 px-3.5 py-2 text-xs font-semibold text-white shadow-2xs transition hover:bg-navy-800"
                    >
                      <FileSpreadsheet className="h-3.5 w-3.5 text-blue-200" />
                      Cargar Notas
                    </Link>
                    <Link
                      to={`/docente/novedades?seccion=${sec.id_seccion}`}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-navy-900 transition hover:border-navy-900 hover:bg-slate-50"
                    >
                      <MessageSquarePlus className="h-3.5 w-3.5 text-blue-700" />
                      Reportar Novedad
                    </Link>
                  </div>
                </div>

                {/* Horario */}
                <div className="border-b border-slate-100 px-6 py-3.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wider text-slate-600 uppercase">
                      <CalendarClock className="h-4 w-4 text-blue-700" />
                      Horario:
                    </span>
                    <HorarioBadge horariosJson={sec.horarios_json} />
                  </div>
                </div>

                {/* Nómina de estudiantes */}
                <div className="p-6">
                  <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <h4 className="flex items-center gap-2 text-xs font-bold tracking-wider text-slate-600 uppercase">
                      <Users className="h-4 w-4 text-navy-800" />
                      Nómina de Estudiantes ({estudiantesFiltrados.length}
                      {filtro ? ` de ${listaEstudiantes.length}` : ''})
                    </h4>

                    {listaEstudiantes.length > 0 && (
                      <div className="relative w-full sm:w-64">
                        <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          aria-label={`Buscar estudiante en ${sec.nombre_grado} Sección ${sec.letra}`}
                          placeholder="Buscar por nombre o cédula..."
                          value={busquedaPorSeccion[sec.id_seccion] || ''}
                          onChange={(e) =>
                            setBusquedaPorSeccion((prev) => ({
                              ...prev,
                              [sec.id_seccion]: e.target.value,
                            }))
                          }
                          className="w-full rounded-xl border border-slate-300 bg-slate-50 py-1.5 pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:bg-white focus:ring-2 focus:ring-blue-700/20 focus:outline-none"
                        />
                      </div>
                    )}
                  </div>

                  {listaEstudiantes.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-500">
                      Aún no hay estudiantes inscritos en esta sección.
                    </div>
                  ) : estudiantesFiltrados.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500">
                      No se encontraron estudiantes que coincidan con &quot;{filtro}&quot;.
                    </div>
                  ) : (
                    <div className="overflow-x-auto rounded-xl border border-slate-200">
                      <table className="w-full text-left text-sm">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold tracking-wider text-slate-500 uppercase">
                            <th className="px-4 py-3">#</th>
                            <th className="px-4 py-3">Cédula Escolar</th>
                            <th className="px-4 py-3">Apellidos y Nombres</th>
                            <th className="px-4 py-3">Sexo</th>
                            <th className="px-4 py-3">Nacimiento</th>
                            <th className="px-4 py-3">Estatus</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 bg-white">
                          {estudiantesFiltrados.map((est, index) => {
                            const estatusInfo = ESTATUS_CONFIG[est.estatus] || {
                              label: est.estatus || 'Sin estatus',
                              badgeClass: 'border-slate-200 bg-slate-100 text-slate-700',
                            };

                            return (
                              <tr
                                key={est.id_inscripcion ?? est.id_estudiante ?? index}
                                className="transition hover:bg-slate-50/80"
                              >
                                <td className="px-4 py-3 text-xs font-semibold text-slate-400">
                                  {index + 1}
                                </td>
                                <td className="px-4 py-3 font-mono text-xs font-semibold text-navy-900">
                                  {est.cedula_escolar || '—'}
                                </td>
                                <td className="px-4 py-3 font-semibold text-navy-950">
                                  {est.apellidos}, {est.nombres}
                                </td>
                                <td className="px-4 py-3">
                                  <span
                                    className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-bold ${est.sexo === 'F'
                                        ? 'border-blue-200 bg-blue-50 text-blue-800'
                                        : 'border-slate-200 bg-slate-100 text-navy-900'
                                      }`}
                                  >
                                    {est.sexo || '—'}
                                  </span>
                                </td>
                                <td className="px-4 py-3 text-xs text-slate-600">
                                  {formatearFechaCorta(est.fecha_nacimiento)}
                                </td>
                                <td className="px-4 py-3">
                                  <span
                                    className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${estatusInfo.badgeClass}`}
                                  >
                                    {estatusInfo.label}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}