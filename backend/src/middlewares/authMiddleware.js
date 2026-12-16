// src/middlewares/authMiddleware.js
// JWT verification + role-based access control

const jwt = require('jsonwebtoken');

/**
 * verificarToken
 * Valida el header Authorization: Bearer <token>.
 * Adjunta a req.usuario: { id_usuario, id_rol, nombre_rol, nombre_usuario }
 */
function verificarToken(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ mensaje: 'Token de acceso requerido.' });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.usuario = {
      id_usuario:     decoded.id_usuario,
      id_rol:         decoded.id_rol,
      nombre_rol:     decoded.nombre_rol,
      nombre_usuario: decoded.nombre_usuario,
    };
    next();
  } catch (error) {
    return res.status(401).json({ mensaje: 'Token inválido o expirado.' });
  }
}

/**
 * permitirRoles(...rolesPermitidos)
 * Verifica que req.usuario.nombre_rol esté dentro de los roles permitidos.
 * Devuelve 403 si no tiene permiso.
 * Uso: permitirRoles('DIRECTOR', 'SECRETARIA')
 */
function permitirRoles(...rolesPermitidos) {
  return (req, res, next) => {
    if (!req.usuario) {
      return res.status(401).json({ mensaje: 'No autenticado.' });
    }

    const rolActual = String(req.usuario.nombre_rol || '').toUpperCase();
    if (rolActual !== 'ADMIN' && !rolesPermitidos.includes(rolActual)) {
      return res.status(403).json({
        mensaje: 'Acceso denegado. No tiene permisos para esta acción.',
      });
    }

    next();
  };
}

module.exports = { verificarToken, permitirRoles };
