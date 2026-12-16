// src/controllers/personal.controller.js
// Personal institucional + cuenta de usuario (nombres atómicos + MD5 crypto + ubicación vía id_parroquia)

const { pool } = require('../config/db');
const { md5Hash, parseNombresApellidos, validarYNormalizarUbicacion } = require('../utils/helpers');

/**
 * GET /api/personal?id_ciclo=N
 * Solo DIRECTOR. Lista personal institucional del ciclo (o del activo) con ubicación territorial.
 */
async function listarPersonal(req, res) {
  try {
    let idCiclo = req.query.id_ciclo;

    if (!idCiclo) {
      const [activo] = await pool.execute(
        `SELECT id_ciclo FROM ciclos_escolares WHERE activo = TRUE AND estatus = TRUE LIMIT 1`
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
              tp.nombre_tipo AS tipo_personal,
              p.cedula,
              p.primer_nombre,
              p.segundo_nombre,
              p.primer_apellido,
              p.segundo_apellido,
              CONCAT_WS(' ', p.primer_nombre, p.segundo_nombre) AS nombres,
              CONCAT_WS(' ', p.primer_apellido, p.segundo_apellido) AS apellidos,
              CONCAT_WS(' ', p.primer_nombre, p.segundo_nombre, p.primer_apellido, p.segundo_apellido) AS nombre_completo,
              p.cargo,
              p.telefono,
              p.id_parroquia,
              p.direccion_detalle,
              pr.parroquia,
              mn.id_municipio,
              mn.municipio,
              es.id_estado,
              es.estado,
              es.codigo_iso,
              p.activo,
              p.estatus,
              u.nombre_usuario,
              u.correo
         FROM personal_institucional p
         JOIN tipos_personal tp ON tp.id_tipo_personal = p.id_tipo_personal
    LEFT JOIN usuarios u       ON u.id_usuario        = p.id_usuario
    LEFT JOIN parroquias pr    ON pr.id_parroquia     = p.id_parroquia
    LEFT JOIN municipios mn    ON mn.id_municipio     = pr.id_municipio
    LEFT JOIN estados es       ON es.id_estado        = mn.id_estado
        WHERE p.id_ciclo = ? AND p.estatus = TRUE
        ORDER BY tp.nombre_tipo ASC, p.primer_apellido ASC, p.primer_nombre ASC`,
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
 * Solo DIRECTOR. Registra personal institucional con nombres atómicos y ubicación vía id_parroquia.
 * Si crear_usuario = true → crea cuenta en usuarios con hash MD5 (crypto).
 */
async function crearPersonal(req, res) {
  const conn = await pool.getConnection();
  try {
    const {
      id_tipo_personal, cedula, cargo, telefono,
      crear_usuario, nombre_usuario, correo, password, id_rol,
    } = req.body;

    const {
      primer_nombre, segundo_nombre, primer_apellido, segundo_apellido,
    } = parseNombresApellidos(req.body);

    if (!id_tipo_personal || !cedula || !primer_nombre || !primer_apellido || !cargo) {
      return res.status(400).json({
        mensaje: 'id_tipo_personal, cedula, primer_nombre, primer_apellido y cargo son obligatorios.',
      });
    }

    const ubicacion = await validarYNormalizarUbicacion(conn, req.body);
    if (ubicacion.error) {
      return res.status(400).json({ mensaje: ubicacion.error });
    }

    const [activo] = await conn.execute(
      `SELECT id_ciclo FROM ciclos_escolares WHERE activo = TRUE AND estatus = TRUE LIMIT 1`
    );
    if (activo.length === 0) {
      return res.status(404).json({ mensaje: 'No hay un ciclo escolar activo.' });
    }
    const idCiclo = activo[0].id_ciclo;

    await conn.beginTransaction();

    let idUsuario = null;

    if (crear_usuario) {
      if (!password) {
        await conn.rollback();
        return res.status(400).json({
          mensaje: 'password es obligatorio cuando crear_usuario = true.',
        });
      }

      const rolFinal = id_rol || 3; // 3 = DOCENTE por defecto
      const passwordHash = md5Hash(password);

      const [userResult] = await conn.execute(
        `INSERT INTO usuarios
           (id_rol, cedula, primer_nombre, segundo_nombre, primer_apellido, segundo_apellido,
            nombre_usuario, correo, password_hash, telefono, id_parroquia, direccion_detalle,
            activo, debe_cambiar_password, intentos_fallidos, creado_por, estatus)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, TRUE, TRUE, 0, ?, TRUE)`,
        [
          rolFinal,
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

      idUsuario = userResult.insertId;
    }

    const [result] = await conn.execute(
      `INSERT INTO personal_institucional
         (id_ciclo, id_usuario, id_tipo_personal, cedula,
          primer_nombre, segundo_nombre, primer_apellido, segundo_apellido,
          cargo, telefono, id_parroquia, direccion_detalle, activo, estatus)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, TRUE, TRUE)`,
      [
        idCiclo,
        idUsuario,
        id_tipo_personal,
        String(cedula).trim(),
        primer_nombre,
        segundo_nombre,
        primer_apellido,
        segundo_apellido,
        String(cargo).trim(),
        telefono ? String(telefono).trim() : null,
        ubicacion.id_parroquia,
        ubicacion.direccion_detalle,
      ]
    );

    await conn.commit();

    return res.status(201).json({
      mensaje: 'Personal registrado exitosamente.',
      id_personal: result.insertId,
      id_usuario: idUsuario,
      cuenta_creada: Boolean(crear_usuario),
    });
  } catch (error) {
    await conn.rollback();
    console.error('Error en crearPersonal:', error.message);
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        mensaje: 'Ya existe un registro con esa cédula, usuario o correo.',
      });
    }
    return res.status(500).json({ mensaje: 'Error interno del servidor.' });
  } finally {
    conn.release();
  }
}

module.exports = { listarPersonal, crearPersonal };
