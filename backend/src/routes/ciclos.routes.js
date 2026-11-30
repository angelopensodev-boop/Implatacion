// src/routes/ciclos.routes.js

const { Router } = require('express');
const { verificarToken, permitirRoles } = require('../middlewares/authMiddleware');
const { listarCiclos, obtenerCicloActivo, crearCiclo } = require('../controllers/ciclos.controller');

const router = Router();

// GET  /api/ciclos        – autenticado
router.get('/',       verificarToken, listarCiclos);

// GET  /api/ciclos/activo – autenticado
router.get('/activo', verificarToken, obtenerCicloActivo);

// POST /api/ciclos        – solo DIRECTOR
router.post('/',      verificarToken, permitirRoles('DIRECTOR'), crearCiclo);

module.exports = router;
