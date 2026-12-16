// src/controllers/ciclos.controller.js
// CRUD de ciclos_escolares (activo BOOLEAN) + Promoción anual y Depuración

const { pool } = require('../config/db');

const GRADOS_BASE = [
  ['Inicial', 1],
  ['1er Grado', 2],
  ['2do Grado', 3],
  ['3er Grado', 4],
  ['4to Grado', 5],
  ['5to Grado', 6],
  ['6to Grado', 7],
];

/**
 * GET /api/ciclos
 * Lista todos los ciclos escolares ordenados del más reciente al más antiguo.
 */
async function listarCiclos(req, res) {
  try {
    const [rows] = await pool.execute(
      `SELECT id_ciclo,
              nombre,
              correo_google,
              drive_root_id,
              activo,
              CASE WHEN activo THEN 'ACTIVO' ELSE 'CERRADO' END AS estado,
              fecha_inicio,
              fecha_cierre,
              estatus
         FROM ciclos_escolares
        WHERE estatus = TRUE
        ORDER BY fecha_inicio DESC, id_ciclo DESC`
    );
    return res.json(rows);
  } catch (error) {
    console.error('Error en listarCiclos:', error.message);
    return res.status(500).json({ mensaje: 'Error interno del servidor.' });
  }
}

/**
 * GET /api/ciclos/activo
 * Devuelve el ciclo escolar actualmente activo (activo = TRUE).
 */
async function obtenerCicloActivo(req, res) {
  try {
    const [rows] = await pool.execute(
      `SELECT id_ciclo,
              nombre,
              correo_google,
              drive_root_id,
              drive_carpetas_json,
              activo,
              CASE WHEN activo THEN 'ACTIVO' ELSE 'CERRADO' END AS estado,
              fecha_inicio,
              fecha_cierre,
              estatus
         FROM ciclos_escolares
        WHERE activo = TRUE AND estatus = TRUE
        LIMIT 1`
    );

    if (rows.length === 0) {
      return res.status(404).json({ mensaje: 'No hay un ciclo escolar activo.' });
    }

    return res.json(rows[0]);
  } catch (error) {
    console.error('Error en obtenerCicloActivo:', error.message);
    return res.status(500).json({ mensaje: 'Error interno del servidor.' });
  }
}

/**
 * POST /api/ciclos
 * Solo DIRECTOR. Crea un nuevo ciclo escolar usando activo BOOLEAN.
 * Si activo = true, desactiva el ciclo activo anterior dentro de una transacción.
 * Body: { nombre, correo_google, activo?, estado?, fecha_inicio, inicializar_grados? }
 */
async function crearCiclo(req, res) {
  const conn = await pool.getConnection();
  try {
    const { nombre, correo_google, activo, estado, fecha_inicio, inicializar_grados } = req.body;

    if (!nombre || !correo_google || !fecha_inicio) {
      return res.status(400).json({
        mensaje: 'nombre, correo_google y fecha_inicio son obligatorios.',
      });
    }

    let activoFinal = true;
    if (activo !== undefined) {
      if (typeof activo !== 'boolean' && ![0, 1, '0', '1', 'true', 'false'].includes(activo)) {
        return res.status(400).json({ mensaje: 'activo debe ser un valor booleano.' });
      }
      activoFinal = activo === true || activo === 1 || activo === '1' || activo === 'true';
    } else if (estado !== undefined) {
      if (!['ACTIVO', 'CERRADO'].includes(estado)) {
        return res.status(400).json({ mensaje: "estado debe ser 'ACTIVO' o 'CERRADO'." });
      }
      activoFinal = estado === 'ACTIVO';
    }

    await conn.beginTransaction();

    // Si se marca como activo, desactivar el ciclo activo anterior
    if (activoFinal) {
      await conn.execute(
        `UPDATE ciclos_escolares
            SET activo = FALSE,
                fecha_cierre = GREATEST(CURDATE(), fecha_inicio)
          WHERE activo = TRUE`
      );
    }

    const [result] = await conn.execute(
      `INSERT INTO ciclos_escolares (nombre, correo_google, activo, fecha_inicio, estatus)
       VALUES (?, ?, ?, ?, TRUE)`,
      [nombre, correo_google, activoFinal, fecha_inicio]
    );

    const idCicloNuevo = result.insertId;

    if (inicializar_grados === true) {
      for (const [nombreGrado, orden] of GRADOS_BASE) {
        await conn.execute(
          `INSERT INTO grados (id_ciclo, nombre_grado, orden, estatus) VALUES (?, ?, ?, TRUE)`,
          [idCicloNuevo, nombreGrado, orden]
        );
      }
    }

    await conn.commit();

    return res.status(201).json({
      mensaje: 'Ciclo escolar creado exitosamente.',
      id_ciclo: idCicloNuevo,
      activo: activoFinal,
    });
  } catch (error) {
    await conn.rollback();
    console.error('Error en crearCiclo:', error.message);

    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ mensaje: 'Ya existe un ciclo con ese nombre.' });
    }

    return res.status(500).json({ mensaje: 'Error interno del servidor.' });
  } finally {
    conn.release();
  }
}

