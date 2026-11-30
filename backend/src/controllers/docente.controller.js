// src/controllers/docente.controller.js
// Módulo Docente: secciones asignadas, notas, novedades

const { pool } = require('../config/db');

// ═══════════════════════════════════════════════
// Helpers internos
// ═══════════════════════════════════════════════

/** Obtiene el id_ciclo activo o null */
async function cicloActivo(conn) {
  const [rows] = await (conn || pool).execute(
    `SELECT id_ciclo FROM ciclos_escolares WHERE estado = 'ACTIVO' LIMIT 1`
  );
  return rows.length ? rows[0].id_ciclo : null;
}

/** IDs de secciones asignadas al docente en el ciclo activo */
async function seccionesDelDocente(conn, idUsuario, idCiclo) {
  const [rows] = await conn.execute(
    `SELECT s.id_seccion
       FROM secciones s
      WHERE s.id_usuario_docente = ? AND s.id_ciclo = ?`,
    [idUsuario, idCiclo]
  );
  return rows.map((r) => r.id_seccion);
}

// ═══════════════════════════════════════════════
// 1. MIS SECCIONES
// ═══════════════════════════════════════════════

/**
 * GET /api/docente/mis-secciones
 * Secciones del ciclo activo asignadas al docente autenticado,
 * vinculando req.usuario con secciones (id_usuario_docente) y
 * personal_institucional. Incluye lista de estudiantes inscritos.
 */
async function misSecciones(req, res) {
  try {
    const idCiclo = await cicloActivo();
    if (!idCiclo) {
      return res.status(404).json({ mensaje: 'No hay un ciclo escolar activo.' });
    }

    // Secciones asignadas al docente
    const [secciones] = await pool.execute(
      `SELECT s.id_seccion, s.id_ciclo, s.id_grado,
              g.nombre AS nombre_grado, g.orden AS orden_grado,
              s.id_turno, t.nombre_turno, s.letra,
              s.cupo_maximo, s.horarios_json,
              pi.cargo
         FROM secciones s
         JOIN grados g  ON g.id_grado = s.id_grado AND g.id_ciclo = s.id_ciclo
         JOIN turnos t  ON t.id_turno = s.id_turno
    LEFT JOIN personal_institucional pi
           ON pi.id_usuario = s.id_usuario_docente AND pi.id_ciclo = s.id_ciclo
        WHERE s.id_usuario_docente = ? AND s.id_ciclo = ?
        ORDER BY g.orden ASC, s.letra ASC`,
      [req.usuario.id_usuario, idCiclo]
    );

    // Para cada sección, traer estudiantes inscritos
    for (const sec of secciones) {
      const [estudiantes] = await pool.execute(
        `SELECT i.id_inscripcion, i.estatus,
                e.id_estudiante, e.cedula_escolar, e.cedula_identidad,
                e.nombres, e.apellidos, e.fecha_nacimiento, e.sexo
           FROM inscripciones i
           JOIN estudiantes e ON e.id_estudiante = i.id_estudiante
          WHERE i.id_seccion = ? AND i.id_ciclo = ?
            AND i.estatus IN ('POR_CONFIRMAR', 'INSCRITO')
          ORDER BY e.apellidos ASC, e.nombres ASC`,
        [sec.id_seccion, idCiclo]
      );
      sec.estudiantes = estudiantes;
    }

    return res.json({ id_ciclo: idCiclo, secciones });
  } catch (error) {
    console.error('Error en misSecciones:', error.message);
    return res.status(500).json({ mensaje: 'Error interno del servidor.' });
  }
}

// ═══════════════════════════════════════════════
// 2. REGISTRAR / ACTUALIZAR NOTAS
// ═══════════════════════════════════════════════

