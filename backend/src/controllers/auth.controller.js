// src/controllers/auth.controller.js
// Autenticación: login con MD5 nativo (crypto) + JWT

const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');
const { md5Hash } = require('../utils/helpers');

async function login(req, res) {
  try {
    const { nombre_usuario, correo, identificador, password } = req.body;
    const loginId = (identificador || nombre_usuario || correo || '').trim();

    // ── Validación de entrada ──
    if (!loginId || !password) {
      return res.status(400).json({
        mensaje: 'Usuario/correo y contraseña son obligatorios.',
      });
    }

    // ── Buscar usuario + rol (por nombre_usuario, correo o cédula) ──
    const [rows] = await pool.execute(
      `SELECT u.id_usuario,
              u.id_rol,
              r.nombre_rol,
              u.cedula,
              u.primer_nombre,
              u.segundo_nombre,
              u.primer_apellido,
              u.segundo_apellido,
              CONCAT_WS(' ', u.primer_nombre, u.segundo_nombre) AS nombres,
              CONCAT_WS(' ', u.primer_apellido, u.segundo_apellido) AS apellidos,
              CONCAT_WS(' ', u.primer_nombre, u.segundo_nombre, u.primer_apellido, u.segundo_apellido) AS nombre_completo,
              u.nombre_usuario,
              u.correo,
              u.password_hash,
              u.activo,
              u.estatus,
              u.debe_cambiar_password,
              u.intentos_fallidos,
              u.bloqueado_hasta
         FROM usuarios u
         JOIN roles r ON r.id_rol = u.id_rol
        WHERE (u.nombre_usuario = ? OR u.correo = ? OR u.cedula = ?)
        LIMIT 1`,
      [loginId, loginId, loginId]
    );

    if (rows.length === 0) {
      return res.status(401).json({ mensaje: 'Credenciales inválidas.' });
    }

    const usuario = rows[0];

    // ── Cuenta inactiva o dada de baja ──
    if (!usuario.activo || !usuario.estatus) {
      return res.status(403).json({ mensaje: 'La cuenta está desactivada.' });
    }

    // ── Cuenta bloqueada temporalmente ──
    if (usuario.bloqueado_hasta && new Date(usuario.bloqueado_hasta) > new Date()) {
      return res.status(403).json({
        mensaje: 'Cuenta bloqueada temporalmente. Intente más tarde.',
      });
    }

    // ── Verificar contraseña con MD5 (módulo nativo crypto) ──
    if (!usuario.password_hash) {
      return res.status(401).json({ mensaje: 'Credenciales inválidas.' });
    }

    const hashIngresado = md5Hash(password);
    const passwordValido = hashIngresado === String(usuario.password_hash).toLowerCase();

    if (!passwordValido) {
      const bloqueoVencido = usuario.bloqueado_hasta && new Date(usuario.bloqueado_hasta) <= new Date();
      const intentosPrevios = bloqueoVencido ? 0 : Number(usuario.intentos_fallidos || 0);
      const nuevosIntentos = Math.min(intentosPrevios + 1, 65000);

      if (nuevosIntentos >= 5) {
        await pool.execute(
          `UPDATE usuarios
              SET intentos_fallidos = ?,
                  bloqueado_hasta   = DATE_ADD(NOW(), INTERVAL 15 MINUTE)
            WHERE id_usuario = ?`,
          [nuevosIntentos, usuario.id_usuario]
        );

        return res.status(403).json({
          mensaje: 'Cuenta bloqueada temporalmente por múltiples intentos fallidos. Intente en 15 minutos.',
        });
      }

      await pool.execute(
        `UPDATE usuarios
            SET intentos_fallidos = ?,
                bloqueado_hasta   = NULL
          WHERE id_usuario = ?`,
        [nuevosIntentos, usuario.id_usuario]
      );

      return res.status(401).json({ mensaje: 'Credenciales inválidas.' });
    }

    // ── Login exitoso: resetear intentos y registrar acceso ──
    await pool.execute(
      `UPDATE usuarios
          SET intentos_fallidos = 0,
              bloqueado_hasta   = NULL,
              ultimo_acceso     = NOW()
        WHERE id_usuario = ?`,
      [usuario.id_usuario]
    );

    // ── Generar token JWT ──
    const payload = {
      id_usuario:     usuario.id_usuario,
      id_rol:         usuario.id_rol,
      nombre_rol:     usuario.nombre_rol,
      nombre_usuario: usuario.nombre_usuario,
    };

    const token = jwt.sign(payload, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRES_IN || '8h',
    });

    return res.json({
      mensaje: 'Inicio de sesión exitoso.',
      token,
      usuario: {
        id_usuario:            usuario.id_usuario,
        primer_nombre:         usuario.primer_nombre,
        segundo_nombre:        usuario.segundo_nombre,
        primer_apellido:       usuario.primer_apellido,
        segundo_apellido:      usuario.segundo_apellido,
        nombres:               usuario.nombres,
        apellidos:             usuario.apellidos,
        nombre_completo:       usuario.nombre_completo,
        nombre_usuario:        usuario.nombre_usuario,
        correo:                usuario.correo,
        id_rol:                usuario.id_rol,
        nombre_rol:            usuario.nombre_rol,
        debe_cambiar_password: Boolean(usuario.debe_cambiar_password),
      },
    });
  } catch (error) {
    console.error('Error en login:', error.message);
    return res.status(500).json({ mensaje: 'Error interno del servidor.' });
  }
}

async function cambiarPassword(req, res) {
  try {
    const { password_actual, password_nueva } = req.body || {};

    if (typeof password_actual !== 'string' || typeof password_nueva !== 'string' || !password_actual || !password_nueva) {
      return res.status(400).json({
        mensaje: 'La contraseña actual y la nueva contraseña son obligatorias.',
      });
    }

    if (password_nueva.trim().length === 0 || password_nueva.length < 8) {
      return res.status(400).json({
        mensaje: 'La nueva contraseña debe tener al menos 8 caracteres y no puede estar formada solo por espacios.',
      });
    }

    if (password_nueva === password_actual) {
      return res.status(400).json({
        mensaje: 'La nueva contraseña debe ser diferente a la contraseña actual.',
      });
    }

    const [rows] = await pool.execute(
      `SELECT id_usuario, password_hash, activo, estatus
         FROM usuarios
        WHERE id_usuario = ?
        LIMIT 1`,
      [req.usuario.id_usuario]
    );

    if (rows.length === 0) {
      return res.status(404).json({ mensaje: 'Usuario no encontrado.' });
    }

    const usuario = rows[0];
    if (!usuario.activo || !usuario.estatus) {
      return res.status(403).json({ mensaje: 'La cuenta está desactivada.' });
    }

    const hashActual = md5Hash(password_actual);
    if (hashActual !== String(usuario.password_hash || '').toLowerCase()) {
      return res.status(400).json({ mensaje: 'La contraseña actual es incorrecta.' });
    }

    const nuevoHash = md5Hash(password_nueva);
    await pool.execute(
      `UPDATE usuarios
          SET password_hash         = ?,
              debe_cambiar_password = FALSE
        WHERE id_usuario = ?`,
      [nuevoHash, usuario.id_usuario]
    );

    return res.json({
      mensaje: 'Contraseña actualizada exitosamente.',
      debe_cambiar_password: false,
    });
  } catch (error) {
    console.error('Error en cambiarPassword:', error.message);
    return res.status(500).json({ mensaje: 'Error interno del servidor.' });
  }
}

module.exports = { login, cambiarPassword };
