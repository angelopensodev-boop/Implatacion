// src/controllers/academico.controller.js
// Grados (por ciclo escolar) y Secciones (por grado en cascada)

const { pool } = require('../config/db');

// ═══════════════════════════════════════════════
// GRADOS (ciclos_escolares → grados)
// ═══════════════════════════════════════════════

/**
 * GET /api/grados?id_ciclo=N
 * Lista los grados académicos asociados al ciclo indicado (o al ciclo activo por defecto).
 */
async function listarGrados(req, res) {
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
      `SELECT id_grado,
              id_ciclo,
              nombre_grado,
              nombre_grado AS nombre,
              orden,
              estatus
         FROM grados
        WHERE id_ciclo = ? AND estatus = TRUE
        ORDER BY orden ASC`,
      [idCiclo]
    );

    return res.json({ id_ciclo: Number(idCiclo), grados: rows });
  } catch (error) {
    console.error('Error en listarGrados:', error.message);
    return res.status(500).json({ mensaje: 'Error interno del servidor.' });
  }
}

/**
 * POST /api/grados
 * Solo DIRECTOR. Crea un grado académico en el ciclo activo (ciclos_escolares → grados).
 * Body: { nombre_grado, orden, id_ciclo? }  (acepta nombre como alias compatible)
 */
async function crearGrado(req, res) {
  try {
    const { nombre_grado, nombre, orden, id_ciclo: idCicloBody } = req.body;
    const nombreFinal = (nombre_grado || nombre || '').trim();

    if (!nombreFinal || orden === undefined || orden === null || orden === '') {
      return res.status(400).json({ mensaje: 'nombre_grado y orden son obligatorios.' });
    }

    if (nombreFinal.length > 20) {
      return res.status(400).json({ mensaje: 'nombre_grado no puede exceder los 20 caracteres.' });
    }

    let idCiclo = idCicloBody;
    if (idCiclo) {
      const [existe] = await pool.execute(
        `SELECT id_ciclo FROM ciclos_escolares WHERE id_ciclo = ? AND estatus = TRUE LIMIT 1`,
        [idCiclo]
      );
      if (existe.length === 0) {
        return res.status(404).json({ mensaje: 'Ciclo escolar no encontrado.' });
      }
    } else {
      const [activo] = await pool.execute(
        `SELECT id_ciclo FROM ciclos_escolares WHERE activo = TRUE AND estatus = TRUE LIMIT 1`
      );
      if (activo.length === 0) {
        return res.status(404).json({ mensaje: 'No hay un ciclo escolar activo.' });
      }
      idCiclo = activo[0].id_ciclo;
    }

    const [result] = await pool.execute(
      `INSERT INTO grados (id_ciclo, nombre_grado, orden, estatus) VALUES (?, ?, ?, TRUE)`,
      [idCiclo, nombreFinal, Number(orden)]
    );

    return res.status(201).json({
      mensaje: 'Grado creado exitosamente.',
      id_grado: result.insertId,
      id_ciclo: Number(idCiclo),
    });
  } catch (error) {
    console.error('Error en crearGrado:', error.message);
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        mensaje: 'Ya existe un grado con ese nombre u orden en este ciclo escolar.',
      });
    }
    return res.status(500).json({ mensaje: 'Error interno del servidor.' });
  }
}

// ═══════════════════════════════════════════════
// SECCIONES (grados → secciones; sin id_ciclo redundante)
// ═══════════════════════════════════════════════

/**
 * GET /api/secciones?id_ciclo=N
 * DIRECTOR y SECRETARIA. Lista secciones del ciclo (activo por defecto) uniendo grados → ciclos_escolares.
 */
async function listarSecciones(req, res) {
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
      `SELECT s.id_seccion,
              g.id_ciclo,
              s.id_grado,
              g.nombre_grado,
              g.orden        AS orden_grado,
              s.id_turno,
              t.nombre_turno,
              s.letra,
              s.cupo_maximo,
              s.id_usuario_docente,
              NULLIF(CONCAT_WS(' ', u.primer_nombre, u.segundo_nombre, u.primer_apellido, u.segundo_apellido), '') AS nombre_docente,
              s.creada_por_secretaria,
              s.horarios_json,
              s.estatus,
              COUNT(i.id_inscripcion) AS inscritos_actual
         FROM secciones s
         JOIN grados  g ON g.id_grado = s.id_grado
         JOIN turnos  t ON t.id_turno = s.id_turno
    LEFT JOIN usuarios u ON u.id_usuario = s.id_usuario_docente
    LEFT JOIN inscripciones i ON i.id_seccion = s.id_seccion
                             AND i.estatus_inscripcion IN ('POR_CONFIRMAR', 'INSCRITO')
                             AND i.estatus    = TRUE
        WHERE g.id_ciclo = ? AND g.estatus = TRUE AND s.estatus = TRUE
     GROUP BY s.id_seccion
     ORDER BY g.orden ASC, s.letra ASC`,
      [idCiclo]
    );

    return res.json({ id_ciclo: Number(idCiclo), secciones: rows });
  } catch (error) {
    console.error('Error en listarSecciones:', error.message);
    return res.status(500).json({ mensaje: 'Error interno del servidor.' });
  }
}

