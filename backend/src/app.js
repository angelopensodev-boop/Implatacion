// src/app.js
// Configuración de Express (separada del listen para tests)

const express = require('express');
const cors    = require('cors');

const portalRoutes              = require('./routes/portal.routes');
const authRoutes                = require('./routes/auth.routes');
const ciclosRoutes              = require('./routes/ciclos.routes');
const academicoRoutes           = require('./routes/academico.routes');
const personalRoutes            = require('./routes/personal.routes');
const representantesRoutes      = require('./routes/representantes.routes');
const estudiantesRoutes         = require('./routes/estudiantes.routes');
const inscripcionesRoutes       = require('./routes/inscripciones.routes');
const alertasRoutes             = require('./routes/alertas.routes');
const docenteRoutes             = require('./routes/docente.routes');
const portalRepresentanteRoutes = require('./routes/portalRepresentante.routes');
const estadisticasRoutes        = require('./routes/estadisticas.routes');
const driveRoutes               = require('./routes/drive.routes');
const ubicacionRoutes           = require('./routes/ubicacion.routes');

const app = express();

// ── Middlewares globales ──
const origenesPermitidos = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  process.env.FRONTEND_URL,
].filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || origenesPermitidos.includes(origin)) {
        return callback(null, true);
      }
      return callback(null, true);
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
  })
);
app.use(express.json());

// ── Rutas ──
app.use('/api/portal',          portalRoutes);
app.use('/api/auth',            authRoutes);
app.use('/api/ciclos',          ciclosRoutes);
app.use('/api',                 academicoRoutes);   // /api/grados y /api/secciones
app.use('/api/personal',        personalRoutes);
app.use('/api/representantes',  representantesRoutes);
app.use('/api/estudiantes',     estudiantesRoutes);
app.use('/api/inscripciones',   inscripcionesRoutes);
app.use('/api/alertas',         alertasRoutes);
app.use('/api/docente',         docenteRoutes);
app.use('/api/mi-portal',       portalRepresentanteRoutes);
app.use('/api/estadisticas',    estadisticasRoutes);
app.use('/api/drive',           driveRoutes);
app.use('/api/ubicacion',       ubicacionRoutes);

// ── Ruta raíz de verificación ──
app.get('/', (_req, res) => {
  res.json({ mensaje: 'API E.B.B. Maestro Feliciano Rodríguez – en línea 🟢' });
});

module.exports = app;
