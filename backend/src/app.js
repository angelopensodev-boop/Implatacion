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

const app = express();

// ── Middlewares globales ──
app.use(cors());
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

// ── Ruta raíz de verificación ──
app.get('/', (_req, res) => {
  res.json({ mensaje: 'API E.B.B. Maestro Feliciano Rodríguez – en línea 🟢' });
});

module.exports = app;
