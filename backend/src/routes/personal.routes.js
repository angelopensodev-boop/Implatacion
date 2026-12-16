// src/routes/personal.routes.js

const { Router } = require('express');
const { verificarToken, permitirRoles } = require('../middlewares/authMiddleware');
const { listarPersonal, crearPersonal } = require('../controllers/personal.controller');

const router = Router();

// GET  /api/personal – solo DIRECTOR
router.get('/',  verificarToken, permitirRoles('DIRECTOR'), listarPersonal);

// POST /api/personal – solo DIRECTOR
router.post('/', verificarToken, permitirRoles('DIRECTOR'), crearPersonal);

module.exports = router;
