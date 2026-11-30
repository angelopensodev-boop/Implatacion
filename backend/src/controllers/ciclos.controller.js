// src/controllers/ciclos.controller.js
// CRUD de ciclos_escolares

const { pool } = require('../config/db');

/**
 * GET /api/ciclos
 * Lista todos los ciclos escolares ordenados del más reciente al más antiguo.
 */
async function listarCiclos(req, res) {
  try {
    const [rows] = await pool.execute(
      `SELECT id_ciclo, nombre, correo_google, drive_root_id,
              estado, fecha_inicio, fecha_cierre
         FROM ciclos_escolares
        ORDER BY fecha_inicio DESC`
    );
    return res.json(rows);
  } catch (error) {
    console.error('Error en listarCiclos:', error.message);
    return res.status(500).json({ mensaje: 'Error interno del servidor.' });
  }
}

/**
 * GET /api/ciclos/activo
 * Devuelve el ciclo escolar actualmente activo.
 */
async function obtenerCicloActivo(req, res) {
  try {
    const [rows] = await pool.execute(
      `SELECT id_ciclo, nombre, correo_google, drive_root_id,
              drive_carpetas_json, estado, fecha_inicio, fecha_cierre
         FROM ciclos_escolares
        WHERE estado = 'ACTIVO'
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
 * Solo DIRECTOR. Crea un nuevo ciclo escolar.
 * Si estado = 'ACTIVO', cierra el ciclo activo anterior dentro de una transacción.
 * Body: { nombre, correo_google, estado, fecha_inicio }
 */
async function crearCiclo(req, res) {
  const conn = await pool.getConnection();
  try {
    const { nombre, correo_google, estado, fecha_inicio } = req.body;

    // Validaciones
    if (!nombre || !correo_google || !fecha_inicio) {
      return res.status(400).json({
        mensaje: 'nombre, correo_google y fecha_inicio son obligatorios.',
      });
    }

    const estadoFinal = estado || 'ACTIVO';
    if (!['ACTIVO', 'CERRADO'].includes(estadoFinal)) {
      return res.status(400).json({
        mensaje: "estado debe ser 'ACTIVO' o 'CERRADO'.",
      });
    }

    await conn.beginTransaction();

    // Si se marca como ACTIVO, cerrar el ciclo activo anterior
    if (estadoFinal === 'ACTIVO') {
      await conn.execute(
        `UPDATE ciclos_escolares
            SET estado = 'CERRADO',
                fecha_cierre = CURDATE()
          WHERE estado = 'ACTIVO'`
      );
    }

    const [result] = await conn.execute(
      `INSERT INTO ciclos_escolares (nombre, correo_google, estado, fecha_inicio)
       VALUES (?, ?, ?, ?)`,
      [nombre, correo_google, estadoFinal, fecha_inicio]
    );

    await conn.commit();

    return res.status(201).json({
      mensaje: 'Ciclo escolar creado exitosamente.',
      id_ciclo: result.insertId,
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

module.exports = { listarCiclos, obtenerCicloActivo, crearCiclo };
