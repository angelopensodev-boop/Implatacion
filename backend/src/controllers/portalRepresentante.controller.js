// src/controllers/portalRepresentante.controller.js
// Portal del Representante: diferenciación detallada de múltiples representados, boletín y recaudos

const { pool } = require('../config/db');

const CATALOGO_RECAUDOS = [
  { clave: 'partida_nacimiento', etiqueta: 'Partida de nacimiento', obligatorio: true },
  { clave: 'cedula_representante', etiqueta: 'Cédula del representante', obligatorio: true },
  { clave: 'boleta_anterior', etiqueta: 'Boletín escolar anterior', obligatorio: true },
  { clave: 'fotos', etiqueta: 'Fotos tipo carnet', obligatorio: true },
  { clave: 'vacunas', etiqueta: 'Tarjeta de vacunas', obligatorio: false },
];

function construirDetalleChecklist(rawChecklist) {
  let obj = {};
  if (rawChecklist) {
    if (typeof rawChecklist === 'string') {
      try {
        obj = JSON.parse(rawChecklist);
      } catch {
        obj = {};
      }
    } else if (typeof rawChecklist === 'object') {
      obj = rawChecklist;
    }
  }

  const clavesConocidas = new Set(CATALOGO_RECAUDOS.map((c) => c.clave));
  const items = CATALOGO_RECAUDOS.filter((c) => c.obligatorio || c.clave in obj).map((c) => ({
    clave: c.clave,
    etiqueta: c.etiqueta,
    obligatorio: c.obligatorio,
    entregado: Boolean(obj[c.clave]),
  }));

  for (const [claveExtra, val] of Object.entries(obj)) {
    if (!clavesConocidas.has(claveExtra)) {
      items.push({
        clave: claveExtra,
        etiqueta: claveExtra.replace(/_/g, ' '),
        obligatorio: false,
        entregado: Boolean(val),
      });
    }
  }

  const entregados = items.filter((i) => i.entregado);
  const pendientes = items.filter((i) => !i.entregado);
  const pendientesObligatorios = pendientes.filter((i) => i.obligatorio);

  return {
    checklist_normalizado: obj,
    resumen: {
      total: items.length,
      entregados_count: entregados.length,
      pendientes_count: pendientes.length,
      pendientes_obligatorios_count: pendientesObligatorios.length,
      items,
    },
  };
}

/**
 * GET /api/mi-portal/representados
 * Devuelve por cada estudiante vinculado:
 *  id_estudiante, primer_nombre, segundo_nombre, primer_apellido, segundo_apellido,
 *  cedula_escolar, cedula_identidad, fecha_nacimiento, sexo,
 *  parentesco desde estudiante_representante,
 *  datos de su inscripción activa (grado, seccion, turno, estatus_inscripcion, docente_nombre)
 *  y estado detallado de su checklist_documentos.
 */
async function misRepresentados(req, res) {
  try {
    const [activo] = await pool.execute(
      `SELECT id_ciclo, nombre
         FROM ciclos_escolares
        WHERE activo = TRUE AND estatus = TRUE
        LIMIT 1`
    );
    const ciclo = activo.length ? activo[0] : null;

    const [estudiantes] = await pool.execute(
      `SELECT e.id_estudiante,
              e.primer_nombre,
              e.segundo_nombre,
              e.primer_apellido,
              e.segundo_apellido,
              CONCAT_WS(' ', e.primer_nombre, e.segundo_nombre) AS nombres,
              CONCAT_WS(' ', e.primer_apellido, e.segundo_apellido) AS apellidos,
              CONCAT_WS(' ', e.primer_nombre, e.segundo_nombre, e.primer_apellido, e.segundo_apellido) AS nombre_completo,
              e.cedula_escolar,
              e.cedula_identidad,
              e.fecha_nacimiento,
              e.sexo,
              er.id_parentesco,
              p.nombre_parentesco AS parentesco,
              p.nombre_parentesco,
              er.es_contacto_principal
         FROM estudiante_representante er
         JOIN estudiantes e ON e.id_estudiante = er.id_estudiante
         JOIN parentescos p ON p.id_parentesco = er.id_parentesco
        WHERE er.id_usuario_representante = ?
          AND er.estatus = TRUE
          AND e.estatus  = TRUE
        ORDER BY e.fecha_nacimiento ASC, e.primer_nombre ASC`,
      [req.usuario.id_usuario]
    );

    for (const est of estudiantes) {
      est.inscripcion_actual = null;

      if (ciclo) {
        const [insc] = await pool.execute(
          `SELECT i.id_inscripcion,
                  g.id_ciclo,
                  i.id_seccion,
                  g.nombre_grado AS grado,
                  g.nombre_grado,
                  g.orden AS orden_grado,
                  s.letra AS seccion,
                  s.letra,
                  t.nombre_turno AS turno,
                  t.nombre_turno,
                  i.estatus_inscripcion,
                  i.estatus_inscripcion AS estatus,
                  NULLIF(CONCAT_WS(' ', ud.primer_nombre, ud.segundo_nombre, ud.primer_apellido, ud.segundo_apellido), '') AS docente_nombre,
                  NULLIF(CONCAT_WS(' ', ud.primer_nombre, ud.segundo_nombre, ud.primer_apellido, ud.segundo_apellido), '') AS nombre_docente,
                  i.checklist_documentos,
                  i.documentos_completos
             FROM inscripciones i
             JOIN secciones s ON s.id_seccion = i.id_seccion
             JOIN grados g    ON g.id_grado   = s.id_grado
             JOIN turnos t    ON t.id_turno   = s.id_turno
        LEFT JOIN usuarios ud ON ud.id_usuario = s.id_usuario_docente
            WHERE i.id_estudiante = ?
              AND g.id_ciclo = ?
              AND i.estatus_inscripcion IN ('POR_CONFIRMAR', 'INSCRITO')
              AND i.estatus = TRUE
              AND s.estatus = TRUE
              AND g.estatus = TRUE
            LIMIT 1`,
          [est.id_estudiante, ciclo.id_ciclo]
        );

        if (insc.length > 0) {
          const filaInsc = insc[0];
          const detalle = construirDetalleChecklist(filaInsc.checklist_documentos);
          est.inscripcion_actual = {
            ...filaInsc,
            documentos_completos: Boolean(filaInsc.documentos_completos),
            checklist_documentos: detalle.checklist_normalizado,
            detalle_checklist: detalle.resumen,
          };
        }
      }
    }

    return res.json({
      ciclo_activo: ciclo ? ciclo.nombre : null,
      representados: estudiantes,
    });
  } catch (error) {
    console.error('Error en misRepresentados:', error.message);
    return res.status(500).json({ mensaje: 'Error interno del servidor.' });
  }
}

