// src/routes/inscripciones.routes.js

const { Router } = require('express');
const { verificarToken, permitirRoles } = require('../middlewares/authMiddleware');
const {
  listarInscripciones,
  crearInscripcion,
} = require('../controllers/inscripciones.controller');

const router = Router();

// GET  /api/inscripciones – DIRECTOR y SECRETARIA
router.get('/',  verificarToken, permitirRoles('DIRECTOR', 'SECRETARIA'), listarInscripciones);

// POST /api/inscripciones – DIRECTOR y SECRETARIA
router.post('/', verificarToken, permitirRoles('DIRECTOR', 'SECRETARIA'), crearInscripcion);

module.exports = router;
