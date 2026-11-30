// src/controllers/inscripciones.controller.js
// Inscripciones + control de cupos + alerta por documentos faltantes

const { pool } = require('../config/db');

/**
 * GET /api/inscripciones?id_ciclo=&id_grado=&id_seccion=
 * Lista inscripciones filtrables por ciclo (activo por defecto), grado o sección.
 */
async function listarInscripciones(req, res) {
  try {
    let { id_ciclo, id_grado, id_seccion } = req.query;

    if (!id_ciclo) {
      const [activo] = await pool.execute(
        `SELECT id_ciclo FROM ciclos_escolares WHERE estado = 'ACTIVO' LIMIT 1`
      );
      if (activo.length === 0) {
        return res.status(404).json({ mensaje: 'No hay un ciclo escolar activo.' });
      }
      id_ciclo = activo[0].id_ciclo;
    }

    let sql = `
      SELECT i.id_inscripcion, i.id_ciclo, i.id_estudiante,
             e.cedula_escolar, e.nombres AS nombres_estudiante,
             e.apellidos AS apellidos_estudiante,
             i.id_seccion, g.nombre AS nombre_grado, s.letra,
             t.nombre_turno,
             i.estatus, i.checklist_documentos, i.documentos_completos,
             i.fecha_inscripcion,
             i.id_usuario_secretaria,
             CONCAT(u.nombres, ' ', u.apellidos) AS inscrito_por
        FROM inscripciones i
        JOIN estudiantes e       ON e.id_estudiante = i.id_estudiante
        JOIN secciones s         ON s.id_seccion = i.id_seccion AND s.id_ciclo = i.id_ciclo
        JOIN grados g            ON g.id_grado = s.id_grado    AND g.id_ciclo = s.id_ciclo
        JOIN turnos t            ON t.id_turno = s.id_turno
        JOIN usuarios u          ON u.id_usuario = i.id_usuario_secretaria
       WHERE i.id_ciclo = ?`;
    const params = [id_ciclo];

    if (id_grado) {
      sql += ` AND s.id_grado = ?`;
      params.push(id_grado);
    }
    if (id_seccion) {
      sql += ` AND i.id_seccion = ?`;
      params.push(id_seccion);
    }

    sql += ` ORDER BY e.apellidos ASC, e.nombres ASC`;

    const [rows] = await pool.execute(sql, params);
    return res.json({ id_ciclo: Number(id_ciclo), inscripciones: rows });
  } catch (error) {
    console.error('Error en listarInscripciones:', error.message);
    return res.status(500).json({ mensaje: 'Error interno del servidor.' });
  }
}

/**
 * POST /api/inscripciones
 * Dentro de una transacción:
 *  a) Verifica sección exista, pertenezca al ciclo activo, tenga cupo.
 *  b) Valida que el estudiante no esté ya inscrito en ese ciclo.
 *  c) Guarda inscripción con checklist_documentos JSON.
 *  d) Si faltan documentos obligatorios, inserta alerta DOCUMENTOS_PENDIENTES.
 *
 * Body: {
 *   id_estudiante, id_seccion,
 *   checklist_documentos: {
 *     partida_nacimiento: bool, fotos: bool,
 *     boleta_anterior: bool, cedula_representante: bool
 *   }
 * }
 */
