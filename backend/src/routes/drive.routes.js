// src/routes/drive.routes.js

const { Router } = require('express');
const jwt = require('jsonwebtoken');
const { verificarToken, permitirRoles } = require('../middlewares/authMiddleware');
const {
  obtenerAuthUrl,
  handleCallback,
  respaldarCiclo,
  listarRespaldos,
} = require('../controllers/drive.controller');

const router = Router();

/**
 * Permite autenticar el callback OAuth tanto por header Authorization: Bearer <token>
 * como mediante el JWT firmado en ?state=... generado en /auth-url.
 * En ambos casos exige rol DIRECTOR.
 */
function verificarDirectorEnCallback(req, res, next) {
  if (req.headers.authorization) {
    return verificarToken(req, res, () => permitirRoles('DIRECTOR')(req, res, next));
  }

  const stateToken = req.query.state;
  if (!stateToken) {
    return res.status(401).json({ mensaje: 'Token de acceso o parámetro state requerido.' });
  }

  try {
    const decoded = jwt.verify(stateToken, process.env.JWT_SECRET);
    if (!['DIRECTOR', 'ADMIN'].includes(String(decoded.nombre_rol || '').toUpperCase())) {
      return res.status(403).json({
        mensaje: 'Acceso denegado. No tiene permisos para esta acción.',
      });
    }
    req.usuario = decoded;
    return next();
  } catch {
    return res.status(401).json({ mensaje: 'Parámetro state inválido o expirado.' });
  }
}

// GET  /api/drive/auth-url   – solo DIRECTOR
router.get('/auth-url',  verificarToken, permitirRoles('DIRECTOR'), obtenerAuthUrl);

// GET  /api/drive/callback   – solo DIRECTOR (vía Bearer o state firmado)
router.get('/callback',  verificarDirectorEnCallback, handleCallback);

// POST /api/drive/respaldar  – solo DIRECTOR
router.post('/respaldar', verificarToken, permitirRoles('DIRECTOR'), respaldarCiclo);

// GET  /api/drive/respaldos  – solo DIRECTOR
router.get('/respaldos', verificarToken, permitirRoles('DIRECTOR'), listarRespaldos);

module.exports = router;
