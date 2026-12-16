// src/pages/LoginPage.jsx
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  FileCheck2,
  GraduationCap,
  Info,
  ShieldCheck,
  UserCheck,
  UserCog,
  Users,
} from 'lucide-react';
import LoginForm from '../components/LoginForm';

const PERFILES = [
  {
    rol: 'ADMIN',
    titulo: 'Administrador',
    descripcion: 'Control integral del sistema, Dirección, Secretaría y supervisión académica',
    Icono: UserCog,
    nota: 'Acceso administrativo global del sistema con control total sobre todos los módulos institucionales.',
  },
  {
    rol: 'DIRECTOR',
    titulo: 'Dirección',
    descripcion: 'Supervisión de matrícula, personal, ciclos y Google Drive',
    Icono: ShieldCheck,
    nota: 'Acceso administrativo principal del sistema y gestión de ciclos escolares.',
  },
  {
    rol: 'SECRETARIA',
    titulo: 'Secretaría',
    descripcion: 'Inscripciones, checklist de documentos y constancias',
    Icono: FileCheck2,
    nota: 'El acceso del personal docente y administrativo es creado y gestionado únicamente por Dirección.',
  },
  {
    rol: 'DOCENTE',
    titulo: 'Docente',
    descripcion: 'Consulta de lista de estudiantes y sección asignada',
    Icono: UserCheck,
    nota: 'El acceso del personal docente y administrativo es creado y gestionado únicamente por Dirección.',
  },
  {
    rol: 'REPRESENTANTE',
    titulo: 'Representante',
    descripcion: 'Consulta de hijos inscritos, notas, novedades y avisos',
    Icono: Users,
    nota: 'Las cuentas de padres y tutores son creadas presencialmente en Secretaría al momento de inscribir al estudiante.',
  },
];