/**
 * POST /api/ciclos/:id/promover
 * Solo DIRECTOR.
 * Respeta la jerarquía en cascada (ciclos_escolares → grados → secciones → inscripciones).
 * Toma a los estudiantes con estatus_inscripcion = 'INSCRITO' en el ciclo origen (:id):
 *  - Los del último grado del ciclo origen (6to Grado / MAX(orden)) pasan a 'EGRESADO'.
 *  - El resto se pre-inscribe en el grado siguiente (orden + 1) del ciclo destino
 *    con estatus_inscripcion = 'POR_CONFIRMAR', evitando duplicados en ese ciclo.
 */
async function promoverCiclo(req, res) {
  const conn = await pool.getConnection();
  try {
    const idCicloOrigen = Number(req.params.id);
    const idCicloDestino = Number(req.body.id_ciclo_destino);

    if (!idCicloOrigen || !idCicloDestino) {
      return res.status(400).json({
        mensaje: 'id del ciclo origen e id_ciclo_destino son obligatorios.',
      });
    }

    if (idCicloOrigen === idCicloDestino) {
      return res.status(400).json({
        mensaje: 'El ciclo origen y el ciclo destino deben ser distintos.',
      });
    }

    await conn.beginTransaction();

    // 1. Verificar que ambos ciclos existan
    const [ciclos] = await conn.execute(
      `SELECT id_ciclo, nombre, activo
         FROM ciclos_escolares
        WHERE id_ciclo IN (?, ?) AND estatus = TRUE`,
      [idCicloOrigen, idCicloDestino]
    );

    if (ciclos.length < 2) {
      await conn.rollback();
      return res.status(404).json({
        mensaje: 'El ciclo origen o el ciclo destino no existe.',
      });
    }

    // 2. Obtener grados del ciclo origen y del ciclo destino (ciclos_escolares → grados)
    const [gradosOrigen] = await conn.execute(
      `SELECT id_grado, nombre_grado, orden
         FROM grados
        WHERE id_ciclo = ? AND estatus = TRUE
        ORDER BY orden ASC`,
      [idCicloOrigen]
    );

    if (gradosOrigen.length === 0) {
      await conn.rollback();
      return res.status(400).json({
        mensaje: 'El ciclo origen no tiene grados académicos configurados.',
      });
    }

    const [gradosDestino] = await conn.execute(
      `SELECT id_grado, nombre_grado, orden
         FROM grados
        WHERE id_ciclo = ? AND estatus = TRUE
        ORDER BY orden ASC`,
      [idCicloDestino]
    );

    const ultimoGrado = gradosOrigen[gradosOrigen.length - 1];
    const ultimoOrden = ultimoGrado.orden;
    const gradoDestinoPorOrden = new Map(gradosDestino.map((g) => [g.orden, g]));

    // 3. Obtener secciones del ciclo destino (grados → secciones) y su ocupación actual
    const [seccionesDestino] = await conn.execute(
      `SELECT s.id_seccion, s.id_grado, s.id_turno, s.letra, s.cupo_maximo,
              COUNT(i.id_inscripcion) AS ocupados
         FROM secciones s
         JOIN grados g ON g.id_grado = s.id_grado
    LEFT JOIN inscripciones i ON i.id_seccion = s.id_seccion
                             AND i.estatus_inscripcion IN ('POR_CONFIRMAR', 'INSCRITO')
                             AND i.estatus    = TRUE
        WHERE g.id_ciclo = ? AND g.estatus = TRUE AND s.estatus = TRUE
     GROUP BY s.id_seccion, s.id_grado, s.id_turno, s.letra, s.cupo_maximo
     ORDER BY s.letra ASC, s.id_seccion ASC`,
      [idCicloDestino]
    );

    const seccionesPool = seccionesDestino.map((s) => ({
      ...s,
      ocupados: Number(s.ocupados),
      cupo_maximo: Number(s.cupo_maximo),
    }));

    // 4. Pre-cargar estudiantes ya inscritos en el ciclo destino (inscripciones → secciones → grados)
    const [existentesDestino] = await conn.execute(
      `SELECT i.id_estudiante
         FROM inscripciones i
         JOIN secciones s ON s.id_seccion = i.id_seccion
         JOIN grados g    ON g.id_grado   = s.id_grado
        WHERE g.id_ciclo = ? AND i.estatus = TRUE`,
      [idCicloDestino]
    );
    const yaEnDestino = new Set(existentesDestino.map((r) => r.id_estudiante));

    // 5. Consultar estudiantes INSCRITO en el ciclo origen
    const [inscritosOrigen] = await conn.execute(
      `SELECT i.id_inscripcion, i.id_estudiante, i.checklist_documentos,
              s.id_grado, s.id_turno, s.letra,
              g.nombre_grado, g.orden,
              e.cedula_escolar,
              e.primer_nombre, e.segundo_nombre, e.primer_apellido, e.segundo_apellido,
              CONCAT_WS(' ', e.primer_nombre, e.segundo_nombre) AS nombres,
              CONCAT_WS(' ', e.primer_apellido, e.segundo_apellido) AS apellidos
         FROM inscripciones i
         JOIN secciones s   ON s.id_seccion    = i.id_seccion
         JOIN grados g      ON g.id_grado      = s.id_grado
         JOIN estudiantes e ON e.id_estudiante = i.id_estudiante
        WHERE g.id_ciclo = ?
          AND i.estatus_inscripcion = 'INSCRITO'
          AND i.estatus = TRUE
          AND s.estatus = TRUE
          AND g.estatus = TRUE
        ORDER BY g.orden ASC, e.primer_apellido ASC, e.primer_nombre ASC`,
      [idCicloOrigen]
    );

    const promovidos = [];
    const egresados = [];
    let omitidosDuplicados = 0;

    for (const est of inscritosOrigen) {
      // Caso A: último grado (6to Grado) → EGRESADO
      if (est.orden === ultimoOrden) {
        await conn.execute(
          `UPDATE inscripciones
              SET estatus_inscripcion = 'EGRESADO'
            WHERE id_inscripcion = ?`,
          [est.id_inscripcion]
        );
        egresados.push({
          id_estudiante: est.id_estudiante,
          cedula_escolar: est.cedula_escolar,
          primer_nombre: est.primer_nombre,
          primer_apellido: est.primer_apellido,
          nombres: est.nombres,
          apellidos: est.apellidos,
          grado_egreso: est.nombre_grado,
        });
        continue;
      }

      // Caso B: promover al grado siguiente (orden + 1) en ciclo destino
      if (yaEnDestino.has(est.id_estudiante)) {
        omitidosDuplicados++;
        continue;
      }

      const ordenDestino = est.orden + 1;
      const gradoDestino = gradoDestinoPorOrden.get(ordenDestino);

      if (!gradoDestino) {
        await conn.rollback();
        return res.status(400).json({
          mensaje: `No existe un grado con orden ${ordenDestino} en el ciclo destino para promover desde ${est.nombre_grado}.`,
        });
      }

      const candidatas = seccionesPool.filter(
        (s) => s.id_grado === gradoDestino.id_grado && s.ocupados < s.cupo_maximo
      );
      const secDestino =
        candidatas.find((s) => s.id_turno === est.id_turno && s.letra === est.letra) ||
        candidatas[0];

      if (!secDestino) {
        await conn.rollback();
        return res.status(400).json({
          mensaje: `No hay secciones con cupo disponible en ${gradoDestino.nombre_grado} (orden ${ordenDestino}) del ciclo destino.`,
        });
      }

      const checklistJson =
        typeof est.checklist_documentos === 'string'
          ? est.checklist_documentos
          : JSON.stringify(est.checklist_documentos || {});

      const [insRes] = await conn.execute(
        `INSERT INTO inscripciones
           (id_estudiante, id_seccion, id_usuario_secretaria,
            estatus_inscripcion, checklist_documentos, documentos_completos, estatus)
         VALUES (?, ?, ?, 'POR_CONFIRMAR', ?, FALSE, TRUE)`,
        [
          est.id_estudiante,
          secDestino.id_seccion,
          req.usuario.id_usuario,
          checklistJson,
        ]
      );

      secDestino.ocupados++;
      yaEnDestino.add(est.id_estudiante);

      promovidos.push({
        id_inscripcion_nueva: insRes.insertId,
        id_estudiante: est.id_estudiante,
        cedula_escolar: est.cedula_escolar,
        primer_nombre: est.primer_nombre,
        primer_apellido: est.primer_apellido,
        nombres: est.nombres,
        apellidos: est.apellidos,
        grado_origen: est.nombre_grado,
        grado_destino: gradoDestino.nombre_grado,
        id_seccion_destino: secDestino.id_seccion,
        estatus_inscripcion: 'POR_CONFIRMAR',
        estatus: 'POR_CONFIRMAR',
      });
    }

    await conn.commit();

    return res.json({
      mensaje: 'Promoción anual ejecutada exitosamente.',
      id_ciclo_origen: idCicloOrigen,
      id_ciclo_destino: idCicloDestino,
      ultimo_grado: { nombre: ultimoGrado.nombre_grado, orden: ultimoOrden },
      total_promovidos: promovidos.length,
      total_egresados: egresados.length,
      omitidos_duplicados: omitidosDuplicados,
      promovidos,
      egresados,
    });
  } catch (error) {
    await conn.rollback();
    console.error('Error en promoverCiclo:', error.message);
    return res.status(500).json({ mensaje: 'Error interno del servidor.' });
  } finally {
    conn.release();
  }
}

