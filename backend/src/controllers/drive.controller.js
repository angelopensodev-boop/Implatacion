// src/controllers/drive.controller.js
// Controlador de Google Drive OAuth 2.0 y respaldos académicos

const { pool } = require('../config/db');
const jwt = require('jsonwebtoken');
const driveService = require('../services/driveService');

/**
 * GET /api/drive/auth-url
 * Solo DIRECTOR.
 */
async function obtenerAuthUrl(req, res) {
  try {
    if (!driveService.isGoogleConfigured()) {
      return res.status(400).json({
        mensaje: 'Credenciales de Google OAuth no configuradas en .env (GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI). Los respaldos operarán en modo contingencia local.',
        configurado: false,
      });
    }

    const [ciclos] = await pool.execute(
      `SELECT id_ciclo, nombre FROM ciclos_escolares WHERE activo = TRUE AND estatus = TRUE LIMIT 1`
    );
    if (ciclos.length === 0) {
      return res.status(404).json({ mensaje: 'No hay un ciclo escolar activo.' });
    }

    const stateToken = jwt.sign(
      {
        id_ciclo: ciclos[0].id_ciclo,
        id_usuario: req.usuario.id_usuario,
        nombre_rol: req.usuario.nombre_rol,
      },
      process.env.JWT_SECRET,
      { expiresIn: '15m' }
    );

    const url = driveService.generarAuthUrl(stateToken);
    return res.json({
      url,
      id_ciclo: ciclos[0].id_ciclo,
      ciclo: ciclos[0].nombre,
    });
  } catch (error) {
    console.error('Error en obtenerAuthUrl:', error.message);
    return res.status(500).json({ mensaje: 'Error interno del servidor.' });
  }
}

/**
 * GET /api/drive/callback
 * Solo DIRECTOR.
 */
async function handleCallback(req, res) {
  try {
    const { code } = req.query;

    if (!driveService.isGoogleConfigured()) {
      return res.status(400).json({
        mensaje: 'Credenciales de Google OAuth no configuradas en .env.',
        configurado: false,
      });
    }

    if (!code) {
      return res.status(400).json({ mensaje: 'Código de autorización (code) requerido.' });
    }

    const [ciclos] = await pool.execute(
      `SELECT id_ciclo, nombre FROM ciclos_escolares WHERE activo = TRUE AND estatus = TRUE LIMIT 1`
    );
    if (ciclos.length === 0) {
      return res.status(404).json({ mensaje: 'No hay un ciclo escolar activo.' });
    }

    const ciclo = ciclos[0];
    const resultado = await driveService.intercambiarCodigoYPrepararCarpetas(code, ciclo.nombre);

    await pool.execute(
      `UPDATE ciclos_escolares
          SET refresh_token_google = COALESCE(?, refresh_token_google),
              drive_root_id        = ?,
              drive_carpetas_json  = ?
        WHERE id_ciclo = ?`,
      [
        resultado.encryptedRefreshToken,
        resultado.driveRootId,
        JSON.stringify(resultado.carpetas),
        ciclo.id_ciclo,
      ]
    );

    return res.json({
      mensaje: 'Cuenta de Google Drive vinculada exitosamente.',
      id_ciclo: ciclo.id_ciclo,
      drive_root_id: resultado.driveRootId,
      carpetas: resultado.carpetas,
    });
  } catch (error) {
    console.error('Error en handleCallback:', error.message);
    return res.status(500).json({ mensaje: 'Error al vincular Google Drive.' });
  }
}

/**
 * POST /api/drive/respaldar
 * Solo DIRECTOR.
 */
