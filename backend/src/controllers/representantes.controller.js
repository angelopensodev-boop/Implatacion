// src/controllers/representantes.controller.js
// Registro y consulta de representantes (padres/tutores)

const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');

/**
 * GET /api/representantes?cedula=&nombre=
 * Busca representantes por cédula o nombre/apellido.
 */
async function listarRepresentantes(req, res) {
  try {
    const { cedula, nombre } = req.query;
    let sql = `
      SELECT u.id_usuario, u.cedula, u.nombres, u.apellidos,
             u.nombre_usuario, u.correo, u.telefono, u.activo,
             r.nombre_rol
        FROM usuarios u
        JOIN roles r ON r.id_rol = u.id_rol
       WHERE r.nombre_rol = 'REPRESENTANTE'`;
    const params = [];

    if (cedula) {
      sql += ` AND u.cedula LIKE ?`;
      params.push(`%${cedula}%`);
    }
    if (nombre) {
      sql += ` AND (u.nombres LIKE ? OR u.apellidos LIKE ?)`;
      params.push(`%${nombre}%`, `%${nombre}%`);
    }

    sql += ` ORDER BY u.apellidos ASC, u.nombres ASC`;

    const [rows] = await pool.execute(sql, params);
    return res.json(rows);
  } catch (error) {
    console.error('Error en listarRepresentantes:', error.message);
    return res.status(500).json({ mensaje: 'Error interno del servidor.' });
  }
}

/**
 * GET /api/representantes/:id
 * Devuelve datos del representante y sus estudiantes vinculados.
 */
async function obtenerRepresentante(req, res) {
  try {
    const { id } = req.params;

    // Datos del representante
    const [repRows] = await pool.execute(
      `SELECT u.id_usuario, u.cedula, u.nombres, u.apellidos,
              u.nombre_usuario, u.correo, u.telefono, u.activo
         FROM usuarios u
         JOIN roles r ON r.id_rol = u.id_rol
        WHERE u.id_usuario = ? AND r.nombre_rol = 'REPRESENTANTE'`,
      [id]
    );

    if (repRows.length === 0) {
      return res.status(404).json({ mensaje: 'Representante no encontrado.' });
    }

    // Estudiantes vinculados
    const [estudiantes] = await pool.execute(
      `SELECT e.id_estudiante, e.cedula_escolar, e.cedula_identidad,
              e.nombres, e.apellidos, e.fecha_nacimiento, e.sexo,
              er.id_parentesco, p.nombre_parentesco,
              er.es_contacto_principal
         FROM estudiante_representante er
         JOIN estudiantes e  ON e.id_estudiante  = er.id_estudiante
         JOIN parentescos p  ON p.id_parentesco  = er.id_parentesco
        WHERE er.id_usuario_representante = ?
        ORDER BY e.apellidos ASC`,
      [id]
    );

    return res.json({ representante: repRows[0], estudiantes });
  } catch (error) {
    console.error('Error en obtenerRepresentante:', error.message);
    return res.status(500).json({ mensaje: 'Error interno del servidor.' });
  }
}

/**
 * POST /api/representantes
 * Registra un representante. Dentro de una transacción, crea su cuenta
 * en usuarios con rol REPRESENTANTE y contraseña bcrypt (si no existe
 * ya por cédula).
 *
 * Body: { cedula, nombres, apellidos, telefono?, correo?,
 *         nombre_usuario?, password }
 */
async function crearRepresentante(req, res) {
  const conn = await pool.getConnection();
  try {
    const { cedula, nombres, apellidos, telefono, correo,
            nombre_usuario, password } = req.body;

    if (!cedula || !nombres || !apellidos || !password) {
      return res.status(400).json({
        mensaje: 'cedula, nombres, apellidos y password son obligatorios.',
      });
    }

    await conn.beginTransaction();

    // Verificar si ya existe un usuario con esa cédula
    const [existente] = await conn.execute(
      `SELECT id_usuario FROM usuarios WHERE cedula = ?`, [cedula]
    );

    let idUsuario;

    if (existente.length > 0) {
      // Ya existe → usamos ese id
      idUsuario = existente[0].id_usuario;
    } else {
      // Obtener id_rol de REPRESENTANTE
      const [rolRows] = await conn.execute(
        `SELECT id_rol FROM roles WHERE nombre_rol = 'REPRESENTANTE' LIMIT 1`
      );
      const idRolRepresentante = rolRows[0].id_rol;

      const passwordHash = await bcrypt.hash(password, 10);

      const [result] = await conn.execute(
        `INSERT INTO usuarios
           (id_rol, cedula, nombres, apellidos, nombre_usuario, correo,
            password_hash, telefono, activo, debe_cambiar_password,
            intentos_fallidos, creado_por)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, TRUE, TRUE, 0, ?)`,
        [
          idRolRepresentante,
          cedula,
          nombres,
          apellidos,
          nombre_usuario || null,
          correo || null,
          passwordHash,
          telefono || null,
          req.usuario.id_usuario,
        ]
      );
      idUsuario = result.insertId;
    }

    await conn.commit();

    return res.status(201).json({
      mensaje: 'Representante registrado exitosamente.',
      id_usuario: idUsuario,
      cuenta_existente: existente.length > 0,
    });
  } catch (error) {
    await conn.rollback();
    console.error('Error en crearRepresentante:', error.message);
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        mensaje: 'Ya existe un usuario con ese correo o nombre de usuario.',
      });
    }
    return res.status(500).json({ mensaje: 'Error interno del servidor.' });
  } finally {
    conn.release();
  }
}

module.exports = { listarRepresentantes, obtenerRepresentante, crearRepresentante };