/**
 * GET /api/mi-portal/representados/:id_estudiante/boletin
 * Verifica que el estudiante esté vinculado al representante (403 si no).
 * Devuelve notas/evaluaciones e historial de novedades visibles.
 */
async function boletinEstudiante(req, res) {
  try {
    const { id_estudiante } = req.params;

    const [vinculo] = await pool.execute(
      `SELECT id_estudiante_representante
         FROM estudiante_representante
        WHERE id_usuario_representante = ? AND id_estudiante = ? AND estatus = TRUE`,
      [req.usuario.id_usuario, id_estudiante]
    );

    if (vinculo.length === 0) {
      return res.status(403).json({
        mensaje: 'No tiene permiso para ver la información de este estudiante.',
      });
    }

    const [estRows] = await pool.execute(
      `SELECT id_estudiante,
              cedula_escolar,
              cedula_identidad,
              primer_nombre,
              segundo_nombre,
              primer_apellido,
              segundo_apellido,
              CONCAT_WS(' ', primer_nombre, segundo_nombre) AS nombres,
              CONCAT_WS(' ', primer_apellido, segundo_apellido) AS apellidos,
              CONCAT_WS(' ', primer_nombre, segundo_nombre, primer_apellido, segundo_apellido) AS nombre_completo,
              fecha_nacimiento,
              sexo
         FROM estudiantes
        WHERE id_estudiante = ? AND estatus = TRUE`,
      [id_estudiante]
    );

    if (estRows.length === 0) {
      return res.status(404).json({ mensaje: 'Estudiante no encontrado.' });
    }

    const [notas] = await pool.execute(
      `SELECT n.id_nota,
              n.lapso,
              n.calificaciones_json,
              n.actualizado_en,
              c.nombre AS nombre_ciclo,
              g.nombre_grado,
              s.letra,
              t.nombre_turno
         FROM notas_evaluaciones n
         JOIN inscripciones i    ON i.id_inscripcion = n.id_inscripcion
         JOIN secciones s        ON s.id_seccion     = i.id_seccion
         JOIN grados g           ON g.id_grado       = s.id_grado
         JOIN ciclos_escolares c ON c.id_ciclo       = g.id_ciclo
         JOIN turnos t           ON t.id_turno       = s.id_turno
        WHERE i.id_estudiante = ? AND n.estatus = TRUE AND i.estatus = TRUE
        ORDER BY c.fecha_inicio DESC, n.lapso ASC`,
      [id_estudiante]
    );

    const [novedades] = await pool.execute(
      `SELECT nv.id_novedad,
              nv.alcance,
              nv.titulo,
              nv.descripcion,
              nv.fecha_evento,
              nv.creado_en,
              c.nombre AS nombre_ciclo,
              CONCAT_WS(' ', u.primer_nombre, u.segundo_nombre, u.primer_apellido, u.segundo_apellido) AS autor
         FROM novedades_eventos nv
         JOIN ciclos_escolares c ON c.id_ciclo   = nv.id_ciclo
         JOIN usuarios u         ON u.id_usuario = nv.id_usuario_autor
        WHERE nv.visible_representante = TRUE
          AND nv.estatus = TRUE
          AND (
            (nv.alcance = 'ESTUDIANTE' AND nv.id_estudiante = ?)
            OR (nv.alcance = 'SECCION' AND nv.id_seccion IN (
                SELECT i.id_seccion
                  FROM inscripciones i
                 WHERE i.id_estudiante = ?
                   AND i.estatus_inscripcion IN ('POR_CONFIRMAR', 'INSCRITO')
                   AND i.estatus = TRUE
              ))
            OR nv.alcance = 'GENERAL'
          )
        ORDER BY nv.fecha_evento DESC`,
      [id_estudiante, id_estudiante]
    );

    return res.json({
      estudiante: estRows[0],
      notas,
      novedades,
    });
  } catch (error) {
    console.error('Error en boletinEstudiante:', error.message);
    return res.status(500).json({ mensaje: 'Error interno del servidor.' });
  }
}

module.exports = { misRepresentados, boletinEstudiante };
