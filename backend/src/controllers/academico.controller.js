// src/controllers/academico.controller.js
// Grados y Secciones – Estructura académica

const { pool } = require('../config/db');

// ═══════════════════════════════════════════════
// GRADOS
// ═══════════════════════════════════════════════

/**
 * GET /api/grados?id_ciclo=N
 * Lista grados de un ciclo. Si no se envía id_ciclo, usa el ciclo activo.
 */
async function listarGrados(req, res) {
  try {
    let idCiclo = req.query.id_ciclo;

    if (!idCiclo) {
      const [activo] = await pool.execute(
        `SELECT id_ciclo FROM ciclos_escolares WHERE estado = 'ACTIVO' LIMIT 1`
      );
      if (activo.length === 0) {
        return res.status(404).json({ mensaje: 'No hay un ciclo escolar activo.' });
      }
      idCiclo = activo[0].id_ciclo;
    }

    const [rows] = await pool.execute(
      `SELECT id_grado, id_ciclo, nombre, orden
         FROM grados
        WHERE id_ciclo = ?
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
 * Solo DIRECTOR. Crea un grado en el ciclo activo.
 * Body: { nombre, orden }  o  { id_ciclo, nombre, orden }
 */
async function crearGrado(req, res) {
  try {
    let { id_ciclo, nombre, orden } = req.body;

    if (!nombre || orden === undefined) {
      return res.status(400).json({ mensaje: 'nombre y orden son obligatorios.' });
    }

    if (!id_ciclo) {
      const [activo] = await pool.execute(
        `SELECT id_ciclo FROM ciclos_escolares WHERE estado = 'ACTIVO' LIMIT 1`
      );
      if (activo.length === 0) {
        return res.status(404).json({ mensaje: 'No hay un ciclo escolar activo.' });
      }
      id_ciclo = activo[0].id_ciclo;
    }

    const [result] = await pool.execute(
      `INSERT INTO grados (id_ciclo, nombre, orden) VALUES (?, ?, ?)`,
      [id_ciclo, nombre, orden]
    );

    return res.status(201).json({
      mensaje: 'Grado creado exitosamente.',
      id_grado: result.insertId,
    });
  } catch (error) {
    console.error('Error en crearGrado:', error.message);
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ mensaje: 'Ya existe un grado con ese nombre u orden en este ciclo.' });
    }
    return res.status(500).json({ mensaje: 'Error interno del servidor.' });
  }
}

// ═══════════════════════════════════════════════
// SECCIONES
// ═══════════════════════════════════════════════

/**
 * GET /api/secciones?id_ciclo=N
 * DIRECTOR y SECRETARIA. Lista secciones con grado, turno, docente y conteo de inscritos.
 */
async function listarSecciones(req, res) {
  try {
    let idCiclo = req.query.id_ciclo;

    if (!idCiclo) {
      const [activo] = await pool.execute(
        `SELECT id_ciclo FROM ciclos_escolares WHERE estado = 'ACTIVO' LIMIT 1`
      );
      if (activo.length === 0) {
        return res.status(404).json({ mensaje: 'No hay un ciclo escolar activo.' });
      }
      idCiclo = activo[0].id_ciclo;
    }

    const [rows] = await pool.execute(
      `SELECT s.id_seccion,
              s.id_ciclo,
              s.id_grado,
              g.nombre       AS nombre_grado,
              g.orden        AS orden_grado,
              s.id_turno,
              t.nombre_turno,
              s.letra,
              s.cupo_maximo,
              s.id_usuario_docente,
              CONCAT(u.nombres, ' ', u.apellidos) AS nombre_docente,
              s.creada_por_secretaria,
              COUNT(i.id_inscripcion) AS inscritos_actual
         FROM secciones s
         JOIN grados  g ON g.id_grado = s.id_grado AND g.id_ciclo = s.id_ciclo
         JOIN turnos  t ON t.id_turno = s.id_turno
    LEFT JOIN usuarios u ON u.id_usuario = s.id_usuario_docente
    LEFT JOIN inscripciones i ON i.id_seccion = s.id_seccion
                             AND i.id_ciclo   = s.id_ciclo
                             AND i.estatus IN ('POR_CONFIRMAR', 'INSCRITO')
        WHERE s.id_ciclo = ?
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
 * DIRECTOR y SECRETARIA. Crea una sección.
 * Si la crea SECRETARIA → inserta alerta en alertas_sistema (NUEVA_SECCION_SECRETARIA)
 * al DIRECTOR.
 * Body: { id_grado, id_turno, letra, cupo_maximo?, id_usuario_docente? }
 */
async function crearSeccion(req, res) {
  const conn = await pool.getConnection();
  try {
    const { id_grado, id_turno, letra, cupo_maximo, id_usuario_docente } = req.body;

    if (!id_grado || !id_turno || !letra) {
      return res.status(400).json({
        mensaje: 'id_grado, id_turno y letra son obligatorios.',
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

    const esSecretaria = req.usuario.nombre_rol === 'SECRETARIA';

    await conn.beginTransaction();

    const [result] = await conn.execute(
      `INSERT INTO secciones
         (id_ciclo, id_grado, id_turno, letra, cupo_maximo, id_usuario_docente, creada_por_secretaria)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        idCiclo,
        id_grado,
        id_turno,
        letra,
        cupo_maximo || 30,
        id_usuario_docente || null,
        esSecretaria,
      ]
    );

    // Si la creó la SECRETARIA → alerta al DIRECTOR
    if (esSecretaria) {
      // Buscar id_tipo_alerta para 'NUEVA_SECCION_SECRETARIA'
      const [tipos] = await conn.execute(
        `SELECT id_tipo_alerta FROM tipos_alerta WHERE nombre_tipo = 'NUEVA_SECCION_SECRETARIA' LIMIT 1`
      );

      // Buscar usuario(s) con rol DIRECTOR
      const [directores] = await conn.execute(
        `SELECT u.id_usuario
           FROM usuarios u
           JOIN roles r ON r.id_rol = u.id_rol
          WHERE r.nombre_rol = 'DIRECTOR' AND u.activo = TRUE`
      );

      if (tipos.length > 0 && directores.length > 0) {
        const idTipoAlerta = tipos[0].id_tipo_alerta;

        for (const dir of directores) {
          await conn.execute(
            `INSERT INTO alertas_sistema
               (id_ciclo, id_usuario_destino, id_tipo_alerta, titulo, mensaje, metadata_json)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [
              idCiclo,
              dir.id_usuario,
              idTipoAlerta,
              'Nueva sección creada por Secretaría',
              `La Secretaría ${req.usuario.nombre_usuario} ha creado la sección "${letra}" en el grado ID ${id_grado}.`,
              JSON.stringify({
                id_seccion: result.insertId,
                id_grado,
                letra,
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
      return res.status(409).json({ mensaje: 'Ya existe una sección con esa combinación de grado, letra y turno.' });
    }
    return res.status(500).json({ mensaje: 'Error interno del servidor.' });
  } finally {
    conn.release();
  }
}

module.exports = { listarGrados, crearGrado, listarSecciones, crearSeccion };
