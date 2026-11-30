// src/controllers/portalRepresentante.controller.js
// Portal del Representante: representados, boletín, recaudos

const { pool } = require('../config/db');

/**
 * GET /api/mi-portal/representados
 * Estudiantes vinculados al representante autenticado, su inscripción
 * actual (grado, sección, turno, docente) y estado de recaudos.
 */
async function misRepresentados(req, res) {
  try {
    // Ciclo activo
    const [activo] = await pool.execute(
      `SELECT id_ciclo, nombre FROM ciclos_escolares WHERE estado = 'ACTIVO' LIMIT 1`
    );
    const ciclo = activo.length ? activo[0] : null;

    // Estudiantes vinculados vía estudiante_representante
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
      [req.usuario.id_usuario]
    );

    // Para cada estudiante, traer inscripción activa + recaudos
    for (const est of estudiantes) {
      est.inscripcion_actual = null;

      if (ciclo) {
        const [insc] = await pool.execute(
          `SELECT i.id_inscripcion, i.id_ciclo,
                  i.id_seccion, g.nombre AS nombre_grado,
                  s.letra, t.nombre_turno,
                  CONCAT(ud.nombres, ' ', ud.apellidos) AS nombre_docente,
                  i.estatus,
                  i.checklist_documentos, i.documentos_completos
             FROM inscripciones i
             JOIN secciones s  ON s.id_seccion = i.id_seccion AND s.id_ciclo = i.id_ciclo
             JOIN grados g     ON g.id_grado   = s.id_grado  AND g.id_ciclo = s.id_ciclo
             JOIN turnos t     ON t.id_turno   = s.id_turno
        LEFT JOIN usuarios ud  ON ud.id_usuario = s.id_usuario_docente
            WHERE i.id_estudiante = ? AND i.id_ciclo = ?
              AND i.estatus IN ('POR_CONFIRMAR', 'INSCRITO')
            LIMIT 1`,
          [est.id_estudiante, ciclo.id_ciclo]
        );

        if (insc.length > 0) {
          est.inscripcion_actual = insc[0];
        }
      }
    }

    return res.json({
      ciclo_activo: ciclo ? ciclo.nombre : null,
      representados: estudiantes,
    });
  } catch (error) {
    console.error('Error en misRepresentados:', error.message);
    return res.status(500).json({ mensaje: 'Error interno del servidor.' });
  }
}

/**
 * GET /api/mi-portal/representados/:id_estudiante/boletin
 * Verifica que el estudiante esté vinculado al representante (403 si no).
 * Devuelve notas/evaluaciones e historial de novedades visibles.
 */
async function boletinEstudiante(req, res) {
  try {
    const { id_estudiante } = req.params;

    // ── Verificar vínculo representante ↔ estudiante ──
    const [vinculo] = await pool.execute(
      `SELECT id_estudiante_representante
         FROM estudiante_representante
        WHERE id_usuario_representante = ? AND id_estudiante = ?`,
      [req.usuario.id_usuario, id_estudiante]
    );

    if (vinculo.length === 0) {
      return res.status(403).json({
        mensaje: 'No tiene permiso para ver la información de este estudiante.',
      });
    }

    // Datos del estudiante
    const [estRows] = await pool.execute(
      `SELECT id_estudiante, cedula_escolar, nombres, apellidos,
              fecha_nacimiento, sexo
         FROM estudiantes WHERE id_estudiante = ?`,
      [id_estudiante]
    );

    if (estRows.length === 0) {
      return res.status(404).json({ mensaje: 'Estudiante no encontrado.' });
    }

    // Notas de todas las inscripciones
    const [notas] = await pool.execute(
      `SELECT n.id_nota, n.lapso, n.calificaciones_json, n.actualizado_en,
              c.nombre AS nombre_ciclo,
              g.nombre AS nombre_grado, s.letra, t.nombre_turno
         FROM notas_evaluaciones n
         JOIN inscripciones i    ON i.id_inscripcion = n.id_inscripcion
         JOIN ciclos_escolares c ON c.id_ciclo       = i.id_ciclo
         JOIN secciones s        ON s.id_seccion     = i.id_seccion AND s.id_ciclo = i.id_ciclo
         JOIN grados g           ON g.id_grado       = s.id_grado  AND g.id_ciclo = s.id_ciclo
         JOIN turnos t           ON t.id_turno       = s.id_turno
        WHERE i.id_estudiante = ?
        ORDER BY c.fecha_inicio DESC, n.lapso ASC`,
      [id_estudiante]
    );

    // Novedades visibles para el representante
    const [novedades] = await pool.execute(
      `SELECT nv.id_novedad, nv.alcance, nv.titulo, nv.descripcion,
              nv.fecha_evento, nv.creado_en,
              c.nombre AS nombre_ciclo,
              CONCAT(u.nombres, ' ', u.apellidos) AS autor
         FROM novedades_eventos nv
         JOIN ciclos_escolares c ON c.id_ciclo       = nv.id_ciclo
         JOIN usuarios u         ON u.id_usuario     = nv.id_usuario_autor
        WHERE nv.visible_representante = TRUE
          AND (
            (nv.alcance = 'ESTUDIANTE' AND nv.id_estudiante = ?)
            OR (nv.alcance = 'SECCION' AND nv.id_seccion IN (
                SELECT i.id_seccion FROM inscripciones i
                 WHERE i.id_estudiante = ?
                   AND i.estatus IN ('POR_CONFIRMAR', 'INSCRITO')
              ))
            OR nv.alcance = 'GENERAL'
          )
        ORDER BY nv.fecha_evento DESC`,
      [id_estudiante, id_estudiante]
    );

    return res.json({
      estudiante: estRows[0],
      notas,
      novedades,
    });
  } catch (error) {
    console.error('Error en boletinEstudiante:', error.message);
    return res.status(500).json({ mensaje: 'Error interno del servidor.' });
  }
}

module.exports = { misRepresentados, boletinEstudiante };
