// src/routes/representantes.routes.js

const { Router } = require('express');
const { verificarToken, permitirRoles } = require('../middlewares/authMiddleware');
const {
  listarRepresentantes,
  obtenerRepresentante,
  crearRepresentante,
} = require('../controllers/representantes.controller');

const router = Router();

// GET  /api/representantes      – DIRECTOR y SECRETARIA
router.get('/',    verificarToken, permitirRoles('DIRECTOR', 'SECRETARIA'), listarRepresentantes);

// GET  /api/representantes/:id  – DIRECTOR y SECRETARIA
router.get('/:id', verificarToken, permitirRoles('DIRECTOR', 'SECRETARIA'), obtenerRepresentante);

// POST /api/representantes      – DIRECTOR y SECRETARIA
router.post('/',   verificarToken, permitirRoles('DIRECTOR', 'SECRETARIA'), crearRepresentante);

module.exports = router;
