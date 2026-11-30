// src/controllers/personal.controller.js
// Personal institucional + creación de cuenta de usuario

const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');

/**
 * GET /api/personal?id_ciclo=N
 * Solo DIRECTOR. Lista personal institucional del ciclo (o del activo).
 */
async function listarPersonal(req, res) {
  try {
    let idCiclo = req.query.id_ciclo;

    if (!idCiclo) {
      const [activo] = await pool.execute(
        `SELECT id_ciclo FROM ciclos_escolares WHERE estado = 'ACTIVO' LIMIT 1`
      );
      if (activo.length === 0) {
        return res.status(404).json({ mensaje: 'No hay un ciclo escolar activo.' });
      }
      idCiclo = activo[0].id_ciclo;
    }

    const [rows] = await pool.execute(
      `SELECT p.id_personal,
              p.id_ciclo,
              p.id_usuario,
              p.id_tipo_personal,
              tp.nombre_tipo   AS tipo_personal,
              p.cedula,
              p.nombres,
              p.apellidos,
              p.cargo,
              p.telefono,
              p.activo,
              u.nombre_usuario
         FROM personal_institucional p
         JOIN tipos_personal tp ON tp.id_tipo_personal = p.id_tipo_personal
    LEFT JOIN usuarios u ON u.id_usuario = p.id_usuario
        WHERE p.id_ciclo = ?
        ORDER BY tp.nombre_tipo ASC, p.apellidos ASC`,
      [idCiclo]
    );

    return res.json({ id_ciclo: Number(idCiclo), personal: rows });
  } catch (error) {
    console.error('Error en listarPersonal:', error.message);
    return res.status(500).json({ mensaje: 'Error interno del servidor.' });
  }
}

/**
 * POST /api/personal
 * Solo DIRECTOR. Registra personal institucional.
 * Si crear_usuario = true → crea también una cuenta en usuarios con contraseña
 * encriptada con bcryptjs.
 *
 * Body: {
 *   id_tipo_personal, cedula, nombres, apellidos, cargo, telefono?,
 *   crear_usuario?:  boolean,
 *   nombre_usuario?: string,
 *   correo?:         string,
 *   password?:       string,    // solo si crear_usuario = true
 *   id_rol?:         number     // rol para la cuenta (default: según tipo_personal)
 * }
 */
async function crearPersonal(req, res) {
  const conn = await pool.getConnection();
  try {
    const {
      id_tipo_personal, cedula, nombres, apellidos, cargo, telefono,
      crear_usuario, nombre_usuario, correo, password, id_rol,
    } = req.body;

    // Validaciones
    if (!id_tipo_personal || !cedula || !nombres || !apellidos || !cargo) {
      return res.status(400).json({
        mensaje: 'id_tipo_personal, cedula, nombres, apellidos y cargo son obligatorios.',
      });
    }

    // Obtener ciclo activo
    const [activo] = await conn.execute(
      `SELECT id_ciclo FROM ciclos_escolares WHERE estado = 'ACTIVO' LIMIT 1`
    );
    if (activo.length === 0) {
      conn.release();
      return res.status(404).json({ mensaje: 'No hay un ciclo escolar activo.' });
    }
    const idCiclo = activo[0].id_ciclo;

    await conn.beginTransaction();

    let idUsuario = null;

    // Crear cuenta de usuario si se solicita
    if (crear_usuario) {
      if (!password) {
        await conn.rollback();
        conn.release();
        return res.status(400).json({
          mensaje: 'password es obligatorio cuando crear_usuario = true.',
        });
      }

      // Determinar rol: si no se envía, usar DOCENTE (id_rol = 3) por defecto
      const rolFinal = id_rol || 3;

      const passwordHash = await bcrypt.hash(password, 10);

      const [userResult] = await conn.execute(
        `INSERT INTO usuarios
           (id_rol, cedula, nombres, apellidos, nombre_usuario, correo,
            password_hash, telefono, activo, debe_cambiar_password,
            intentos_fallidos, creado_por)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, TRUE, TRUE, 0, ?)`,
        [
          rolFinal,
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

      idUsuario = userResult.insertId;
    }

    // Insertar en personal_institucional
    const [result] = await conn.execute(
      `INSERT INTO personal_institucional
         (id_ciclo, id_usuario, id_tipo_personal, cedula, nombres, apellidos,
          cargo, telefono, activo)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, TRUE)`,
      [
        idCiclo,
        idUsuario,
        id_tipo_personal,
        cedula,
        nombres,
        apellidos,
        cargo,
        telefono || null,
      ]
    );

    await conn.commit();

    return res.status(201).json({
      mensaje: 'Personal registrado exitosamente.',
      id_personal: result.insertId,
      id_usuario: idUsuario,
      cuenta_creada: !!crear_usuario,
    });
  } catch (error) {
    await conn.rollback();
    console.error('Error en crearPersonal:', error.message);
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        mensaje: 'Ya existe un registro con esa cédula en este ciclo o como usuario.',
      });
    }
    return res.status(500).json({ mensaje: 'Error interno del servidor.' });
  } finally {
    conn.release();
  }
}

module.exports = { listarPersonal, crearPersonal };
