// src/controllers/representantes.controller.js
// Registro y consulta de representantes (nombres atómicos + MD5 crypto + ubicación vía id_parroquia)

const { pool } = require('../config/db');
const { md5Hash, parseNombresApellidos, validarYNormalizarUbicacion } = require('../utils/helpers');

/**
 * GET /api/representantes?cedula=&nombre=
 * Busca representantes por cédula o nombre/apellido, resolviendo su ubicación en cascada.
 */
async function listarRepresentantes(req, res) {
  try {
    const { cedula, nombre } = req.query;
    let sql = `
      SELECT u.id_usuario,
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
             u.telefono,
             u.id_parroquia,
             u.direccion_detalle,
             pr.parroquia,
             mn.id_municipio,
             mn.municipio,
             es.id_estado,
             es.estado,
             es.codigo_iso,
             u.activo,
             u.estatus,
             r.nombre_rol
        FROM usuarios u
        JOIN roles r ON r.id_rol = u.id_rol
   LEFT JOIN parroquias pr ON pr.id_parroquia = u.id_parroquia
   LEFT JOIN municipios mn ON mn.id_municipio = pr.id_municipio
   LEFT JOIN estados    es ON es.id_estado    = mn.id_estado
       WHERE r.nombre_rol = 'REPRESENTANTE' AND u.estatus = TRUE`;
    const params = [];

    if (cedula) {
      sql += ` AND u.cedula LIKE ?`;
      params.push(`%${cedula}%`);
    }
    if (nombre) {
      sql += ` AND CONCAT_WS(' ', u.primer_nombre, u.segundo_nombre, u.primer_apellido, u.segundo_apellido) LIKE ?`;
      params.push(`%${nombre}%`);
    }

    sql += ` ORDER BY u.primer_apellido ASC, u.primer_nombre ASC`;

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

    const [repRows] = await pool.execute(
      `SELECT u.id_usuario,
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
              u.telefono,
              u.id_parroquia,
              u.direccion_detalle,
              pr.parroquia,
              mn.id_municipio,
              mn.municipio,
              es.id_estado,
              es.estado,
              es.codigo_iso,
              u.activo,
              u.estatus
         FROM usuarios u
         JOIN roles r ON r.id_rol = u.id_rol
    LEFT JOIN parroquias pr ON pr.id_parroquia = u.id_parroquia
    LEFT JOIN municipios mn ON mn.id_municipio = pr.id_municipio
    LEFT JOIN estados    es ON es.id_estado    = mn.id_estado
        WHERE u.id_usuario = ? AND r.nombre_rol = 'REPRESENTANTE' AND u.estatus = TRUE`,
      [id]
    );

    if (repRows.length === 0) {
      return res.status(404).json({ mensaje: 'Representante no encontrado.' });
    }

    const [estudiantes] = await pool.execute(
      `SELECT e.id_estudiante,
              e.cedula_escolar,
              e.cedula_identidad,
              e.primer_nombre,
              e.segundo_nombre,
              e.primer_apellido,
              e.segundo_apellido,
              CONCAT_WS(' ', e.primer_nombre, e.segundo_nombre) AS nombres,
              CONCAT_WS(' ', e.primer_apellido, e.segundo_apellido) AS apellidos,
              CONCAT_WS(' ', e.primer_nombre, e.segundo_nombre, e.primer_apellido, e.segundo_apellido) AS nombre_completo,
              e.fecha_nacimiento,
              e.sexo,
              er.id_parentesco,
              p.nombre_parentesco,
              er.es_contacto_principal
         FROM estudiante_representante er
         JOIN estudiantes e ON e.id_estudiante = er.id_estudiante
         JOIN parentescos p ON p.id_parentesco = er.id_parentesco
        WHERE er.id_usuario_representante = ? AND er.estatus = TRUE AND e.estatus = TRUE
        ORDER BY e.primer_apellido ASC, e.primer_nombre ASC`,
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
 * Registra un representante con nombres atómicos y contraseña MD5 (crypto).
 */
async function crearRepresentante(req, res) {
  const conn = await pool.getConnection();
  try {
    const { cedula, telefono, correo, nombre_usuario, password } = req.body;
    const {
      primer_nombre, segundo_nombre, primer_apellido, segundo_apellido,
    } = parseNombresApellidos(req.body);

    if (!cedula || !primer_nombre || !primer_apellido || !password) {
      return res.status(400).json({
        mensaje: 'cedula, primer_nombre, primer_apellido y password son obligatorios.',
      });
    }

    const ubicacion = await validarYNormalizarUbicacion(conn, req.body);
    if (ubicacion.error) {
      return res.status(400).json({ mensaje: ubicacion.error });
    }

    await conn.beginTransaction();

    const [existente] = await conn.execute(
      `SELECT u.id_usuario, u.activo, u.estatus, r.nombre_rol
         FROM usuarios u
         JOIN roles r ON r.id_rol = u.id_rol
        WHERE u.cedula = ?
        LIMIT 1`,
      [String(cedula).trim()]
    );

    let idUsuario;
    let cuentaExistente = false;

    if (existente.length > 0) {
      const reg = existente[0];
      if (String(reg.nombre_rol || '').toUpperCase() !== 'REPRESENTANTE') {
        await conn.rollback();
        return res.status(400).json({
          mensaje: `La cédula ya pertenece a un usuario con rol ${reg.nombre_rol} y no puede registrarse como representante.`,
        });
      }
      if (!reg.activo || !reg.estatus) {
        await conn.rollback();
        return res.status(400).json({
          mensaje: 'La cuenta de representante con esta cédula está desactivada o dada de baja.',
        });
      }
      idUsuario = reg.id_usuario;
      cuentaExistente = true;
    } else {
      const [rolRows] = await conn.execute(
        `SELECT id_rol FROM roles WHERE nombre_rol = 'REPRESENTANTE' LIMIT 1`
      );
      const idRolRepresentante = rolRows[0].id_rol;
      const passwordHash = md5Hash(password);

      const [result] = await conn.execute(
        `INSERT INTO usuarios
           (id_rol, cedula, primer_nombre, segundo_nombre, primer_apellido, segundo_apellido,
            nombre_usuario, correo, password_hash, telefono, id_parroquia, direccion_detalle,
            activo, debe_cambiar_password, intentos_fallidos, creado_por, estatus)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, TRUE, TRUE, 0, ?, TRUE)`,
        [
          idRolRepresentante,
          String(cedula).trim(),
          primer_nombre,
          segundo_nombre,
          primer_apellido,
          segundo_apellido,
          nombre_usuario ? String(nombre_usuario).trim() : null,
          correo ? String(correo).trim() : null,
          passwordHash,
          telefono ? String(telefono).trim() : null,
          ubicacion.id_parroquia,
          ubicacion.direccion_detalle,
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
