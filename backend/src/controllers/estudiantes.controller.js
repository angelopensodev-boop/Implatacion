// src/controllers/estudiantes.controller.js
// Registro y consulta de estudiantes + vínculos con representantes

const { pool } = require('../config/db');

/**
 * GET /api/estudiantes?cedula_escolar=&nombre=&id_seccion=
 * Filtra por cédula escolar, nombre/apellido o sección (vía inscripciones).
 */
async function listarEstudiantes(req, res) {
  try {
    const { cedula_escolar, nombre, id_seccion } = req.query;

    let sql = `
      SELECT DISTINCT
             e.id_estudiante, e.cedula_escolar, e.cedula_identidad,
             e.nombres, e.apellidos, e.fecha_nacimiento, e.sexo
        FROM estudiantes e`;
    const params = [];

    if (id_seccion) {
      sql += `
        JOIN inscripciones i ON i.id_estudiante = e.id_estudiante
                            AND i.id_seccion = ?
                            AND i.estatus IN ('POR_CONFIRMAR', 'INSCRITO')`;
      params.push(id_seccion);
    }

    sql += ` WHERE 1=1`;

    if (cedula_escolar) {
      sql += ` AND e.cedula_escolar LIKE ?`;
      params.push(`%${cedula_escolar}%`);
    }
    if (nombre) {
      sql += ` AND (e.nombres LIKE ? OR e.apellidos LIKE ?)`;
      params.push(`%${nombre}%`, `%${nombre}%`);
    }

    sql += ` ORDER BY e.apellidos ASC, e.nombres ASC`;

    const [rows] = await pool.execute(sql, params);
    return res.json(rows);
  } catch (error) {
    console.error('Error en listarEstudiantes:', error.message);
    return res.status(500).json({ mensaje: 'Error interno del servidor.' });
  }
}

/**
 * GET /api/estudiantes/:id
 * Perfil del estudiante, representantes vinculados e historial de inscripciones.
 */
async function obtenerEstudiante(req, res) {
  try {
    const { id } = req.params;

    // Datos del estudiante
    const [estRows] = await pool.execute(
      `SELECT id_estudiante, cedula_escolar, cedula_identidad,
              nombres, apellidos, fecha_nacimiento, sexo, direccion, creado_en
         FROM estudiantes
        WHERE id_estudiante = ?`,
      [id]
    );

    if (estRows.length === 0) {
      return res.status(404).json({ mensaje: 'Estudiante no encontrado.' });
    }

    // Representantes vinculados
    const [representantes] = await pool.execute(
      `SELECT er.id_estudiante_representante,
              u.id_usuario, u.cedula, u.nombres, u.apellidos,
              u.telefono, u.correo,
              er.id_parentesco, p.nombre_parentesco,
              er.es_contacto_principal
         FROM estudiante_representante er
         JOIN usuarios u    ON u.id_usuario    = er.id_usuario_representante
         JOIN parentescos p ON p.id_parentesco = er.id_parentesco
        WHERE er.id_estudiante = ?
        ORDER BY er.es_contacto_principal DESC`,
      [id]
    );

    // Historial de inscripciones
    const [inscripciones] = await pool.execute(
      `SELECT i.id_inscripcion, i.id_ciclo, c.nombre AS nombre_ciclo,
              i.id_seccion, g.nombre AS nombre_grado, s.letra,
              t.nombre_turno, i.estatus,
              i.checklist_documentos, i.documentos_completos,
              i.fecha_inscripcion
         FROM inscripciones i
         JOIN ciclos_escolares c ON c.id_ciclo  = i.id_ciclo
         JOIN secciones s        ON s.id_seccion = i.id_seccion AND s.id_ciclo = i.id_ciclo
         JOIN grados g           ON g.id_grado   = s.id_grado  AND g.id_ciclo = s.id_ciclo
         JOIN turnos t           ON t.id_turno   = s.id_turno
        WHERE i.id_estudiante = ?
        ORDER BY i.fecha_inscripcion DESC`,
      [id]
    );

    return res.json({
      estudiante: estRows[0],
      representantes,
      inscripciones,
    });
  } catch (error) {
    console.error('Error en obtenerEstudiante:', error.message);
    return res.status(500).json({ mensaje: 'Error interno del servidor.' });
  }
}

/**
 * POST /api/estudiantes
 * Registra un estudiante y lo vincula con uno o más representantes.
 *
 * Body: {
 *   cedula_escolar, cedula_identidad?, nombres, apellidos,
 *   fecha_nacimiento, sexo ('M'|'F'), direccion?,
 *   representantes: [
 *     { id_usuario_representante, id_parentesco, es_contacto_principal? }
 *   ]
 * }
 */
async function crearEstudiante(req, res) {
  const conn = await pool.getConnection();
  try {
    const {
      cedula_escolar, cedula_identidad, nombres, apellidos,
      fecha_nacimiento, sexo, direccion,
      representantes,
    } = req.body;

    // Validaciones
    if (!cedula_escolar || !nombres || !apellidos || !fecha_nacimiento || !sexo) {
      return res.status(400).json({
        mensaje: 'cedula_escolar, nombres, apellidos, fecha_nacimiento y sexo son obligatorios.',
      });
    }

    if (!['M', 'F'].includes(sexo)) {
      return res.status(400).json({ mensaje: "sexo debe ser 'M' o 'F'." });
    }

    if (!representantes || !Array.isArray(representantes) || representantes.length === 0) {
      return res.status(400).json({
        mensaje: 'Debe incluir al menos un representante en el array "representantes".',
      });
    }

    await conn.beginTransaction();

    // Insertar estudiante
    const [result] = await conn.execute(
      `INSERT INTO estudiantes
         (cedula_escolar, cedula_identidad, nombres, apellidos,
          fecha_nacimiento, sexo, direccion)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        cedula_escolar,
        cedula_identidad || null,
        nombres,
        apellidos,
        fecha_nacimiento,
        sexo,
        direccion || null,
      ]
    );

    const idEstudiante = result.insertId;

    // Vincular con representantes en estudiante_representante
    for (const rep of representantes) {
      if (!rep.id_usuario_representante || !rep.id_parentesco) {
        await conn.rollback();
        conn.release();
        return res.status(400).json({
          mensaje: 'Cada representante necesita id_usuario_representante e id_parentesco.',
        });
      }

      await conn.execute(
        `INSERT INTO estudiante_representante
           (id_estudiante, id_usuario_representante, id_parentesco, es_contacto_principal)
         VALUES (?, ?, ?, ?)`,
        [
          idEstudiante,
          rep.id_usuario_representante,
          rep.id_parentesco,
          rep.es_contacto_principal ? true : false,
        ]
      );
    }

    await conn.commit();

    return res.status(201).json({
      mensaje: 'Estudiante registrado exitosamente.',
      id_estudiante: idEstudiante,
      representantes_vinculados: representantes.length,
    });
  } catch (error) {
    await conn.rollback();
    console.error('Error en crearEstudiante:', error.message);
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        mensaje: 'Ya existe un estudiante con esa cédula escolar o cédula de identidad.',
      });
    }
    return res.status(500).json({ mensaje: 'Error interno del servidor.' });
  } finally {
    conn.release();
  }
}

module.exports = { listarEstudiantes, obtenerEstudiante, crearEstudiante };
