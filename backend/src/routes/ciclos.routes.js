// src/routes/ciclos.routes.js

const { Router } = require('express');
const { verificarToken, permitirRoles } = require('../middlewares/authMiddleware');
const {
  listarCiclos,
  obtenerCicloActivo,
  crearCiclo,
  promoverCiclo,
  depurarPendientes,
} = require('../controllers/ciclos.controller');

const router = Router();

// GET    /api/ciclos                         – autenticado
router.get('/',       verificarToken, listarCiclos);

// GET    /api/ciclos/activo                  – autenticado
router.get('/activo', verificarToken, obtenerCicloActivo);

// POST   /api/ciclos                         – solo DIRECTOR
router.post('/',      verificarToken, permitirRoles('DIRECTOR'), crearCiclo);

// POST   /api/ciclos/:id/promover            – solo DIRECTOR
router.post('/:id/promover', verificarToken, permitirRoles('DIRECTOR'), promoverCiclo);

// DELETE /api/ciclos/:id/depurar-pendientes  – solo DIRECTOR
router.delete('/:id/depurar-pendientes', verificarToken, permitirRoles('DIRECTOR'), depurarPendientes);

module.exports = router;
