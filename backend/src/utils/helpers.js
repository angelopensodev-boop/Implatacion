// src/utils/helpers.js
// Utilidades nativas: hash MD5 (32 hex chars en VARCHAR(33)) y normalización de nombres atómicos

const crypto = require('crypto');

/**
 * Genera el hash MD5 hexadecimal (32 caracteres) usando el módulo nativo crypto.
 */
function md5Hash(plainText) {
  return crypto.createHash('md5').update(String(plainText), 'utf8').digest('hex');
}

/**
 * Normaliza los 4 campos atómicos de nombres y apellidos.
 * Acepta tanto { primer_nombre, segundo_nombre, primer_apellido, segundo_apellido }
 * como el formato concatenado { nombres, apellidos } como respaldo compatible.
 */
function parseNombresApellidos(body = {}) {
  let primer_nombre = (body.primer_nombre || '').trim();
  let segundo_nombre = body.segundo_nombre ? String(body.segundo_nombre).trim() : null;
  let primer_apellido = (body.primer_apellido || '').trim();
  let segundo_apellido = body.segundo_apellido ? String(body.segundo_apellido).trim() : null;

  if (!primer_nombre && body.nombres) {
    const partesNombre = String(body.nombres).trim().split(/\s+/).filter(Boolean);
    primer_nombre = partesNombre[0] || '';
    segundo_nombre = partesNombre.length > 1 ? partesNombre.slice(1).join(' ').slice(0, 50) : null;
  }

  if (!primer_apellido && body.apellidos) {
    const partesApellido = String(body.apellidos).trim().split(/\s+/).filter(Boolean);
    primer_apellido = partesApellido[0] || '';
    segundo_apellido = partesApellido.length > 1 ? partesApellido.slice(1).join(' ').slice(0, 50) : null;
  }

  return {
    primer_nombre: primer_nombre.slice(0, 50),
    segundo_nombre: segundo_nombre ? segundo_nombre.slice(0, 50) : null,
    primer_apellido: primer_apellido.slice(0, 50),
    segundo_apellido: segundo_apellido ? segundo_apellido.slice(0, 50) : null,
  };
}

/**
 * Valida y normaliza id_parroquia y direccion_detalle (200 chars max).
 * Verifica la existencia de id_parroquia en parroquias si fue enviado.
 */
async function validarYNormalizarUbicacion(conn, body = {}) {
  let idParroquia = null;
  if (body.id_parroquia !== undefined && body.id_parroquia !== null && body.id_parroquia !== '') {
    const parsed = Number(body.id_parroquia);
    if (!Number.isInteger(parsed) || parsed <= 0) {
      return { error: 'id_parroquia debe ser un identificador válido.' };
    }
    const [rows] = await conn.execute(
      `SELECT id_parroquia FROM parroquias WHERE id_parroquia = ? AND estatus = TRUE LIMIT 1`,
      [parsed]
    );
    if (rows.length === 0) {
      return { error: 'La parroquia seleccionada no existe o no está activa.' };
    }
    idParroquia = parsed;
  }

  const rawDir = body.direccion_detalle !== undefined ? body.direccion_detalle : body.direccion;
  const direccionDetalle = rawDir && String(rawDir).trim()
    ? String(rawDir).trim().slice(0, 200)
    : null;

  return { id_parroquia: idParroquia, direccion_detalle: direccionDetalle, error: null };
}

module.exports = { md5Hash, parseNombresApellidos, validarYNormalizarUbicacion };
