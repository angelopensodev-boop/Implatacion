// src/controllers/portal.controller.js
// Lectura pública de la configuración del portal

const { pool } = require('../config/db');

async function getPortal(req, res) {
  try {
    const [rows] = await pool.execute(
      `SELECT nombre_institucion,
              mision,
              vision,
              informacion_adicional,
              galeria_fotos,
              ultima_actualizacion,
              estatus
         FROM configuracion_portal
        WHERE id_configuracion = 1 AND estatus = TRUE`
    );

    if (rows.length === 0) {
      return res.status(404).json({ mensaje: 'Configuración del portal no encontrada.' });
    }

    return res.json(rows[0]);
  } catch (error) {
    console.error('Error en getPortal:', error.message);
    return res.status(500).json({ mensaje: 'Error interno del servidor.' });
  }
}

module.exports = { getPortal };