/**
 * DELETE /api/ciclos/:id/depurar-pendientes
 * Solo DIRECTOR.
 * Elimina las pre-inscripciones del ciclo (:id) que quedaron en estatus_inscripcion = 'POR_CONFIRMAR'.
 */
async function depurarPendientes(req, res) {
  try {
    const idCiclo = Number(req.params.id);

    const [ciclos] = await pool.execute(
      `SELECT id_ciclo, nombre FROM ciclos_escolares WHERE id_ciclo = ? AND estatus = TRUE LIMIT 1`,
      [idCiclo]
    );
    if (ciclos.length === 0) {
      return res.status(404).json({ mensaje: 'Ciclo escolar no encontrado.' });
    }

    const [result] = await pool.execute(
      `DELETE i
         FROM inscripciones i
         JOIN secciones s ON s.id_seccion = i.id_seccion
         JOIN grados g    ON g.id_grado   = s.id_grado
        WHERE g.id_ciclo = ? AND i.estatus_inscripcion = 'POR_CONFIRMAR'`,
      [idCiclo]
    );

    return res.json({
      mensaje: 'Pre-inscripciones pendientes depuradas exitosamente.',
      id_ciclo: idCiclo,
      eliminados: result.affectedRows,
    });
  } catch (error) {
    console.error('Error en depurarPendientes:', error.message);
    if (error.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(409).json({
        mensaje: 'No se pueden eliminar algunas pre-inscripciones porque tienen registros académicos asociados.',
      });
    }
    return res.status(500).json({ mensaje: 'Error interno del servidor.' });
  }
}

module.exports = {
  listarCiclos,
  obtenerCicloActivo,
  crearCiclo,
  promoverCiclo,
  depurarPendientes,
};
