// src/routes/portal.routes.js

const { Router } = require('express');
const { getPortal } = require('../controllers/portal.controller');

const router = Router();

// GET /api/portal  –  Ruta pública
router.get('/', getPortal);

module.exports = router;
