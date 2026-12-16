// src/controllers/docente.controller.js
// Módulo Docente: secciones asignadas, notas, novedades

const { pool } = require('../config/db');

/** Obtiene el id_ciclo activo (activo = TRUE) o null */
async function cicloActivo(conn) {
  const [rows] = await (conn || pool).execute(
    `SELECT id_ciclo FROM ciclos_escolares WHERE activo = TRUE AND estatus = TRUE LIMIT 1`
  );
  return rows.length ? rows[0].id_ciclo : null;
}

/** IDs de secciones asignadas al docente en el ciclo activo */
async function seccionesDelDocente(conn, idUsuario, idCiclo) {
  const [rows] = await conn.execute(
    `SELECT s.id_seccion
       FROM secciones s
       JOIN grados g ON g.id_grado = s.id_grado
      WHERE s.id_usuario_docente = ?
        AND g.id_ciclo = ?
        AND g.estatus  = TRUE
        AND s.estatus  = TRUE`,
    [idUsuario, idCiclo]
  );
  return rows.map((r) => r.id_seccion);
}

function esRolSupervision(usuario) {
  const rol = String(usuario?.nombre_rol || '').toUpperCase();
  return rol === 'DIRECTOR' || rol === 'ADMIN';
}

/**
 * GET /api/docente/mis-secciones
 * Secciones del ciclo activo asignadas al docente autenticado (o todas para DIRECTOR/ADMIN) + estudiantes inscritos.
 */
async function misSecciones(req, res) {
  try {
    const idCiclo = await cicloActivo();
    if (!idCiclo) {
      return res.status(404).json({ mensaje: 'No hay un ciclo escolar activo.' });
    }

    const supervision = esRolSupervision(req.usuario);
    const whereDocente = supervision ? '' : 'AND s.id_usuario_docente = ?';
    const paramsSecciones = supervision ? [idCiclo] : [idCiclo, req.usuario.id_usuario];

    const [secciones] = await pool.execute(
      `SELECT s.id_seccion,
              g.id_ciclo,
              s.id_grado,
              g.nombre_grado,
              g.orden AS orden_grado,
              s.id_turno,
              t.nombre_turno,
              s.letra,
              s.cupo_maximo,
              s.horarios_json,
              s.id_usuario_docente,
              NULLIF(CONCAT_WS(' ', ud.primer_nombre, ud.segundo_nombre, ud.primer_apellido, ud.segundo_apellido), '') AS nombre_docente,
              pi.cargo
         FROM secciones s
         JOIN grados g ON g.id_grado = s.id_grado
         JOIN turnos t ON t.id_turno = s.id_turno
    LEFT JOIN usuarios ud ON ud.id_usuario = s.id_usuario_docente
    LEFT JOIN personal_institucional pi
           ON pi.id_usuario = s.id_usuario_docente
          AND pi.id_ciclo   = g.id_ciclo
          AND pi.estatus    = TRUE
        WHERE g.id_ciclo = ?
          AND g.estatus  = TRUE
          AND s.estatus  = TRUE
          ${whereDocente}
        ORDER BY g.orden ASC, s.letra ASC`,
      paramsSecciones
    );

    for (const sec of secciones) {
      const [estudiantes] = await pool.execute(
        `SELECT i.id_inscripcion,
                i.estatus_inscripcion,
                i.estatus_inscripcion AS estatus,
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
                e.sexo
           FROM inscripciones i
           JOIN estudiantes e ON e.id_estudiante = i.id_estudiante
          WHERE i.id_seccion = ?
            AND i.estatus_inscripcion IN ('POR_CONFIRMAR', 'INSCRITO')
            AND i.estatus    = TRUE
            AND e.estatus    = TRUE
          ORDER BY e.primer_apellido ASC, e.primer_nombre ASC`,
        [sec.id_seccion]
      );
      sec.estudiantes = estudiantes;
    }

    return res.json({ id_ciclo: idCiclo, secciones });
  } catch (error) {
    console.error('Error en misSecciones:', error.message);
    return res.status(500).json({ mensaje: 'Error interno del servidor.' });
  }
}

/**
 * POST /api/docente/notas
 * Registra o actualiza calificaciones en notas_evaluaciones.
 */
