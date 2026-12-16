// tests/integration4.test.js
// Pruebas: estadísticas institucionales, promoción anual (con tabla maestra grados), depuración y respaldos

const http = require('http');
const fs   = require('fs');

const BASE = process.env.API_URL || 'http://localhost:3000';
let TOKEN_DIRECTOR   = '';
let TOKEN_SECRETARIA = '';
let TOKEN_REP        = '';
let passed = 0;
let failed = 0;

function request(method, path, body, token) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, BASE);
    const options = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      method,
      headers: { 'Content-Type': 'application/json' },
    };
    if (token) options.headers['Authorization'] = `Bearer ${token}`;

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        let parsed;
        try { parsed = JSON.parse(data); } catch { parsed = data; }
        resolve({ status: res.statusCode, body: parsed });
      });
    });
    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

function assert(label, condition) {
  if (condition) {
    console.log(`  ✅ ${label}`);
    passed++;
  } else {
    console.log(`  ❌ ${label}`);
    failed++;
  }
}

async function run() {
  console.log('\n══════════════════════════════════════════════════════════════════');
  console.log(' PRUEBAS DE INTEGRACIÓN 4 – Estadísticas, Promoción y Respaldos');
  console.log('══════════════════════════════════════════════════════════════════\n');

  const tag = String(Date.now()).slice(-6);

  // ═══════════════════ 0. LOGIN ═══════════════════
  console.log('0. LOGIN Y PREPARACIÓN DE TOKENS');

  const ld = await request('POST', '/api/auth/login', {
    nombre_usuario: 'director.feliciano', password: 'Director2027!',
  });
  assert('Director login → 200', ld.status === 200);
  TOKEN_DIRECTOR = ld.body.token;

  const ls = await request('POST', '/api/auth/login', {
    nombre_usuario: 'secretaria.feliciano', password: 'Secretaria2027!',
  });
  assert('Secretaría login → 200', ls.status === 200);
  TOKEN_SECRETARIA = ls.body.token;

  const repRes = await request('POST', '/api/representantes', {
    cedula: `V-40${tag}`,
    primer_nombre: 'Carmen',
    primer_apellido: 'Salazar',
    nombre_usuario: `rep_t4_${tag}`,
    correo: `rep_t4_${tag}@correo.com`,
    password: 'Repre2027!',
  }, TOKEN_SECRETARIA);
  assert('Crear representante de prueba → 201', repRes.status === 201);
  const ID_REP = repRes.body.id_usuario;

  const lr = await request('POST', '/api/auth/login', {
    nombre_usuario: `rep_t4_${tag}`, password: 'Repre2027!',
  });
  assert('Representante login → 200', lr.status === 200);
  TOKEN_REP = lr.body.token;

  // ═══════════════════ 1. PERMISOS Y SEGURIDAD ═══════════════════
  console.log('\n1. PERMISOS Y SEGURIDAD (401 / 403)');

  const noTokenStats = await request('GET', '/api/estadisticas/resumen');
  assert('GET /estadisticas/resumen sin token → 401', noTokenStats.status === 401);

  const noTokenDrive = await request('POST', '/api/drive/respaldar', {});
  assert('POST /drive/respaldar sin token → 401', noTokenDrive.status === 401);

  const noTokenCallback = await request('GET', '/api/drive/callback?code=fake');
  assert('GET /drive/callback sin token/state → 401', noTokenCallback.status === 401);

  const repStats = await request('GET', '/api/estadisticas/resumen', null, TOKEN_REP);
  assert('Representante GET /estadisticas/resumen → 403', repStats.status === 403);

  const secPromover = await request('POST', '/api/ciclos/1/promover', { id_ciclo_destino: 2 }, TOKEN_SECRETARIA);
  assert('Secretaría POST /ciclos/:id/promover → 403', secPromover.status === 403);

  const secDepurar = await request('DELETE', '/api/ciclos/1/depurar-pendientes', null, TOKEN_SECRETARIA);
  assert('Secretaría DELETE /ciclos/:id/depurar-pendientes → 403', secDepurar.status === 403);

  const secDriveUrl = await request('GET', '/api/drive/auth-url', null, TOKEN_SECRETARIA);
  assert('Secretaría GET /drive/auth-url → 403', secDriveUrl.status === 403);

  const secRespaldar = await request('POST', '/api/drive/respaldar', {}, TOKEN_SECRETARIA);
  assert('Secretaría POST /drive/respaldar → 403', secRespaldar.status === 403);

  // ═══════════════════ 2. SETUP CICLO ORIGEN + ESTADÍSTICAS ═══════════════════
  console.log('\n2. SETUP CICLO ORIGEN (CASCADA CICLO → GRADOS → SECCIONES) Y ESTADÍSTICAS');

  const cicloOrig = await request('POST', '/api/ciclos', {
    nombre: `T4O-${tag}`,
    correo_google: 'origen@ebbfeliciano.edu.ve',
    activo: true,
    fecha_inicio: '2028-09-16',
  }, TOKEN_DIRECTOR);
  assert('Crear ciclo origen con activo=true → 201', cicloOrig.status === 201);
  const ID_CICLO_ORIGEN = cicloOrig.body.id_ciclo;

  // Crear grados directamente en el ciclo origen (ciclos_escolares → grados)
  const g1 = await request('POST', '/api/grados', { nombre_grado: '1er Grado', orden: 2 }, TOKEN_DIRECTOR);
  const g2 = await request('POST', '/api/grados', { nombre_grado: '2do Grado', orden: 3 }, TOKEN_DIRECTOR);
  const g6 = await request('POST', '/api/grados', { nombre_grado: '6to Grado', orden: 7 }, TOKEN_DIRECTOR);
  assert('Crear grados 1ro, 2do y 6to en ciclo origen → 201',
    g1.status === 201 && g2.status === 201 && g6.status === 201);

  // Secciones en ciclo origen (cupo 10 c/u, solo id_grado)
  const s1 = await request('POST', '/api/secciones', { id_grado: g1.body.id_grado, id_turno: 1, letra: 'A', cupo_maximo: 10 }, TOKEN_DIRECTOR);
  const s2 = await request('POST', '/api/secciones', { id_grado: g2.body.id_grado, id_turno: 1, letra: 'A', cupo_maximo: 10 }, TOKEN_DIRECTOR);
  const s6 = await request('POST', '/api/secciones', { id_grado: g6.body.id_grado, id_turno: 1, letra: 'A', cupo_maximo: 10 }, TOKEN_DIRECTOR);
  assert('Crear 3 secciones en ciclo origen → 201',
    s1.status === 201 && s2.status === 201 && s6.status === 201);

  // 3 estudiantes con nombres atómicos (2 M, 1 F)
  const est1 = await request('POST', '/api/estudiantes', {
    cedula_escolar: `ESC4-1-${tag}`, primer_nombre: 'Luis', primer_apellido: 'Castro',
    fecha_nacimiento: '2021-04-10', sexo: 'M',
    representantes: [{ id_usuario_representante: ID_REP, id_parentesco: 1, es_contacto_principal: true }],
  }, TOKEN_SECRETARIA);
  const est2 = await request('POST', '/api/estudiantes', {
    cedula_escolar: `ESC4-2-${tag}`, primer_nombre: 'Valeria', primer_apellido: 'Díaz',
    fecha_nacimiento: '2020-06-15', sexo: 'F',
    representantes: [{ id_usuario_representante: ID_REP, id_parentesco: 1, es_contacto_principal: true }],
  }, TOKEN_SECRETARIA);
  const est3 = await request('POST', '/api/estudiantes', {
    cedula_escolar: `ESC4-3-${tag}`, primer_nombre: 'Mateo', primer_apellido: 'Rojas',
    fecha_nacimiento: '2016-09-20', sexo: 'M',
    representantes: [{ id_usuario_representante: ID_REP, id_parentesco: 1, es_contacto_principal: true }],
  }, TOKEN_SECRETARIA);
  assert('Crear 3 estudiantes → 201',
    est1.status === 201 && est2.status === 201 && est3.status === 201);

  const ins1 = await request('POST', '/api/inscripciones', {
    id_estudiante: est1.body.id_estudiante, id_seccion: s1.body.id_seccion,
    checklist_documentos: { partida_nacimiento: true, fotos: true, boleta_anterior: true, cedula_representante: true },
  }, TOKEN_SECRETARIA);
  const ins2 = await request('POST', '/api/inscripciones', {
    id_estudiante: est2.body.id_estudiante, id_seccion: s2.body.id_seccion,
    checklist_documentos: { partida_nacimiento: true, fotos: false, boleta_anterior: true, cedula_representante: true },
  }, TOKEN_SECRETARIA);
  const ins3 = await request('POST', '/api/inscripciones', {
    id_estudiante: est3.body.id_estudiante, id_seccion: s6.body.id_seccion,
    checklist_documentos: { partida_nacimiento: true, fotos: true, boleta_anterior: true, cedula_representante: true },
  }, TOKEN_SECRETARIA);
  assert('Inscribir 3 estudiantes → 201',
    ins1.status === 201 && ins2.status === 201 && ins3.status === 201);

  const statsSec = await request('GET', '/api/estadisticas/resumen', null, TOKEN_SECRETARIA);
  assert('Secretaría GET /estadisticas/resumen → 200', statsSec.status === 200);

  const statsDir = await request('GET', '/api/estadisticas/resumen', null, TOKEN_DIRECTOR);
  assert('Director GET /estadisticas/resumen → 200', statsDir.status === 200);

  const st = statsDir.body;
  assert('total_inscritos === 3', st.total_inscritos === 3);
  assert('desglose_sexo.M === 2', st.desglose_sexo?.M === 2);
  assert('desglose_sexo.F === 1', st.desglose_sexo?.F === 1);
  assert('documentos.completos === 2', st.documentos?.completos === 2);
  assert('documentos.pendientes === 1', st.documentos?.pendientes === 1);
  assert('documentos.porcentaje_completos === 66.67', st.documentos?.porcentaje_completos === 66.67);
  assert('documentos.porcentaje_pendientes === 33.33', st.documentos?.porcentaje_pendientes === 33.33);
  assert('matricula_por_grado refleja los 3 grados del ciclo origen', st.matricula_por_grado?.length === 3);
  assert('matricula_por_seccion tiene 3 secciones con ocupación 1/10',
    st.matricula_por_seccion?.length === 3 &&
    st.matricula_por_seccion.every((s) => s.ocupados === 1 && s.cupo_maximo === 10));
  assert('alertas_sin_atender >= 1', st.alertas_sin_atender >= 1);

  // ═══════════════════ 3. GOOGLE DRIVE Y RESPALDOS ═══════════════════
  console.log('\n3. GOOGLE DRIVE Y RESPALDO EN CONTINGENCIA LOCAL');

  const authUrlRes = await request('GET', '/api/drive/auth-url', null, TOKEN_DIRECTOR);
  assert('GET /drive/auth-url sin credenciales .env → 400 controlado',
    authUrlRes.status === 400 && authUrlRes.body.configurado === false);

  const respaldarRes = await request('POST', '/api/drive/respaldar', {}, TOKEN_DIRECTOR);
  assert('POST /drive/respaldar → 201', respaldarRes.status === 201);
  assert('Modo LOCAL_CONTINGENCIA activado', respaldarRes.body.modo === 'LOCAL_CONTINGENCIA');
  assert('tipo_respaldo === COMPLETO', respaldarRes.body.tipo_respaldo === 'COMPLETO');
  assert('Retorna id_respaldo y exitoso=true',
    !!respaldarRes.body.id_respaldo && respaldarRes.body.exitoso === true);

  const rutaArchivo = respaldarRes.body.ruta_local;
  const archivoExiste = rutaArchivo && fs.existsSync(rutaArchivo);
  assert('Archivo JSON de respaldo existe en backend/storage/respaldos/', archivoExiste);

  if (archivoExiste) {
    const contenido = JSON.parse(fs.readFileSync(rutaArchivo, 'utf8'));
    assert('JSON contiene 3 estudiantes con nombres atómicos',
      contenido.estudiantes?.length === 3 && contenido.estudiantes[0].primer_nombre !== undefined);
    assert('JSON contiene representantes sin password_hash',
      contenido.representantes?.length >= 1 && contenido.representantes[0].password_hash === undefined);
    assert('JSON contiene 3 inscripciones', contenido.inscripciones?.length === 3);
    assert('JSON contiene 3 secciones', contenido.secciones?.length === 3);
    assert('JSON contiene array notas', Array.isArray(contenido.notas));
  }

  const historialRes = await request('GET', '/api/drive/respaldos', null, TOKEN_DIRECTOR);
  assert('GET /drive/respaldos → 200', historialRes.status === 200);
  const regEncontrado = historialRes.body.respaldos?.find(
    (r) => r.id_respaldo === respaldarRes.body.id_respaldo
  );
  assert('Registro encontrado en respaldos_drive con exitoso=1 / EXITOSO',
    !!regEncontrado && Boolean(regEncontrado.exitoso) && regEncontrado.estado === 'EXITOSO');

  // ═══════════════════ 4. PROMOCIÓN ANUAL Y DEPURACIÓN ═══════════════════
  console.log('\n4. PROMOCIÓN ANUAL Y DEPURACIÓN DE PENDIENTES');

  const cicloDest = await request('POST', '/api/ciclos', {
    nombre: `T4D-${tag}`,
    correo_google: 'destino@ebbfeliciano.edu.ve',
    activo: true,
    fecha_inicio: '2029-09-16',
  }, TOKEN_DIRECTOR);
  assert('Crear ciclo destino con activo=true → 201', cicloDest.status === 201);
  const ID_CICLO_DESTINO = cicloDest.body.id_ciclo;

  // Crear grados y secciones en ciclo destino (ciclos_escolares → grados → secciones)
  const gd1 = await request('POST', '/api/grados', { nombre_grado: '1er Grado', orden: 2 }, TOKEN_DIRECTOR);
  const gd2 = await request('POST', '/api/grados', { nombre_grado: '2do Grado', orden: 3 }, TOKEN_DIRECTOR);
  const gd3 = await request('POST', '/api/grados', { nombre_grado: '3er Grado', orden: 4 }, TOKEN_DIRECTOR);
  assert('Crear grados 1ro, 2do y 3ro en ciclo destino → 201',
    gd1.status === 201 && gd2.status === 201 && gd3.status === 201);

  const sd1 = await request('POST', '/api/secciones', { id_grado: gd1.body.id_grado, id_turno: 1, letra: 'A', cupo_maximo: 10 }, TOKEN_DIRECTOR);
  const sd2 = await request('POST', '/api/secciones', { id_grado: gd2.body.id_grado, id_turno: 1, letra: 'A', cupo_maximo: 10 }, TOKEN_DIRECTOR);
  const sd3 = await request('POST', '/api/secciones', { id_grado: gd3.body.id_grado, id_turno: 1, letra: 'A', cupo_maximo: 10 }, TOKEN_DIRECTOR);
  assert('Crear secciones en ciclo destino → 201',
    sd1.status === 201 && sd2.status === 201 && sd3.status === 201);

  const promRes = await request('POST', `/api/ciclos/${ID_CICLO_ORIGEN}/promover`, {
    id_ciclo_destino: ID_CICLO_DESTINO,
  }, TOKEN_DIRECTOR);
  assert('POST /ciclos/:id/promover → 200', promRes.status === 200);
  assert('total_promovidos === 2 (1ro→2do y 2do→3ro)', promRes.body.total_promovidos === 2);
  assert('total_egresados === 1 (6to Grado)', promRes.body.total_egresados === 1);
  assert('omitidos_duplicados === 0', promRes.body.omitidos_duplicados === 0);

  const inscDestRes = await request('GET', `/api/inscripciones?id_ciclo=${ID_CICLO_DESTINO}`, null, TOKEN_DIRECTOR);
  assert('GET /inscripciones ciclo destino → 200', inscDestRes.status === 200);
  assert('2 pre-inscripciones en ciclo destino', inscDestRes.body.inscripciones?.length === 2);
  assert('Ambas pre-inscripciones tienen estatus_inscripcion POR_CONFIRMAR',
    inscDestRes.body.inscripciones?.every((i) => i.estatus_inscripcion === 'POR_CONFIRMAR'));

  const pEst1 = inscDestRes.body.inscripciones?.find((i) => i.id_estudiante === est1.body.id_estudiante);
  const pEst2 = inscDestRes.body.inscripciones?.find((i) => i.id_estudiante === est2.body.id_estudiante);
  assert('Est1 promovido de 1er Grado a 2do Grado', pEst1?.nombre_grado === '2do Grado');
  assert('Est2 promovido de 2do Grado a 3er Grado', pEst2?.nombre_grado === '3er Grado');

  const statsOrigPost = await request('GET', `/api/estadisticas/resumen?id_ciclo=${ID_CICLO_ORIGEN}`, null, TOKEN_DIRECTOR);
  assert('Est3 marcado como EGRESADO en ciclo origen',
    statsOrigPost.body.desglose_estatus?.EGRESADO === 1);

  const promDup = await request('POST', `/api/ciclos/${ID_CICLO_ORIGEN}/promover`, {
    id_ciclo_destino: ID_CICLO_DESTINO,
  }, TOKEN_DIRECTOR);
  assert('Re-ejecutar promover evita duplicados (promovidos=0, omitidos=2)',
    promDup.status === 200 &&
    promDup.body.total_promovidos === 0 &&
    promDup.body.omitidos_duplicados === 2);

  const est4 = await request('POST', '/api/estudiantes', {
    cedula_escolar: `ESC4-4-${tag}`, primer_nombre: 'Elena', primer_apellido: 'Vega',
    fecha_nacimiento: '2021-01-05', sexo: 'F',
    representantes: [{ id_usuario_representante: ID_REP, id_parentesco: 1, es_contacto_principal: true }],
  }, TOKEN_SECRETARIA);
  const insConfirmada = await request('POST', '/api/inscripciones', {
    id_estudiante: est4.body.id_estudiante, id_seccion: sd1.body.id_seccion,
    checklist_documentos: { partida_nacimiento: true, fotos: true, boleta_anterior: true, cedula_representante: true },
  }, TOKEN_SECRETARIA);
  assert('Inscripción confirmada (INSCRITO) en ciclo destino → 201', insConfirmada.status === 201);

  const depurarRes = await request('DELETE', `/api/ciclos/${ID_CICLO_DESTINO}/depurar-pendientes`, null, TOKEN_DIRECTOR);
  assert('DELETE /ciclos/:id/depurar-pendientes → 200', depurarRes.status === 200);
  assert('eliminados === 2', depurarRes.body.eliminados === 2);

  const statsDestPost = await request('GET', `/api/estadisticas/resumen?id_ciclo=${ID_CICLO_DESTINO}`, null, TOKEN_DIRECTOR);
  assert('POR_CONFIRMAR === 0 tras depuración',
    statsDestPost.body.desglose_estatus?.POR_CONFIRMAR === 0);
  assert('INSCRITO === 1 intacto tras depuración',
    statsDestPost.body.desglose_estatus?.INSCRITO === 1);

  console.log('\n══════════════════════════════════════════════════════════════════');
  console.log(` RESULTADO: ${passed} pasaron, ${failed} fallaron`);
  console.log('══════════════════════════════════════════════════════════════════\n');

  process.exit(failed > 0 ? 1 : 0);
}

run().catch((err) => {
  console.error('Error fatal en tests:', err);
  process.exit(1);
});
