// src/routes/portalRepresentante.routes.js

const { Router } = require('express');
const { verificarToken, permitirRoles } = require('../middlewares/authMiddleware');
const {
  misRepresentados,
  boletinEstudiante,
} = require('../controllers/portalRepresentante.controller');

const router = Router();

// GET /api/mi-portal/representados                          – solo REPRESENTANTE
router.get('/representados',
  verificarToken, permitirRoles('REPRESENTANTE'), misRepresentados);

// GET /api/mi-portal/representados/:id_estudiante/boletin   – solo REPRESENTANTE
router.get('/representados/:id_estudiante/boletin',
  verificarToken, permitirRoles('REPRESENTANTE'), boletinEstudiante);

module.exports = router;