async function registrarNotas(req, res) {
  const conn = await pool.getConnection();
  try {
    const { id_inscripcion, lapso, calificaciones_json } = req.body;

    if (!id_inscripcion || !lapso || !calificaciones_json) {
      return res.status(400).json({
        mensaje: 'id_inscripcion, lapso y calificaciones_json son obligatorios.',
      });
    }

    const lapsosValidos = ['1ER_LAPSO', '2DO_LAPSO', '3ER_LAPSO', 'FINAL'];
    if (!lapsosValidos.includes(lapso)) {
      return res.status(400).json({
        mensaje: `lapso debe ser uno de: ${lapsosValidos.join(', ')}`,
      });
    }

    const idCiclo = await cicloActivo(conn);
    if (!idCiclo) {
      return res.status(404).json({ mensaje: 'No hay un ciclo escolar activo.' });
    }

    const [inscRows] = await conn.execute(
      `SELECT i.id_inscripcion, i.id_seccion, g.id_ciclo,
              s.id_usuario_docente
         FROM inscripciones i
         JOIN secciones s ON s.id_seccion = i.id_seccion
         JOIN grados g    ON g.id_grado   = s.id_grado
        WHERE i.id_inscripcion = ? AND g.id_ciclo = ? AND i.estatus = TRUE AND s.estatus = TRUE AND g.estatus = TRUE`,
      [id_inscripcion, idCiclo]
    );

    if (inscRows.length === 0) {
      return res.status(404).json({ mensaje: 'Inscripción no encontrada en el ciclo activo.' });
    }

    const esAdmin = String(req.usuario.nombre_rol || '').toUpperCase() === 'ADMIN';
    if (!esAdmin && inscRows[0].id_usuario_docente !== req.usuario.id_usuario) {
      return res.status(403).json({
        mensaje: 'No tiene permiso para calificar a un estudiante de otra sección.',
      });
    }

    const calJson =
      typeof calificaciones_json === 'string'
        ? calificaciones_json
        : JSON.stringify(calificaciones_json);

    await conn.execute(
      `INSERT INTO notas_evaluaciones
         (id_inscripcion, lapso, calificaciones_json, id_usuario_registro, estatus)
       VALUES (?, ?, ?, ?, TRUE)
       ON DUPLICATE KEY UPDATE
         calificaciones_json = VALUES(calificaciones_json),
         id_usuario_registro = VALUES(id_usuario_registro),
         estatus             = TRUE`,
      [id_inscripcion, lapso, calJson, req.usuario.id_usuario]
    );

    return res.status(201).json({ mensaje: 'Notas registradas exitosamente.' });
  } catch (error) {
    console.error('Error en registrarNotas:', error.message);
    return res.status(500).json({ mensaje: 'Error interno del servidor.' });
  } finally {
    conn.release();
  }
}

/**
 * GET /api/docente/notas/:id_seccion?lapso=
 * Notas de los estudiantes de esa sección, filtrables por lapso.
 */
async function notasPorSeccion(req, res) {
  try {
    const { id_seccion } = req.params;
    const { lapso } = req.query;

    const idCiclo = await cicloActivo();
    if (!idCiclo) {
      return res.status(404).json({ mensaje: 'No hay un ciclo escolar activo.' });
    }

    const supervision = esRolSupervision(req.usuario);

    if (supervision) {
      const [secCheck] = await pool.execute(
        `SELECT s.id_seccion
           FROM secciones s
           JOIN grados g ON g.id_grado = s.id_grado
          WHERE s.id_seccion = ?
            AND g.id_ciclo = ?
            AND g.estatus = TRUE
            AND s.estatus = TRUE`,
        [id_seccion, idCiclo]
      );

      if (secCheck.length === 0) {
        return res.status(404).json({
          mensaje: 'Sección no encontrada en el ciclo escolar activo.',
        });
      }
    } else {
      const [secCheck] = await pool.execute(
        `SELECT s.id_seccion
           FROM secciones s
           JOIN grados g ON g.id_grado = s.id_grado
          WHERE s.id_seccion = ?
            AND g.id_ciclo = ?
            AND s.id_usuario_docente = ?
            AND g.estatus = TRUE
            AND s.estatus = TRUE`,
        [id_seccion, idCiclo, req.usuario.id_usuario]
      );

      if (secCheck.length === 0) {
        return res.status(403).json({
          mensaje: 'No tiene acceso a las notas de esta sección.',
        });
      }
    }

    let sql = `
      SELECT n.id_nota,
             n.id_inscripcion,
             n.lapso,
             n.calificaciones_json,
             n.actualizado_en,
             e.id_estudiante,
             e.cedula_escolar,
             e.primer_nombre,
             e.segundo_nombre,
             e.primer_apellido,
             e.segundo_apellido,
             CONCAT_WS(' ', e.primer_nombre, e.segundo_nombre) AS nombres,
             CONCAT_WS(' ', e.primer_apellido, e.segundo_apellido) AS apellidos
        FROM notas_evaluaciones n
        JOIN inscripciones i ON i.id_inscripcion = n.id_inscripcion
        JOIN secciones s     ON s.id_seccion     = i.id_seccion
        JOIN grados g        ON g.id_grado       = s.id_grado
        JOIN estudiantes e   ON e.id_estudiante  = i.id_estudiante
       WHERE i.id_seccion = ? AND g.id_ciclo = ? AND n.estatus = TRUE AND i.estatus = TRUE`;
    const params = [id_seccion, idCiclo];

    if (lapso) {
      sql += ` AND n.lapso = ?`;
      params.push(lapso);
    }

    sql += ` ORDER BY e.primer_apellido ASC, e.primer_nombre ASC, n.lapso ASC`;

    const [rows] = await pool.execute(sql, params);
    return res.json({ id_seccion: Number(id_seccion), notas: rows });
  } catch (error) {
    console.error('Error en notasPorSeccion:', error.message);
    return res.status(500).json({ mensaje: 'Error interno del servidor.' });
  }
}

