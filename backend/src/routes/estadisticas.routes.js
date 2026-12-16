// src/routes/estadisticas.routes.js

const { Router } = require('express');
const { verificarToken, permitirRoles } = require('../middlewares/authMiddleware');
const { obtenerResumen } = require('../controllers/estadisticas.controller');

const router = Router();

// GET /api/estadisticas/resumen – DIRECTOR y SECRETARIA
router.get('/resumen', verificarToken, permitirRoles('DIRECTOR', 'SECRETARIA'), obtenerResumen);

module.exports = router;
