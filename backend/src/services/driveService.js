// src/services/driveService.js
// Servicio de integración con Google Drive (OAuth 2.0) y respaldo en contingencia local

const { google } = require('googleapis');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { Readable } = require('stream');

const SCOPES = ['https://www.googleapis.com/auth/drive.file'];
const STORAGE_RESPALDOS_DIR = path.join(__dirname, '..', '..', 'storage', 'respaldos');

function isGoogleConfigured() {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID &&
    process.env.GOOGLE_CLIENT_SECRET &&
    process.env.GOOGLE_REDIRECT_URI
  );
}

function createOAuth2Client() {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI
  );
}

function getEncryptionKey() {
  const secret = process.env.DRIVE_ENCRYPTION_KEY || process.env.JWT_SECRET || 'ebb_drive_dev_key';
  return crypto.createHash('sha256').update(secret).digest();
}

function encryptToken(plainText) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getEncryptionKey(), iv);
  let encrypted = cipher.update(plainText, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const authTag = cipher.getAuthTag().toString('hex');
  return `${iv.toString('hex')}:${authTag}:${encrypted}`;
}

function decryptToken(cipherText) {
  const parts = cipherText.split(':');
  if (parts.length !== 3) {
    return cipherText;
  }
  const [ivHex, authTagHex, encryptedHex] = parts;
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    getEncryptionKey(),
    Buffer.from(ivHex, 'hex')
  );
  decipher.setAuthTag(Buffer.from(authTagHex, 'hex'));
  let decrypted = decipher.update(encryptedHex, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}

function generarAuthUrl(stateToken) {
  const oauth2Client = createOAuth2Client();
  return oauth2Client.generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent',
    scope: SCOPES,
    state: stateToken,
  });
}

async function obtenerOCrearCarpeta(drive, nombreCarpeta, parentId = null) {
  let query = `name = '${nombreCarpeta.replace(/'/g, "\\'")}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`;
  if (parentId) {
    query += ` and '${parentId}' in parents`;
  }

  const listRes = await drive.files.list({
    q: query,
    fields: 'files(id, name)',
    spaces: 'drive',
  });

  if (listRes.data.files && listRes.data.files.length > 0) {
    return listRes.data.files[0].id;
  }

  const createRes = await drive.files.create({
    requestBody: {
      name: nombreCarpeta,
      mimeType: 'application/vnd.google-apps.folder',
      ...(parentId ? { parents: [parentId] } : {}),
    },
    fields: 'id',
  });

  return createRes.data.id;
}

async function intercambiarCodigoYPrepararCarpetas(code, nombreCiclo) {
  const oauth2Client = createOAuth2Client();
  const { tokens } = await oauth2Client.getToken(code);
  oauth2Client.setCredentials(tokens);

  const drive = google.drive({ version: 'v3', auth: oauth2Client });

  const driveRootId = await obtenerOCrearCarpeta(drive, `EBB_Feliciano_${nombreCiclo}`);
  const respaldosId = await obtenerOCrearCarpeta(drive, 'Respaldos_BD', driveRootId);
  const nominasId = await obtenerOCrearCarpeta(drive, 'Nominas_Matricula', driveRootId);

  return {
    encryptedRefreshToken: tokens.refresh_token ? encryptToken(tokens.refresh_token) : null,
    driveRootId,
    carpetas: {
      Respaldos_BD: respaldosId,
      Nominas_Matricula: nominasId,
    },
  };
}

/**
 * Recolecta toda la data académica del ciclo activo en estructura JSON
 * (grados maestros, secciones, estudiantes, representantes, inscripciones y notas).
 */
