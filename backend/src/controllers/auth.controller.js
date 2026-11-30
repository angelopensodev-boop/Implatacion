// src/controllers/auth.controller.js
// Autenticación: login con bcrypt + JWT

const bcrypt = require('bcryptjs');
const jwt    = require('jsonwebtoken');
const { pool } = require('../config/db');

async function login(req, res) {
  try {
    const { nombre_usuario, password } = req.body;

    // ── Validación de entrada ──
    if (!nombre_usuario || !password) {
      return res.status(400).json({
        mensaje: 'nombre_usuario y password son obligatorios.',
      });
    }

    // ── Buscar usuario + rol (respetando columnas de escuela.sql) ──
    const [rows] = await pool.execute(
      `SELECT u.id_usuario,
              u.id_rol,
              r.nombre_rol,
              u.cedula,
              u.nombres,
              u.apellidos,
              u.nombre_usuario,
              u.correo,
              u.password_hash,
              u.activo,
              u.debe_cambiar_password,
              u.intentos_fallidos,
              u.bloqueado_hasta
         FROM usuarios u
         JOIN roles r ON r.id_rol = u.id_rol
        WHERE u.nombre_usuario = ?
        LIMIT 1`,
      [nombre_usuario]
    );

    if (rows.length === 0) {
      return res.status(401).json({ mensaje: 'Credenciales inválidas.' });
    }

    const usuario = rows[0];

    // ── Cuenta inactiva ──
    if (!usuario.activo) {
      return res.status(403).json({ mensaje: 'La cuenta está desactivada.' });
    }

    // ── Cuenta bloqueada temporalmente ──
    if (usuario.bloqueado_hasta && new Date(usuario.bloqueado_hasta) > new Date()) {
      return res.status(403).json({
        mensaje: 'Cuenta bloqueada temporalmente. Intente más tarde.',
      });
    }

    // ── Verificar contraseña con bcrypt ──
    if (!usuario.password_hash) {
      return res.status(401).json({ mensaje: 'Credenciales inválidas.' });
    }

    const passwordValido = await bcrypt.compare(password, usuario.password_hash);

    if (!passwordValido) {
      // Incrementar intentos fallidos
      await pool.execute(
        `UPDATE usuarios
            SET intentos_fallidos = intentos_fallidos + 1
          WHERE id_usuario = ?`,
        [usuario.id_usuario]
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
      id_usuario:    usuario.id_usuario,
      id_rol:        usuario.id_rol,
      nombre_rol:    usuario.nombre_rol,
      nombre_usuario: usuario.nombre_usuario,
    };

    const token = jwt.sign(payload, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRES_IN || '8h',
    });

    return res.json({
      mensaje: 'Inicio de sesión exitoso.',
      token,
      usuario: {
        id_usuario:           usuario.id_usuario,
        nombres:              usuario.nombres,
        apellidos:            usuario.apellidos,
        nombre_usuario:       usuario.nombre_usuario,
        correo:               usuario.correo,
        id_rol:               usuario.id_rol,
        nombre_rol:           usuario.nombre_rol,
        debe_cambiar_password: usuario.debe_cambiar_password,
      },
    });
  } catch (error) {
    console.error('Error en login:', error.message);
    return res.status(500).json({ mensaje: 'Error interno del servidor.' });
  }
}

module.exports = { login };
