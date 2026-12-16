// src/routes/estudiantes.routes.js

const { Router } = require('express');
const { verificarToken, permitirRoles } = require('../middlewares/authMiddleware');
const {
  listarEstudiantes,
  obtenerEstudiante,
  crearEstudiante,
} = require('../controllers/estudiantes.controller');

const router = Router();

// GET  /api/estudiantes      – DIRECTOR y SECRETARIA
router.get('/',    verificarToken, permitirRoles('DIRECTOR', 'SECRETARIA'), listarEstudiantes);

// GET  /api/estudiantes/:id  – DIRECTOR y SECRETARIA
router.get('/:id', verificarToken, permitirRoles('DIRECTOR', 'SECRETARIA'), obtenerEstudiante);

// POST /api/estudiantes      – DIRECTOR y SECRETARIA
router.post('/',   verificarToken, permitirRoles('DIRECTOR', 'SECRETARIA'), crearEstudiante);

module.exports = router;