async function crearInscripcion(req, res) {
  const conn = await pool.getConnection();
  try {
    const { id_estudiante, id_seccion, checklist_documentos } = req.body;

    if (!id_estudiante || !id_seccion || !checklist_documentos) {
      return res.status(400).json({
        mensaje: 'id_estudiante, id_seccion y checklist_documentos son obligatorios.',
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

    // ── a) Verificar que la sección exista y pertenezca al ciclo activo ──
    const [seccionRows] = await conn.execute(
      `SELECT s.id_seccion, s.cupo_maximo, g.nombre AS nombre_grado, s.letra
         FROM secciones s
         JOIN grados g ON g.id_grado = s.id_grado AND g.id_ciclo = s.id_ciclo
        WHERE s.id_seccion = ? AND s.id_ciclo = ?`,
      [id_seccion, idCiclo]
    );

    if (seccionRows.length === 0) {
      await conn.rollback();
      conn.release();
      return res.status(400).json({
        mensaje: 'La sección no existe o no pertenece al ciclo activo.',
      });
    }

    const seccion = seccionRows[0];

    // ── b) Verificar que el estudiante no esté ya inscrito en este ciclo ──
    const [yaInscrito] = await conn.execute(
      `SELECT id_inscripcion FROM inscripciones
        WHERE id_ciclo = ? AND id_estudiante = ?`,
      [idCiclo, id_estudiante]
    );

    if (yaInscrito.length > 0) {
      await conn.rollback();
      conn.release();
      return res.status(409).json({
        mensaje: 'El estudiante ya está inscrito en este ciclo escolar.',
      });
    }

    // ── a-cont) Verificar cupo disponible ──
    // Contar inscritos actuales (POR_CONFIRMAR + INSCRITO)
    const [conteo] = await conn.execute(
      `SELECT COUNT(*) AS inscritos
         FROM inscripciones
        WHERE id_seccion = ? AND id_ciclo = ?
          AND estatus IN ('POR_CONFIRMAR', 'INSCRITO')`,
      [id_seccion, idCiclo]
    );
    const inscritosActual = conteo[0].inscritos;

    if (inscritosActual >= seccion.cupo_maximo) {
      await conn.rollback();
      conn.release();
      return res.status(400).json({
        mensaje: `Cupo lleno. La sección ${seccion.nombre_grado} "${seccion.letra}" tiene ${inscritosActual}/${seccion.cupo_maximo} inscritos.`,
      });
    }

    // ── c) Determinar si los documentos están completos ──
    const documentosObligatorios = [
      'partida_nacimiento', 'fotos', 'boleta_anterior', 'cedula_representante',
    ];
    const checklistObj = typeof checklist_documentos === 'string'
      ? JSON.parse(checklist_documentos)
      : checklist_documentos;

    const faltantes = documentosObligatorios.filter((doc) => !checklistObj[doc]);
    const documentosCompletos = faltantes.length === 0;

    // Insertar inscripción
    const [result] = await conn.execute(
      `INSERT INTO inscripciones
         (id_ciclo, id_estudiante, id_seccion, id_usuario_secretaria,
          estatus, checklist_documentos, documentos_completos)
       VALUES (?, ?, ?, ?, 'INSCRITO', ?, ?)`,
      [
        idCiclo,
        id_estudiante,
        id_seccion,
        req.usuario.id_usuario,
        JSON.stringify(checklistObj),
        documentosCompletos,
      ]
    );

    // ── d) Si faltan documentos → alerta DOCUMENTOS_PENDIENTES ──
    let alertaGenerada = false;
    if (!documentosCompletos) {
      const [tipos] = await conn.execute(
        `SELECT id_tipo_alerta FROM tipos_alerta
          WHERE nombre_tipo = 'DOCUMENTOS_PENDIENTES' LIMIT 1`
      );

      if (tipos.length > 0) {
        // Alerta dirigida a la secretaría que inscribió
        await conn.execute(
          `INSERT INTO alertas_sistema
             (id_ciclo, id_usuario_destino, id_tipo_alerta, titulo, mensaje, metadata_json)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [
            idCiclo,
            req.usuario.id_usuario,
            tipos[0].id_tipo_alerta,
            'Documentos pendientes en inscripción',
            `La inscripción del estudiante ID ${id_estudiante} tiene documentos faltantes: ${faltantes.join(', ')}.`,
            JSON.stringify({
              id_inscripcion: result.insertId,
              id_estudiante,
              faltantes,
            }),
          ]
        );
        alertaGenerada = true;
      }
    }

    await conn.commit();

    return res.status(201).json({
      mensaje: 'Inscripción registrada exitosamente.',
      id_inscripcion: result.insertId,
      documentos_completos: documentosCompletos,
      alerta_documentos: alertaGenerada,
    });
  } catch (error) {
    await conn.rollback();
    console.error('Error en crearInscripcion:', error.message);
    return res.status(500).json({ mensaje: 'Error interno del servidor.' });
  } finally {
    conn.release();
  }
}

module.exports = { listarInscripciones, crearInscripcion };
