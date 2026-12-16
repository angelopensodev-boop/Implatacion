// src/controllers/ubicacion.controller.js
// Catálogo de división político-territorial de Venezuela (estados → municipios → parroquias; ciudades)

const { pool } = require('../config/db');

function parsePositiveId(raw) {
  const num = Number(raw);
  return Number.isInteger(num) && num > 0 ? num : null;
}

/**
 * GET /api/ubicacion/estados
 * Lista las 25 entidades federales activas ordenadas alfabéticamente.
 */
async function listarEstados(_req, res) {
  try {
    const [rows] = await pool.execute(
      `SELECT id_estado, estado, codigo_iso, estatus
         FROM estados
        WHERE estatus = TRUE
        ORDER BY estado ASC`
    );
    return res.json({ estados: rows });
  } catch (error) {
    console.error('Error en listarEstados:', error.message);
    return res.status(500).json({ mensaje: 'Error interno del servidor.' });
  }
}

/**
 * GET /api/ubicacion/municipios/:id_estado
 * Lista los municipios activos pertenecientes a un estado.
 */
async function listarMunicipiosPorEstado(req, res) {
  try {
    const idEstado = parsePositiveId(req.params.id_estado);
    if (!idEstado) {
      return res.status(400).json({ mensaje: 'id_estado debe ser un entero positivo.' });
    }

    const [estadoRows] = await pool.execute(
      `SELECT id_estado FROM estados WHERE id_estado = ? AND estatus = TRUE LIMIT 1`,
      [idEstado]
    );
    if (estadoRows.length === 0) {
      return res.status(404).json({ mensaje: 'Estado no encontrado.' });
    }

    const [rows] = await pool.execute(
      `SELECT id_municipio, id_estado, municipio, estatus
         FROM municipios
        WHERE id_estado = ? AND estatus = TRUE
        ORDER BY municipio ASC`,
      [idEstado]
    );
    return res.json({ id_estado: idEstado, municipios: rows });
  } catch (error) {
    console.error('Error en listarMunicipiosPorEstado:', error.message);
    return res.status(500).json({ mensaje: 'Error interno del servidor.' });
  }
}

/**
 * GET /api/ubicacion/parroquias/:id_municipio
 * Lista las parroquias activas pertenecientes a un municipio.
 */
async function listarParroquiasPorMunicipio(req, res) {
  try {
    const idMunicipio = parsePositiveId(req.params.id_municipio);
    if (!idMunicipio) {
      return res.status(400).json({ mensaje: 'id_municipio debe ser un entero positivo.' });
    }

    const [munRows] = await pool.execute(
      `SELECT id_municipio FROM municipios WHERE id_municipio = ? AND estatus = TRUE LIMIT 1`,
      [idMunicipio]
    );
    if (munRows.length === 0) {
      return res.status(404).json({ mensaje: 'Municipio no encontrado.' });
    }

    const [rows] = await pool.execute(
      `SELECT id_parroquia, id_municipio, parroquia, estatus
         FROM parroquias
        WHERE id_municipio = ? AND estatus = TRUE
        ORDER BY parroquia ASC`,
      [idMunicipio]
    );
    return res.json({ id_municipio: idMunicipio, parroquias: rows });
  } catch (error) {
    console.error('Error en listarParroquiasPorMunicipio:', error.message);
    return res.status(500).json({ mensaje: 'Error interno del servidor.' });
  }
}

/**
 * GET /api/ubicacion/ciudades/:id_estado
 * Lista las ciudades activas pertenecientes a un estado (capital primero).
 */
async function listarCiudadesPorEstado(req, res) {
  try {
    const idEstado = parsePositiveId(req.params.id_estado);
    if (!idEstado) {
      return res.status(400).json({ mensaje: 'id_estado debe ser un entero positivo.' });
    }

    const [estadoRows] = await pool.execute(
      `SELECT id_estado FROM estados WHERE id_estado = ? AND estatus = TRUE LIMIT 1`,
      [idEstado]
    );
    if (estadoRows.length === 0) {
      return res.status(404).json({ mensaje: 'Estado no encontrado.' });
    }

    const [rows] = await pool.execute(
      `SELECT id_ciudad, id_estado, ciudad, capital, estatus
         FROM ciudades
        WHERE id_estado = ? AND estatus = TRUE
        ORDER BY capital DESC, ciudad ASC`,
      [idEstado]
    );
    return res.json({ id_estado: idEstado, ciudades: rows });
  } catch (error) {
    console.error('Error en listarCiudadesPorEstado:', error.message);
    return res.status(500).json({ mensaje: 'Error interno del servidor.' });
  }
}

module.exports = {
  listarEstados,
  listarMunicipiosPorEstado,
  listarParroquiasPorMunicipio,
  listarCiudadesPorEstado,
};