export default function LoginPage() {
  const [rolSeleccionado, setRolSeleccionado] = useState('REPRESENTANTE');

  const perfilActivo = PERFILES.find((p) => p.rol === rolSeleccionado) || PERFILES[PERFILES.length - 1];
  const IconoActivo = perfilActivo.Icono;

  return (
    <div className="flex min-h-screen flex-col bg-slate-100 font-sans lg:flex-row">
      {/* Panel institucional izquierdo equilibrado en 3 zonas */}
      <aside className="relative flex flex-col justify-between overflow-hidden bg-gradient-to-br from-navy-950 via-navy-900 to-navy-800 px-5 py-5 text-white sm:px-8 sm:py-6 lg:w-5/12 lg:px-10 lg:py-8 xl:p-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage: 'radial-gradient(rgba(255,255,255,0.35) 1px, transparent 1px)',
            backgroundSize: '28px 28px',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-blue-500/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-blue-500/15 blur-3xl"
        />

        {/* Zona superior */}
        <div className="relative z-10 flex items-center justify-between gap-4">
          <Link
            to="/"
            className="-ml-2 inline-flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-semibold text-blue-200 transition hover:bg-white/10 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Volver al Portal Público
          </Link>
        </div>

        {/* Cabecera compacta móvil (< lg) */}
        <div className="relative z-10 mt-4 flex items-center gap-3.5 lg:hidden">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/20 bg-white/10 text-white backdrop-blur-sm">
            <GraduationCap className="h-6 w-6" />
          </div>
          <div>
            <p className="text-[11px] font-semibold tracking-wider text-blue-200 uppercase">
              Sistema de Gestión Escolar
            </p>
            <h1 className="text-lg font-extrabold tracking-tight text-white">
              E.B.B. Maestro Feliciano Rodríguez
            </h1>
          </div>
        </div>

        {/* Zona central (escritorio lg:) */}
        <div className="relative z-10 my-auto hidden py-6 lg:block">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/20 bg-white/10 text-white backdrop-blur-sm">
              <GraduationCap className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs font-semibold tracking-wider text-blue-200 uppercase">
                Sistema de Gestión Escolar
              </p>
              <h1 className="text-xl font-extrabold tracking-tight text-white">
                E.B.B. Maestro Feliciano Rodríguez
              </h1>
            </div>
          </div>

          <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-300">
            Selecciona tu perfil institucional e inicia sesión para acceder a tu módulo asignado.
          </p>

          <div className="mt-5 space-y-2" role="group" aria-label="Selector de perfil">
            {PERFILES.map(({ rol, titulo, descripcion, Icono }) => {
              const activo = rol === rolSeleccionado;

              return (
                <button
                  key={rol}
                  type="button"
                  onClick={() => setRolSeleccionado(rol)}
                  aria-pressed={activo}
                  className={`flex w-full cursor-pointer items-center gap-3.5 rounded-2xl border p-3 text-left transition ${
                    activo
                      ? 'border-blue-300/70 bg-white/15 shadow-md ring-1 ring-blue-300/40'
                      : 'border-white/10 bg-white/5 hover:bg-white/10'
                  }`}
                >
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition ${
                      activo ? 'bg-blue-500/30 text-white' : 'bg-white/10 text-blue-200'
                    }`}
                  >
                    <Icono className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-white">{titulo}</p>
                    <p className="truncate text-xs text-slate-300">{descripcion}</p>
                  </div>
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition ${
                      activo
                        ? 'border-blue-300 bg-blue-400/30 text-white'
                        : 'border-white/20 bg-transparent text-transparent'
                    }`}
                    aria-hidden="true"
                  >
                    <Check className="h-3 w-3" />
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Zona inferior (escritorio lg:) */}
        <div className="relative z-10 hidden items-center justify-between gap-4 border-t border-white/10 pt-4 text-xs text-slate-300 lg:flex">
          <span className="inline-flex items-center gap-1.5 font-semibold text-white">
            <ShieldCheck className="h-4 w-4 text-blue-300" />
            Acceso protegido por rol
          </span>
          <span className="text-[11px] text-slate-400">
            Parroquia Cuara · Municipio Jiménez, Edo. Lara
          </span>
        </div>
      </aside>

      {/* Panel derecho de formulario */}
      <main className="flex flex-1 flex-col items-center justify-center p-5 sm:p-10">
        <section
          aria-labelledby="login-titulo"
          className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-lg sm:p-8"
        >
          <div className="mb-5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-navy-900">
              <IconoActivo className="h-3.5 w-3.5 text-blue-700" />
              Perfil seleccionado: {perfilActivo.titulo}
            </span>

            <h2
              id="login-titulo"
              className="mt-3 text-2xl font-extrabold tracking-tight text-navy-950"
            >
              Iniciar Sesión
            </h2>
            <div className="mt-2.5 h-1 w-14 rounded-full bg-blue-700" />
            <p className="mt-3 text-sm text-slate-500">
              Ingresa tu usuario, correo electrónico o cédula institucional.
            </p>
          </div>

          {/* Selector compacto de rol en móvil (< lg) */}
          <div className="mb-5 lg:hidden">
            <p className="mb-2 text-xs font-semibold text-slate-600">Selecciona tu perfil</p>
            <div className="grid grid-cols-2 gap-2" role="group" aria-label="Selector de perfil móvil">
              {PERFILES.map(({ rol, titulo, Icono }) => {
                const activo = rol === rolSeleccionado;

                return (
                  <button
                    key={rol}
                    type="button"
                    onClick={() => setRolSeleccionado(rol)}
                    aria-pressed={activo}
                    className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                      rol === 'ADMIN' ? 'col-span-2 ' : ''
                    }${
                      activo
                        ? 'border-blue-700 bg-blue-50 text-navy-950 ring-1 ring-blue-700/20'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Icono
                      className={`h-4 w-4 shrink-0 ${activo ? 'text-blue-700' : 'text-slate-400'}`}
                    />
                    <span className="truncate">{titulo}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <LoginForm
            rolEsperado={rolSeleccionado}
            onCambiarRol={setRolSeleccionado}
          />

          <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-navy-800" />
            <p className="leading-relaxed">{perfilActivo.nota}</p>
          </div>
        </section>

        <p className="mt-5 flex items-center gap-1.5 text-center text-[11px] font-medium text-slate-500 lg:hidden">
          <ShieldCheck className="h-3.5 w-3.5 text-navy-800" />
          Acceso protegido por rol · Parroquia Cuara, Edo. Lara
        </p>
      </main>
    </div>
  );
}