/**
 * POST /api/docente/notas
 * Registra o actualiza calificaciones en notas_evaluaciones.
 * Valida que el estudiante pertenezca a una sección del docente.
 *
 * Body: { id_inscripcion, lapso, calificaciones_json }
 * lapso: '1ER_LAPSO' | '2DO_LAPSO' | '3ER_LAPSO' | 'FINAL'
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
      conn.release();
      return res.status(404).json({ mensaje: 'No hay un ciclo escolar activo.' });
    }

    // Verificar que la inscripción exista y obtener su sección
    const [inscRows] = await conn.execute(
      `SELECT i.id_inscripcion, i.id_seccion, i.id_ciclo,
              s.id_usuario_docente
         FROM inscripciones i
         JOIN secciones s ON s.id_seccion = i.id_seccion AND s.id_ciclo = i.id_ciclo
        WHERE i.id_inscripcion = ? AND i.id_ciclo = ?`,
      [id_inscripcion, idCiclo]
    );

    if (inscRows.length === 0) {
      conn.release();
      return res.status(404).json({ mensaje: 'Inscripción no encontrada en el ciclo activo.' });
    }

    // ── Validación estricta: el estudiante debe pertenecer a una sección
    // asignada a este docente ──
    if (inscRows[0].id_usuario_docente !== req.usuario.id_usuario) {
      conn.release();
      return res.status(403).json({
        mensaje: 'No tiene permiso para calificar a un estudiante de otra sección.',
      });
    }

    const calJson = typeof calificaciones_json === 'string'
      ? calificaciones_json
      : JSON.stringify(calificaciones_json);

    // INSERT … ON DUPLICATE KEY UPDATE (UK: uk_inscripcion_lapso)
    await conn.execute(
      `INSERT INTO notas_evaluaciones
         (id_inscripcion, lapso, calificaciones_json, id_usuario_registro)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         calificaciones_json = VALUES(calificaciones_json),
         id_usuario_registro = VALUES(id_usuario_registro)`,
      [id_inscripcion, lapso, calJson, req.usuario.id_usuario]
    );

    conn.release();

    return res.status(201).json({ mensaje: 'Notas registradas exitosamente.' });
  } catch (error) {
    console.error('Error en registrarNotas:', error.message);
    conn.release();
    return res.status(500).json({ mensaje: 'Error interno del servidor.' });
  }
}

// ═══════════════════════════════════════════════
// 3. CONSULTAR NOTAS POR SECCIÓN
// ═══════════════════════════════════════════════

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

    // Verificar que la sección sea del docente
    const [secCheck] = await pool.execute(
      `SELECT id_seccion FROM secciones
        WHERE id_seccion = ? AND id_ciclo = ? AND id_usuario_docente = ?`,
      [id_seccion, idCiclo, req.usuario.id_usuario]
    );

    if (secCheck.length === 0) {
      return res.status(403).json({
        mensaje: 'No tiene acceso a las notas de esta sección.',
      });
    }

    let sql = `
      SELECT n.id_nota, n.id_inscripcion, n.lapso,
             n.calificaciones_json, n.actualizado_en,
             e.id_estudiante, e.cedula_escolar,
             e.nombres, e.apellidos
        FROM notas_evaluaciones n
        JOIN inscripciones i ON i.id_inscripcion = n.id_inscripcion
        JOIN estudiantes e   ON e.id_estudiante  = i.id_estudiante
       WHERE i.id_seccion = ? AND i.id_ciclo = ?`;
    const params = [id_seccion, idCiclo];

    if (lapso) {
      sql += ` AND n.lapso = ?`;
      params.push(lapso);
    }

    sql += ` ORDER BY e.apellidos ASC, e.nombres ASC, n.lapso ASC`;

    const [rows] = await pool.execute(sql, params);
    return res.json({ id_seccion: Number(id_seccion), notas: rows });
  } catch (error) {
    console.error('Error en notasPorSeccion:', error.message);
    return res.status(500).json({ mensaje: 'Error interno del servidor.' });
  }
}

// ═══════════════════════════════════════════════
// 4. REGISTRAR NOVEDADES / OBSERVACIONES
// ═══════════════════════════════════════════════

/**
 * POST /api/docente/novedades
 * Registra una observación/incidencia en novedades_eventos.
 *
 * Body: { alcance ('GENERAL'|'SECCION'|'ESTUDIANTE'),
 *         id_seccion?, id_estudiante?,
 *         titulo, descripcion, fecha_evento,
 *         visible_representante? (default true) }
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

    // Obtener secciones del docente para validar
    const idsSeccionesDocente = await seccionesDelDocente(pool, req.usuario.id_usuario, idCiclo);

    // Validar según alcance
    if (alcance === 'SECCION') {
      if (!id_seccion) {
        return res.status(400).json({ mensaje: 'id_seccion es obligatorio para alcance SECCION.' });
      }
      if (!idsSeccionesDocente.includes(Number(id_seccion))) {
        return res.status(403).json({ mensaje: 'No tiene permiso sobre esta sección.' });
      }
    }

    if (alcance === 'ESTUDIANTE') {
      if (!id_estudiante) {
        return res.status(400).json({ mensaje: 'id_estudiante es obligatorio para alcance ESTUDIANTE.' });
      }
      // Verificar que el estudiante esté en una sección del docente
      if (idsSeccionesDocente.length > 0) {
        const placeholders = idsSeccionesDocente.map(() => '?').join(',');
        const [check] = await pool.execute(
          `SELECT id_inscripcion FROM inscripciones
            WHERE id_estudiante = ? AND id_ciclo = ?
              AND id_seccion IN (${placeholders})
              AND estatus IN ('POR_CONFIRMAR', 'INSCRITO')`,
          [id_estudiante, idCiclo, ...idsSeccionesDocente]
        );
        if (check.length === 0) {
          return res.status(403).json({ mensaje: 'El estudiante no pertenece a sus secciones.' });
        }
      } else {
        return res.status(403).json({ mensaje: 'No tiene secciones asignadas.' });
      }
    }

    await pool.execute(
      `INSERT INTO novedades_eventos
         (id_ciclo, id_usuario_autor, alcance, id_seccion, id_estudiante,
          titulo, descripcion, fecha_evento, visible_representante)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
