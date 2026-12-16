// src/controllers/estadisticas.controller.js
// Estadísticas institucionales por ciclo escolar (jerarquía ciclos → grados → secciones → inscripciones)

const { pool } = require('../config/db');

/**
 * GET /api/estadisticas/resumen?id_ciclo=N
 * DIRECTOR y SECRETARIA.
 */
async function obtenerResumen(req, res) {
  try {
    let cicloRow;

    if (req.query.id_ciclo) {
      const [rows] = await pool.execute(
        `SELECT id_ciclo,
                nombre,
                activo,
                CASE WHEN activo THEN 'ACTIVO' ELSE 'CERRADO' END AS estado,
                fecha_inicio,
                fecha_cierre
           FROM ciclos_escolares
          WHERE id_ciclo = ? AND estatus = TRUE
          LIMIT 1`,
        [req.query.id_ciclo]
      );
      if (rows.length === 0) {
        return res.status(404).json({ mensaje: 'Ciclo escolar no encontrado.' });
      }
      cicloRow = rows[0];
    } else {
      const [rows] = await pool.execute(
        `SELECT id_ciclo,
                nombre,
                activo,
                CASE WHEN activo THEN 'ACTIVO' ELSE 'CERRADO' END AS estado,
                fecha_inicio,
                fecha_cierre
           FROM ciclos_escolares
          WHERE activo = TRUE AND estatus = TRUE
          LIMIT 1`
      );
      if (rows.length === 0) {
        return res.status(404).json({ mensaje: 'No hay un ciclo escolar activo.' });
      }
      cicloRow = rows[0];
    }

    const idCiclo = cicloRow.id_ciclo;

    // 1. Totales de matrícula activa, sexo y documentos
    const [totalesRows] = await pool.execute(
      `SELECT COUNT(*) AS total_inscritos,
              COALESCE(SUM(CASE WHEN e.sexo = 'M' THEN 1 ELSE 0 END), 0) AS total_m,
              COALESCE(SUM(CASE WHEN e.sexo = 'F' THEN 1 ELSE 0 END), 0) AS total_f,
              COALESCE(SUM(CASE WHEN i.documentos_completos = TRUE THEN 1 ELSE 0 END), 0) AS docs_completos,
              COALESCE(SUM(CASE WHEN i.documentos_completos = FALSE THEN 1 ELSE 0 END), 0) AS docs_pendientes
         FROM inscripciones i
         JOIN estudiantes e ON e.id_estudiante = i.id_estudiante
         JOIN secciones s   ON s.id_seccion    = i.id_seccion
         JOIN grados g      ON g.id_grado      = s.id_grado
        WHERE g.id_ciclo = ?
          AND i.estatus_inscripcion IN ('POR_CONFIRMAR', 'INSCRITO')
          AND i.estatus = TRUE
          AND s.estatus = TRUE
          AND g.estatus = TRUE
          AND e.estatus = TRUE`,
      [idCiclo]
    );
    const t = totalesRows[0];

    const totalInscritos = Number(t.total_inscritos);
    const totalM = Number(t.total_m);
    const totalF = Number(t.total_f);
    const docsCompletos = Number(t.docs_completos);
    const docsPendientes = Number(t.docs_pendientes);

    const porcentajeCompletos = totalInscritos > 0
      ? Number(((docsCompletos / totalInscritos) * 100).toFixed(2))
      : 0;
    const porcentajePendientes = totalInscritos > 0
      ? Number(((docsPendientes / totalInscritos) * 100).toFixed(2))
      : 0;

    // 2. Desglose por estatus_inscripcion
    const [estatusRows] = await pool.execute(
      `SELECT i.estatus_inscripcion, COUNT(*) AS cantidad
         FROM inscripciones i
         JOIN secciones s ON s.id_seccion = i.id_seccion
         JOIN grados g    ON g.id_grado   = s.id_grado
        WHERE g.id_ciclo = ? AND i.estatus = TRUE AND s.estatus = TRUE AND g.estatus = TRUE
        GROUP BY i.estatus_inscripcion`,
      [idCiclo]
    );
    const desgloseEstatus = {
      POR_CONFIRMAR: 0,
      INSCRITO: 0,
      RETIRADO: 0,
      EGRESADO: 0,
    };
    for (const row of estatusRows) {
      desgloseEstatus[row.estatus_inscripcion] = Number(row.cantidad);
    }

    // 3. Grados y secciones del ciclo (ciclos_escolares → grados → secciones → inscripciones)
    const [gradosRows] = await pool.execute(
      `SELECT id_grado, nombre_grado, orden
         FROM grados
        WHERE id_ciclo = ? AND estatus = TRUE
        ORDER BY orden ASC`,
      [idCiclo]
    );

    const [seccionesRows] = await pool.execute(
      `SELECT s.id_seccion,
              s.id_grado,
              g.nombre_grado,
              g.orden AS orden_grado,
              s.id_turno,
              t.nombre_turno,
              s.letra,
              s.cupo_maximo,
              COUNT(i.id_inscripcion) AS ocupados
         FROM secciones s
         JOIN grados g ON g.id_grado = s.id_grado
         JOIN turnos t ON t.id_turno = s.id_turno
    LEFT JOIN inscripciones i ON i.id_seccion = s.id_seccion
                             AND i.estatus_inscripcion IN ('POR_CONFIRMAR', 'INSCRITO')
                             AND i.estatus    = TRUE
        WHERE g.id_ciclo = ? AND g.estatus = TRUE AND s.estatus = TRUE
     GROUP BY s.id_seccion, s.id_grado, g.nombre_grado, g.orden,
              s.id_turno, t.nombre_turno, s.letra, s.cupo_maximo
     ORDER BY g.orden ASC, s.letra ASC`,
      [idCiclo]
    );

    const matriculaPorSeccion = seccionesRows.map((s) => {
      const ocupados = Number(s.ocupados);
      const cupoMaximo = Number(s.cupo_maximo);
      return {
        id_seccion: s.id_seccion,
        id_grado: s.id_grado,
        nombre_grado: s.nombre_grado,
        orden_grado: s.orden_grado,
        turno: s.nombre_turno,
        letra: s.letra,
        ocupados,
        cupo_maximo: cupoMaximo,
        disponibles: Math.max(0, cupoMaximo - ocupados),
        porcentaje_ocupacion: cupoMaximo > 0
          ? Number(((ocupados / cupoMaximo) * 100).toFixed(2))
          : 0,
      };
    });

    const matriculaPorGrado = gradosRows.map((g) => {
      const secs = matriculaPorSeccion.filter((s) => s.id_grado === g.id_grado);
      const inscritos = secs.reduce((acc, s) => acc + s.ocupados, 0);
      const cupoTotal = secs.reduce((acc, s) => acc + s.cupo_maximo, 0);
      return {
        id_grado: g.id_grado,
        nombre_grado: g.nombre_grado,
        orden: g.orden,
        total_secciones: secs.length,
        inscritos,
        cupo_total: cupoTotal,
        porcentaje_ocupacion: cupoTotal > 0
          ? Number(((inscritos / cupoTotal) * 100).toFixed(2))
          : 0,
      };
    });

    // 4. Alertas sin atender (leida = FALSE)
    const [alertasRows] = await pool.execute(
      `SELECT COUNT(*) AS alertas_sin_atender
         FROM alertas_sistema
        WHERE id_ciclo = ? AND leida = FALSE AND estatus = TRUE`,
      [idCiclo]
    );

    return res.json({
      ciclo: cicloRow,
      total_inscritos: totalInscritos,
      desglose_estatus: desgloseEstatus,
      desglose_sexo: {
        M: totalM,
        F: totalF,
      },
      documentos: {
        completos: docsCompletos,
        pendientes: docsPendientes,
        porcentaje_completos: porcentajeCompletos,
        porcentaje_pendientes: porcentajePendientes,
      },
      matricula_por_grado: matriculaPorGrado,
      matricula_por_seccion: matriculaPorSeccion,
      alertas_sin_atender: Number(alertasRows[0].alertas_sin_atender),
    });
  } catch (error) {
    console.error('Error en obtenerResumen:', error.message);
    return res.status(500).json({ mensaje: 'Error interno del servidor.' });
  }
}

module.exports = { obtenerResumen };
