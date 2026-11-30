// src/routes/alertas.routes.js

const { Router } = require('express');
const { verificarToken, permitirRoles } = require('../middlewares/authMiddleware');
const { listarAlertas, atenderAlerta } = require('../controllers/alertas.controller');

const router = Router();

// GET   /api/alertas              – DIRECTOR y SECRETARIA
router.get('/',             verificarToken, permitirRoles('DIRECTOR', 'SECRETARIA'), listarAlertas);

// PATCH /api/alertas/:id/atender  – DIRECTOR y SECRETARIA
router.patch('/:id/atender', verificarToken, permitirRoles('DIRECTOR', 'SECRETARIA'), atenderAlerta);

module.exports = router;
