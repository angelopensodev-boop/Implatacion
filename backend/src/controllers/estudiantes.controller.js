// src/controllers/estudiantes.controller.js
// Registro y consulta de estudiantes con nombres atómicos, ubicación vía id_parroquia y vínculos

const { pool } = require('../config/db');
const { parseNombresApellidos, validarYNormalizarUbicacion } = require('../utils/helpers');

/**
 * GET /api/estudiantes?cedula_escolar=&nombre=&id_seccion=
 * Filtra por cédula escolar, nombre/apellido o sección (vía inscripciones).
 */
async function listarEstudiantes(req, res) {
  try {
    const { cedula_escolar, nombre, id_seccion } = req.query;

    let sql = `
      SELECT DISTINCT
             e.id_estudiante,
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
             e.id_parroquia,
             e.direccion_detalle,
             NULLIF(
               CONCAT_WS(', ',
                 NULLIF(TRIM(e.direccion_detalle), ''),
                 pr.parroquia,
                 mn.municipio,
                 es.estado
               ),
               ''
             ) AS direccion,
             pr.parroquia,
             mn.id_municipio,
             mn.municipio,
             es.id_estado,
             es.estado,
             es.codigo_iso,
             e.estatus
        FROM estudiantes e
   LEFT JOIN parroquias pr ON pr.id_parroquia = e.id_parroquia
   LEFT JOIN municipios mn ON mn.id_municipio = pr.id_municipio
   LEFT JOIN estados    es ON es.id_estado    = mn.id_estado`;
    const params = [];

    if (id_seccion) {
      sql += `
        JOIN inscripciones i ON i.id_estudiante = e.id_estudiante
                            AND i.id_seccion = ?
                            AND i.estatus_inscripcion IN ('POR_CONFIRMAR', 'INSCRITO')
                            AND i.estatus = TRUE`;
      params.push(id_seccion);
    }

    sql += ` WHERE e.estatus = TRUE`;

    if (cedula_escolar) {
      sql += ` AND e.cedula_escolar LIKE ?`;
      params.push(`%${cedula_escolar}%`);
    }
    if (nombre) {
      sql += ` AND CONCAT_WS(' ', e.primer_nombre, e.segundo_nombre, e.primer_apellido, e.segundo_apellido) LIKE ?`;
      params.push(`%${nombre}%`);
    }

    sql += ` ORDER BY e.primer_apellido ASC, e.primer_nombre ASC`;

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

    const [estRows] = await pool.execute(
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
              e.id_parroquia,
              e.direccion_detalle,
              NULLIF(
                CONCAT_WS(', ',
                  NULLIF(TRIM(e.direccion_detalle), ''),
                  pr.parroquia,
                  mn.municipio,
                  es.estado
                ),
                ''
              ) AS direccion,
              pr.parroquia,
              mn.id_municipio,
              mn.municipio,
              es.id_estado,
              es.estado,
              es.codigo_iso,
              e.creado_en,
              e.estatus
         FROM estudiantes e
    LEFT JOIN parroquias pr ON pr.id_parroquia = e.id_parroquia
    LEFT JOIN municipios mn ON mn.id_municipio = pr.id_municipio
    LEFT JOIN estados    es ON es.id_estado    = mn.id_estado
        WHERE e.id_estudiante = ? AND e.estatus = TRUE`,
      [id]
    );

    if (estRows.length === 0) {
      return res.status(404).json({ mensaje: 'Estudiante no encontrado.' });
    }

    const [representantes] = await pool.execute(
      `SELECT er.id_estudiante_representante,
              u.id_usuario,
              u.cedula,
              u.primer_nombre,
              u.segundo_nombre,
              u.primer_apellido,
              u.segundo_apellido,
              CONCAT_WS(' ', u.primer_nombre, u.segundo_nombre) AS nombres,
              CONCAT_WS(' ', u.primer_apellido, u.segundo_apellido) AS apellidos,
              CONCAT_WS(' ', u.primer_nombre, u.segundo_nombre, u.primer_apellido, u.segundo_apellido) AS nombre_completo,
              u.telefono,
              u.correo,
              er.id_parentesco,
              p.nombre_parentesco,
              er.es_contacto_principal
         FROM estudiante_representante er
         JOIN usuarios u    ON u.id_usuario    = er.id_usuario_representante
         JOIN parentescos p ON p.id_parentesco = er.id_parentesco
        WHERE er.id_estudiante = ? AND er.estatus = TRUE
        ORDER BY er.es_contacto_principal DESC`,
      [id]
    );

    const [inscripciones] = await pool.execute(
      `SELECT i.id_inscripcion,
              g.id_ciclo,
              c.nombre AS nombre_ciclo,
              i.id_seccion,
              g.nombre_grado,
              s.letra,
              t.nombre_turno,
              i.estatus_inscripcion,
              i.estatus_inscripcion AS estatus,
              i.checklist_documentos,
              i.documentos_completos,
              i.fecha_inscripcion
         FROM inscripciones i
         JOIN secciones s        ON s.id_seccion = i.id_seccion
         JOIN grados g           ON g.id_grado   = s.id_grado
         JOIN ciclos_escolares c ON c.id_ciclo   = g.id_ciclo
         JOIN turnos t           ON t.id_turno   = s.id_turno
        WHERE i.id_estudiante = ? AND i.estatus = TRUE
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
 * Registra un estudiante con nombres atómicos y lo vincula con uno o más representantes.
 */
async function crearEstudiante(req, res) {
  const conn = await pool.getConnection();
  try {
    const {
      cedula_escolar, cedula_identidad,
      fecha_nacimiento, sexo,
      representantes,
    } = req.body;

    const {
      primer_nombre, segundo_nombre, primer_apellido, segundo_apellido,
    } = parseNombresApellidos(req.body);

    if (!cedula_escolar || !primer_nombre || !primer_apellido || !fecha_nacimiento || !sexo) {
      return res.status(400).json({
        mensaje: 'cedula_escolar, primer_nombre, primer_apellido, fecha_nacimiento y sexo son obligatorios.',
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

    const ubicacion = await validarYNormalizarUbicacion(conn, req.body);
    if (ubicacion.error) {
      return res.status(400).json({ mensaje: ubicacion.error });
    }

    await conn.beginTransaction();

    const [result] = await conn.execute(
      `INSERT INTO estudiantes
         (cedula_escolar, cedula_identidad, primer_nombre, segundo_nombre,
          primer_apellido, segundo_apellido, fecha_nacimiento, sexo,
          id_parroquia, direccion_detalle, estatus)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, TRUE)`,
      [
        String(cedula_escolar).trim(),
        cedula_identidad ? String(cedula_identidad).trim() : null,
        primer_nombre,
        segundo_nombre,
        primer_apellido,
        segundo_apellido,
        fecha_nacimiento,
        sexo,
        ubicacion.id_parroquia,
        ubicacion.direccion_detalle,
      ]
    );

    const idEstudiante = result.insertId;

    for (const rep of representantes) {
      if (!rep.id_usuario_representante || !rep.id_parentesco) {
        await conn.rollback();
        return res.status(400).json({
          mensaje: 'Cada representante necesita id_usuario_representante e id_parentesco.',
        });
      }

      await conn.execute(
        `INSERT INTO estudiante_representante
           (id_estudiante, id_usuario_representante, id_parentesco, es_contacto_principal, estatus)
         VALUES (?, ?, ?, ?, TRUE)`,
        [
          idEstudiante,
          rep.id_usuario_representante,
          rep.id_parentesco,
          Boolean(rep.es_contacto_principal),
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
