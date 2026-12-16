// src/controllers/alertas.controller.js
// Gestión de alertas del sistema

const { pool } = require('../config/db');

/**
 * GET /api/alertas?leida=0|1
 * Lista alertas activas para DIRECTOR y SECRETARIA.
 * ?leida=0 → pendientes, ?leida=1 → atendidas, sin filtro → todas.
 */
async function listarAlertas(req, res) {
  try {
    const { leida } = req.query;

    let sql = `
      SELECT a.id_alerta,
             a.id_ciclo,
             c.nombre AS nombre_ciclo,
             a.id_usuario_destino,
             CONCAT_WS(' ', u.primer_nombre, u.segundo_nombre, u.primer_apellido, u.segundo_apellido) AS destino_nombre,
             a.id_tipo_alerta,
             ta.nombre_tipo AS tipo_alerta,
             a.titulo,
             a.mensaje,
             a.metadata_json,
             a.leida,
             a.creada_en,
             a.estatus
        FROM alertas_sistema a
        JOIN ciclos_escolares c ON c.id_ciclo        = a.id_ciclo
        JOIN usuarios u         ON u.id_usuario      = a.id_usuario_destino
        JOIN tipos_alerta ta    ON ta.id_tipo_alerta = a.id_tipo_alerta
       WHERE a.estatus = TRUE`;
    const params = [];

    if (leida !== undefined) {
      sql += ` AND a.leida = ?`;
      params.push(Number(leida));
    }

    sql += ` ORDER BY a.creada_en DESC`;

    const [rows] = await pool.execute(sql, params);
    return res.json(rows);
  } catch (error) {
    console.error('Error en listarAlertas:', error.message);
    return res.status(500).json({ mensaje: 'Error interno del servidor.' });
  }
}

/**
 * PATCH /api/alertas/:id/atender
 * Marca una alerta como atendida (leida = TRUE).
 */
async function atenderAlerta(req, res) {
  try {
    const { id } = req.params;

    const [result] = await pool.execute(
      `UPDATE alertas_sistema SET leida = TRUE WHERE id_alerta = ? AND estatus = TRUE`,
      [id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ mensaje: 'Alerta no encontrada.' });
    }

    return res.json({ mensaje: 'Alerta marcada como atendida.', id_alerta: Number(id) });
  } catch (error) {
    console.error('Error en atenderAlerta:', error.message);
    return res.status(500).json({ mensaje: 'Error interno del servidor.' });
  }
}

module.exports = { listarAlertas, atenderAlerta };
