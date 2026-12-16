// src/routes/auth.routes.js

const { Router } = require('express');
const { verificarToken } = require('../middlewares/authMiddleware');
const { login, cambiarPassword } = require('../controllers/auth.controller');

const router = Router();

// POST /api/auth/login
router.post('/login', login);

// PATCH /api/auth/cambiar-password
router.patch('/cambiar-password', verificarToken, cambiarPassword);

module.exports = router;
