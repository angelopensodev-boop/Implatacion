// src/routes/academico.routes.js

const { Router } = require('express');
const { verificarToken, permitirRoles } = require('../middlewares/authMiddleware');
const {
  listarGrados,
  crearGrado,
  listarSecciones,
  crearSeccion,
} = require('../controllers/academico.controller');

const router = Router();

// ── Grados ──
// GET  /api/grados  – autenticado
router.get('/grados',  verificarToken, listarGrados);
// POST /api/grados  – solo DIRECTOR
router.post('/grados', verificarToken, permitirRoles('DIRECTOR'), crearGrado);

// ── Secciones ──
// GET  /api/secciones  – DIRECTOR y SECRETARIA
router.get('/secciones',  verificarToken, permitirRoles('DIRECTOR', 'SECRETARIA'), listarSecciones);
// POST /api/secciones  – DIRECTOR y SECRETARIA
router.post('/secciones', verificarToken, permitirRoles('DIRECTOR', 'SECRETARIA'), crearSeccion);

module.exports = router;