/**
 * POST /api/docente/novedades
 * Registra una observación/incidencia en novedades_eventos.
 */
async function registrarNovedad(req, res) {
  try {
    const {
      alcance, id_seccion, id_estudiante,
      titulo, descripcion, fecha_evento,
      visible_representante,
    } = req.body;

    if (!alcance || !titulo || !descripcion || !fecha_evento) {
      return res.status(400).json({
        mensaje: 'alcance, titulo, descripcion y fecha_evento son obligatorios.',
      });
    }

    const alcancesValidos = ['GENERAL', 'SECCION', 'ESTUDIANTE'];
    if (!alcancesValidos.includes(alcance)) {
      return res.status(400).json({
        mensaje: `alcance debe ser uno de: ${alcancesValidos.join(', ')}`,
      });
    }

    const idCiclo = await cicloActivo();
    if (!idCiclo) {
      return res.status(404).json({ mensaje: 'No hay un ciclo escolar activo.' });
    }

    const esAdmin = String(req.usuario.nombre_rol || '').toUpperCase() === 'ADMIN';
    const idsSeccionesDocente = esAdmin
      ? []
      : await seccionesDelDocente(pool, req.usuario.id_usuario, idCiclo);

    if (alcance === 'SECCION') {
      if (!id_seccion) {
        return res.status(400).json({ mensaje: 'id_seccion es obligatorio para alcance SECCION.' });
      }
      if (!esAdmin && !idsSeccionesDocente.includes(Number(id_seccion))) {
        return res.status(403).json({ mensaje: 'No tiene permiso sobre esta sección.' });
      }
    }

    if (alcance === 'ESTUDIANTE') {
      if (!id_estudiante) {
        return res.status(400).json({ mensaje: 'id_estudiante es obligatorio para alcance ESTUDIANTE.' });
      }
      if (!esAdmin) {
        if (idsSeccionesDocente.length > 0) {
          const placeholders = idsSeccionesDocente.map(() => '?').join(',');
          const [check] = await pool.execute(
            `SELECT i.id_inscripcion
               FROM inscripciones i
               JOIN secciones s ON s.id_seccion = i.id_seccion
               JOIN grados g    ON g.id_grado   = s.id_grado
              WHERE i.id_estudiante = ?
                AND g.id_ciclo = ?
                AND i.id_seccion IN (${placeholders})
                AND i.estatus_inscripcion IN ('POR_CONFIRMAR', 'INSCRITO')
                AND i.estatus = TRUE`,
            [id_estudiante, idCiclo, ...idsSeccionesDocente]
          );
          if (check.length === 0) {
            return res.status(403).json({ mensaje: 'El estudiante no pertenece a sus secciones.' });
          }
        } else {
          return res.status(403).json({ mensaje: 'No tiene secciones asignadas.' });
        }
      }
    }

    await pool.execute(
      `INSERT INTO novedades_eventos
         (id_ciclo, id_usuario_autor, alcance, id_seccion, id_estudiante,
          titulo, descripcion, fecha_evento, visible_representante, estatus)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, TRUE)`,
      [
        idCiclo,
        req.usuario.id_usuario,
        alcance,
        alcance === 'SECCION' || alcance === 'ESTUDIANTE' ? id_seccion || null : null,
        alcance === 'ESTUDIANTE' ? id_estudiante : null,
        titulo,
        descripcion,
        fecha_evento,
        visible_representante !== undefined ? visible_representante : true,
      ]
    );

    return res.status(201).json({ mensaje: 'Novedad registrada exitosamente.' });
  } catch (error) {
    console.error('Error en registrarNovedad:', error.message);
    return res.status(500).json({ mensaje: 'Error interno del servidor.' });
  }
}

module.exports = { misSecciones, registrarNotas, notasPorSeccion, registrarNovedad };