/**
 * POST /api/secciones
 * DIRECTOR y SECRETARIA. Crea una sección enlazada únicamente a grados(id_grado) del ciclo activo.
 * Si la crea SECRETARIA → inserta alerta NUEVA_SECCION_SECRETARIA al DIRECTOR.
 * Body: { id_grado, id_turno, letra, cupo_maximo?, id_usuario_docente?, horarios_json? }
 */
async function crearSeccion(req, res) {
  const conn = await pool.getConnection();
  try {
    const { id_grado, id_turno, letra, cupo_maximo, id_usuario_docente, horarios_json } = req.body;

    if (!id_grado || !id_turno || !letra) {
      return res.status(400).json({
        mensaje: 'id_grado, id_turno y letra son obligatorios.',
      });
    }

    const [activo] = await conn.execute(
      `SELECT id_ciclo FROM ciclos_escolares WHERE activo = TRUE AND estatus = TRUE LIMIT 1`
    );
    if (activo.length === 0) {
      return res.status(404).json({ mensaje: 'No hay un ciclo escolar activo.' });
    }
    const idCiclo = activo[0].id_ciclo;

    const [gradoRows] = await conn.execute(
      `SELECT id_grado, nombre_grado
         FROM grados
        WHERE id_grado = ? AND id_ciclo = ? AND estatus = TRUE
        LIMIT 1`,
      [id_grado, idCiclo]
    );
    if (gradoRows.length === 0) {
      return res.status(400).json({
        mensaje: 'El grado seleccionado no existe o no pertenece al ciclo escolar activo.',
      });
    }

    const esSecretaria = req.usuario.nombre_rol === 'SECRETARIA';
    const letraNormalizada = String(letra).trim().toUpperCase();
    const horariosSerializado = horarios_json
      ? typeof horarios_json === 'string'
        ? horarios_json
        : JSON.stringify(horarios_json)
      : null;

    await conn.beginTransaction();

    const [result] = await conn.execute(
      `INSERT INTO secciones
         (id_grado, id_turno, letra, cupo_maximo, id_usuario_docente,
          creada_por_secretaria, horarios_json, estatus)
       VALUES (?, ?, ?, ?, ?, ?, ?, TRUE)`,
      [
        id_grado,
        id_turno,
        letraNormalizada,
        cupo_maximo || 30,
        id_usuario_docente || null,
        esSecretaria,
        horariosSerializado,
      ]
    );

    if (esSecretaria) {
      const [tipos] = await conn.execute(
        `SELECT id_tipo_alerta FROM tipos_alerta
          WHERE nombre_tipo = 'NUEVA_SECCION_SECRETARIA' AND estatus = TRUE LIMIT 1`
      );

      const [directores] = await conn.execute(
        `SELECT u.id_usuario
           FROM usuarios u
           JOIN roles r ON r.id_rol = u.id_rol
          WHERE r.nombre_rol = 'DIRECTOR' AND u.activo = TRUE AND u.estatus = TRUE`
      );

      if (tipos.length > 0 && directores.length > 0) {
        const idTipoAlerta = tipos[0].id_tipo_alerta;

        for (const dir of directores) {
          await conn.execute(
            `INSERT INTO alertas_sistema
               (id_ciclo, id_usuario_destino, id_tipo_alerta, titulo, mensaje, metadata_json, estatus)
             VALUES (?, ?, ?, ?, ?, ?, TRUE)`,
            [
              idCiclo,
              dir.id_usuario,
              idTipoAlerta,
              'Nueva sección creada por Secretaría',
              `La Secretaría ${req.usuario.nombre_usuario} ha creado la sección "${letraNormalizada}" en ${gradoRows[0].nombre_grado}.`,
              JSON.stringify({
                id_seccion: result.insertId,
                id_grado,
                letra: letraNormalizada,
                creada_por: req.usuario.id_usuario,
              }),
            ]
          );
        }
      }
    }

    await conn.commit();

    return res.status(201).json({
      mensaje: 'Sección creada exitosamente.',
      id_seccion: result.insertId,
      alerta_generada: esSecretaria,
    });
  } catch (error) {
    await conn.rollback();
    console.error('Error en crearSeccion:', error.message);
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        mensaje: 'Ya existe una sección con esa combinación de grado, letra y turno.',
      });
    }
    return res.status(500).json({ mensaje: 'Error interno del servidor.' });
  } finally {
    conn.release();
  }
}

module.exports = { listarGrados, crearGrado, listarSecciones, crearSeccion };