async function respaldarCiclo(req, res) {
  let idCiclo = null;
  let nombreArchivo = null;

  try {
    const [ciclos] = await pool.execute(
      `SELECT id_ciclo, nombre, correo_google, refresh_token_google,
              drive_root_id, drive_carpetas_json, activo, fecha_inicio, fecha_cierre
         FROM ciclos_escolares
        WHERE activo = TRUE AND estatus = TRUE
        LIMIT 1`
    );

    if (ciclos.length === 0) {
      return res.status(404).json({ mensaje: 'No hay un ciclo escolar activo.' });
    }

    const ciclo = ciclos[0];
    idCiclo = ciclo.id_ciclo;

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    nombreArchivo = `respaldo_${ciclo.nombre}_${timestamp}.json`;

    const datosRespaldo = await driveService.generarDatosRespaldoCiclo(pool, ciclo);
    const contenidoJson = JSON.stringify(datosRespaldo, null, 2);

    const destino = await driveService.guardarRespaldo(ciclo, nombreArchivo, contenidoJson);

    const [insertRes] = await pool.execute(
      `INSERT INTO respaldos_drive
         (id_ciclo, tipo_respaldo, nombre_archivo, drive_file_id,
          id_usuario_ejecuto, exitoso, detalle_error, estatus)
       VALUES (?, 'COMPLETO', ?, ?, ?, TRUE, NULL, TRUE)`,
      [
        idCiclo,
        nombreArchivo,
        destino.driveFileId,
        req.usuario.id_usuario,
      ]
    );

    return res.status(201).json({
      mensaje:
        destino.modo === 'GOOGLE_DRIVE'
          ? 'Respaldo generado y subido a Google Drive exitosamente.'
          : 'Respaldo generado en modo contingencia local exitosamente.',
      id_respaldo: insertRes.insertId,
      id_ciclo: idCiclo,
      tipo_respaldo: 'COMPLETO',
      nombre_archivo: nombreArchivo,
      modo: destino.modo,
      drive_file_id: destino.driveFileId,
      ruta_local: destino.rutaLocal,
      exitoso: true,
      resumen_conteos: datosRespaldo.resumen_conteos,
    });
  } catch (error) {
    console.error('Error en respaldarCiclo:', error.message);

    if (idCiclo && nombreArchivo) {
      try {
        await pool.execute(
          `INSERT INTO respaldos_drive
             (id_ciclo, tipo_respaldo, nombre_archivo, drive_file_id,
              id_usuario_ejecuto, exitoso, detalle_error, estatus)
           VALUES (?, 'COMPLETO', ?, NULL, ?, FALSE, ?, TRUE)`,
          [idCiclo, nombreArchivo, req.usuario.id_usuario, error.message]
        );
      } catch (logErr) {
        console.error('Error al registrar fallo en respaldos_drive:', logErr.message);
      }
    }

    return res.status(500).json({ mensaje: 'Error al generar el respaldo.' });
  }
}

/**
 * GET /api/drive/respaldos?id_ciclo=N
 * Solo DIRECTOR.
 */
async function listarRespaldos(req, res) {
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
      `SELECT r.id_respaldo,
              r.id_ciclo,
              r.tipo_respaldo,
              r.nombre_archivo,
              r.drive_file_id,
              r.id_usuario_ejecuto,
              CONCAT_WS(' ', u.primer_nombre, u.segundo_nombre, u.primer_apellido, u.segundo_apellido) AS ejecutado_por,
              r.exitoso,
              CASE WHEN r.exitoso THEN 'EXITOSO' ELSE 'FALLIDO' END AS estado,
              r.detalle_error,
              r.creado_en
         FROM respaldos_drive r
         JOIN usuarios u ON u.id_usuario = r.id_usuario_ejecuto
        WHERE r.id_ciclo = ? AND r.estatus = TRUE
        ORDER BY r.creado_en DESC, r.id_respaldo DESC`,
      [idCiclo]
    );

    return res.json({ id_ciclo: Number(idCiclo), respaldos: rows });
  } catch (error) {
    console.error('Error en listarRespaldos:', error.message);
    return res.status(500).json({ mensaje: 'Error interno del servidor.' });
  }
}

module.exports = {
  obtenerAuthUrl,
  handleCallback,
  respaldarCiclo,
  listarRespaldos,
};
