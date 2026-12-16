// src/App.jsx
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute, PublicOnlyRoute } from './components/ProtectedRoute';
import DashboardLayout from './layouts/DashboardLayout';
import PortalPublico from './pages/PortalPublico';
import LoginPage from './pages/LoginPage';
import CambiarPasswordPage from './pages/CambiarPasswordPage';
import { AdminResumenView } from './pages/RoleDashboardHome';
import DirectorDashboardPage from './pages/director/DirectorDashboardPage';
import CiclosPage from './pages/director/CiclosPage';
import AcademicoPage from './pages/director/AcademicoPage';
import PersonalPage from './pages/director/PersonalPage';
import RespaldosPage from './pages/director/RespaldosPage';
import AlertasPage from './pages/shared/AlertasPage';
import RepresentantesEstudiantesPage from './pages/secretaria/RepresentantesEstudiantesPage';
import InscripcionesPage from './pages/secretaria/InscripcionesPage';
import SeccionesEmergenciaPage from './pages/secretaria/SeccionesEmergenciaPage';
import DocenteSeccionesPage from './pages/docente/DocenteSeccionesPage';
import DocenteNotasPage from './pages/docente/DocenteNotasPage';
import DocenteNovedadesPage from './pages/docente/DocenteNovedadesPage';
import RepresentanteMisHijosPage from './pages/representante/RepresentanteMisHijosPage';
import RepresentanteBoletinPage from './pages/representante/RepresentanteBoletinPage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Rutas públicas */}
          <Route path="/" element={<PortalPublico />} />
          <Route
            path="/login"
            element={
              <PublicOnlyRoute>
                <LoginPage />
              </PublicOnlyRoute>
            }
          />

          {/* Cambio obligatorio de contraseña (primer ingreso, fuera de DashboardLayout) */}
          <Route element={<ProtectedRoute soloCambioPassword />}>
            <Route path="/cambiar-password" element={<CambiarPasswordPage />} />
          </Route>

          {/* Panel DIRECTOR / ADMIN */}
          <Route element={<ProtectedRoute allowedRoles={['DIRECTOR', 'ADMIN']} />}>
            <Route path="/director" element={<DashboardLayout />}>
              <Route index element={<DirectorDashboardPage />} />
              <Route path="ciclos" element={<CiclosPage />} />
              <Route path="academico" element={<AcademicoPage />} />
              <Route path="personal" element={<PersonalPage />} />
              <Route
                path="representantes"
                element={<RepresentantesEstudiantesPage defaultTab="representantes" />}
              />
              <Route
                path="estudiantes"
                element={<RepresentantesEstudiantesPage defaultTab="estudiantes" />}
              />
              <Route path="inscripciones" element={<InscripcionesPage />} />
              <Route path="alertas" element={<AlertasPage />} />
              <Route path="respaldos" element={<RespaldosPage />} />
            </Route>
          </Route>

          {/* Panel SECRETARIA */}
          <Route element={<ProtectedRoute allowedRoles={['SECRETARIA', 'ADMIN']} />}>
            <Route path="/secretaria" element={<DashboardLayout />}>
              <Route index element={<AdminResumenView />} />
              <Route
                path="estudiantes"
                element={<RepresentantesEstudiantesPage defaultTab="estudiantes" />}
              />
              <Route
                path="representantes"
                element={<RepresentantesEstudiantesPage defaultTab="representantes" />}
              />
              <Route path="inscripciones" element={<InscripcionesPage />} />
              <Route path="secciones" element={<SeccionesEmergenciaPage />} />
              <Route path="academico" element={<Navigate to="/secretaria/secciones" replace />} />
              <Route path="alertas" element={<AlertasPage />} />
            </Route>
          </Route>

          {/* Panel DOCENTE */}
          <Route element={<ProtectedRoute allowedRoles={['DOCENTE', 'ADMIN']} />}>
            <Route path="/docente" element={<DashboardLayout />}>
              <Route index element={<DocenteSeccionesPage />} />
              <Route path="secciones" element={<DocenteSeccionesPage />} />
              <Route path="notas" element={<DocenteNotasPage />} />
              <Route path="novedades" element={<DocenteNovedadesPage />} />
            </Route>
          </Route>

          {/* Panel REPRESENTANTE */}
          <Route element={<ProtectedRoute allowedRoles={['REPRESENTANTE']} />}>
            <Route path="/representante" element={<DashboardLayout />}>
              <Route index element={<RepresentanteMisHijosPage />} />
              <Route path="boletin" element={<RepresentanteBoletinPage />} />
              <Route path="boletin/:id_estudiante" element={<RepresentanteBoletinPage />} />
            </Route>
          </Route>

          {/* Redirección por defecto */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
