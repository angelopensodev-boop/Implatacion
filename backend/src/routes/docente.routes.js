// src/routes/docente.routes.js

const { Router } = require('express');
const { verificarToken, permitirRoles } = require('../middlewares/authMiddleware');
const {
  misSecciones,
  registrarNotas,
  notasPorSeccion,
  registrarNovedad,
} = require('../controllers/docente.controller');

const router = Router();

// GET  /api/docente/mis-secciones       – DOCENTE (y DIRECTOR para consulta)
router.get('/mis-secciones',    verificarToken, permitirRoles('DOCENTE', 'DIRECTOR'), misSecciones);

// POST /api/docente/notas               – solo DOCENTE
router.post('/notas',           verificarToken, permitirRoles('DOCENTE'), registrarNotas);

// GET  /api/docente/notas/:id_seccion   – DOCENTE (y DIRECTOR para consulta)
router.get('/notas/:id_seccion', verificarToken, permitirRoles('DOCENTE', 'DIRECTOR'), notasPorSeccion);

// POST /api/docente/novedades           – solo DOCENTE
router.post('/novedades',       verificarToken, permitirRoles('DOCENTE'), registrarNovedad);

module.exports = router;