async function generarDatosRespaldoCiclo(pool, ciclo) {
  const idCiclo = ciclo.id_ciclo;

  const [grados] = await pool.execute(
    `SELECT id_grado, id_ciclo, nombre_grado, orden, estatus
       FROM grados
      WHERE id_ciclo = ? AND estatus = TRUE
      ORDER BY orden ASC`,
    [idCiclo]
  );

  const [secciones] = await pool.execute(
    `SELECT s.id_seccion,
            g.id_ciclo,
            s.id_grado,
            g.nombre_grado,
            s.id_turno,
            t.nombre_turno,
            s.letra,
            s.cupo_maximo,
            s.id_usuario_docente,
            NULLIF(CONCAT_WS(' ', u.primer_nombre, u.segundo_nombre, u.primer_apellido, u.segundo_apellido), '') AS nombre_docente,
            s.creada_por_secretaria,
            s.horarios_json,
            s.estatus
       FROM secciones s
       JOIN grados g ON g.id_grado = s.id_grado
       JOIN turnos t ON t.id_turno = s.id_turno
  LEFT JOIN usuarios u ON u.id_usuario = s.id_usuario_docente
      WHERE g.id_ciclo = ? AND g.estatus = TRUE AND s.estatus = TRUE
      ORDER BY g.orden ASC, s.letra ASC`,
    [idCiclo]
  );

  const [inscripciones] = await pool.execute(
    `SELECT i.id_inscripcion,
            g.id_ciclo,
            i.id_estudiante,
            i.id_seccion,
            i.id_usuario_secretaria,
            i.estatus_inscripcion,
            i.checklist_documentos,
            i.documentos_completos,
            i.fecha_inscripcion,
            i.estatus
       FROM inscripciones i
       JOIN secciones s ON s.id_seccion = i.id_seccion
       JOIN grados g    ON g.id_grado   = s.id_grado
      WHERE g.id_ciclo = ? AND i.estatus = TRUE AND s.estatus = TRUE AND g.estatus = TRUE
      ORDER BY i.id_inscripcion ASC`,
    [idCiclo]
  );

  const [estudiantes] = await pool.execute(
    `SELECT DISTINCT
            e.id_estudiante,
            e.cedula_escolar,
            e.cedula_identidad,
            e.primer_nombre,
            e.segundo_nombre,
            e.primer_apellido,
            e.segundo_apellido,
            e.fecha_nacimiento,
            e.sexo,
            e.id_parroquia,
            e.direccion_detalle,
            e.creado_en,
            e.estatus
       FROM estudiantes e
       JOIN inscripciones i ON i.id_estudiante = e.id_estudiante
       JOIN secciones s     ON s.id_seccion    = i.id_seccion
       JOIN grados g        ON g.id_grado      = s.id_grado
      WHERE g.id_ciclo = ? AND i.estatus = TRUE AND s.estatus = TRUE AND g.estatus = TRUE AND e.estatus = TRUE
      ORDER BY e.primer_apellido ASC, e.primer_nombre ASC`,
    [idCiclo]
  );

  const [representantes] = await pool.execute(
    `SELECT DISTINCT
            u.id_usuario,
            u.cedula,
            u.primer_nombre,
            u.segundo_nombre,
            u.primer_apellido,
            u.segundo_apellido,
            u.nombre_usuario,
            u.correo,
            u.telefono,
            u.id_parroquia,
            u.direccion_detalle,
            u.activo,
            u.estatus,
            er.id_estudiante,
            p.nombre_parentesco,
            er.es_contacto_principal
       FROM estudiante_representante er
       JOIN usuarios u      ON u.id_usuario    = er.id_usuario_representante
       JOIN parentescos p   ON p.id_parentesco = er.id_parentesco
       JOIN inscripciones i ON i.id_estudiante = er.id_estudiante
       JOIN secciones s     ON s.id_seccion    = i.id_seccion
       JOIN grados g        ON g.id_grado      = s.id_grado
      WHERE g.id_ciclo = ? AND i.estatus = TRUE AND s.estatus = TRUE AND g.estatus = TRUE AND er.estatus = TRUE
      ORDER BY u.primer_apellido ASC, u.primer_nombre ASC`,
    [idCiclo]
  );

  const [notas] = await pool.execute(
    `SELECT n.id_nota,
            n.id_inscripcion,
            i.id_estudiante,
            n.lapso,
            n.calificaciones_json,
            n.id_usuario_registro,
            n.actualizado_en,
            n.estatus
       FROM notas_evaluaciones n
       JOIN inscripciones i ON i.id_inscripcion = n.id_inscripcion
       JOIN secciones s     ON s.id_seccion     = i.id_seccion
       JOIN grados g        ON g.id_grado       = s.id_grado
      WHERE g.id_ciclo = ? AND n.estatus = TRUE AND i.estatus = TRUE AND s.estatus = TRUE AND g.estatus = TRUE
      ORDER BY n.id_inscripcion ASC, n.lapso ASC`,
    [idCiclo]
  );

  return {
    metadata: {
      institucion: 'E.B.B. Maestro Feliciano Rodríguez',
      fecha_respaldo: new Date().toISOString(),
      ciclo: ciclo.nombre,
      id_ciclo: idCiclo,
    },
    resumen_conteos: {
      grados: grados.length,
      secciones: secciones.length,
      estudiantes: estudiantes.length,
      representantes: representantes.length,
      inscripciones: inscripciones.length,
      notas: notas.length,
    },
    ciclo: {
      id_ciclo: ciclo.id_ciclo,
      nombre: ciclo.nombre,
      correo_google: ciclo.correo_google,
      activo: Boolean(ciclo.activo),
      fecha_inicio: ciclo.fecha_inicio,
      fecha_cierre: ciclo.fecha_cierre,
    },
    grados,
    secciones,
    estudiantes,
    representantes,
    inscripciones,
    notas,
  };
}

async function guardarRespaldo(ciclo, nombreArchivo, contenidoJson) {
  let carpetas = ciclo.drive_carpetas_json;
  if (typeof carpetas === 'string') {
    try {
      carpetas = JSON.parse(carpetas);
    } catch {
      carpetas = null;
    }
  }

  const driveListo =
    isGoogleConfigured() &&
    Boolean(ciclo.refresh_token_google) &&
    Boolean(carpetas && carpetas.Respaldos_BD);

  if (driveListo) {
    const oauth2Client = createOAuth2Client();
    const refreshToken = decryptToken(ciclo.refresh_token_google);
    oauth2Client.setCredentials({ refresh_token: refreshToken });

    const drive = google.drive({ version: 'v3', auth: oauth2Client });
    const fileRes = await drive.files.create({
      requestBody: {
        name: nombreArchivo,
        parents: [carpetas.Respaldos_BD],
      },
      media: {
        mimeType: 'application/json',
        body: Readable.from([contenidoJson]),
      },
      fields: 'id, name',
    });

    return {
      modo: 'GOOGLE_DRIVE',
      driveFileId: fileRes.data.id,
      rutaLocal: null,
    };
  }

  fs.mkdirSync(STORAGE_RESPALDOS_DIR, { recursive: true });
  const rutaCompleta = path.join(STORAGE_RESPALDOS_DIR, nombreArchivo);
  fs.writeFileSync(rutaCompleta, contenidoJson, 'utf8');

  return {
    modo: 'LOCAL_CONTINGENCIA',
    driveFileId: null,
    rutaLocal: rutaCompleta,
  };
}

module.exports = {
  isGoogleConfigured,
  generarAuthUrl,
  intercambiarCodigoYPrepararCarpetas,
  generarDatosRespaldoCiclo,
  guardarRespaldo,
  STORAGE_RESPALDOS_DIR,
};
