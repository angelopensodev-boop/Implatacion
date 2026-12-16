// tests/integration2.test.js
// Pruebas: representantes y estudiantes (nombres atómicos + MD5), inscripciones, cupo y alertas

const http = require('http');

const BASE = process.env.API_URL || 'http://localhost:3000';
let TOKEN_DIRECTOR   = '';
let TOKEN_SECRETARIA = '';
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
  console.log('\n══════════════════════════════════════════════════════');
  console.log(' PRUEBAS DE INTEGRACIÓN 2 – Secretaría y Control');
  console.log('══════════════════════════════════════════════════════\n');

  console.log('0. LOGIN');
  const loginDir = await request('POST', '/api/auth/login', {
    nombre_usuario: 'director.feliciano', password: 'Director2027!',
  });
  assert('Director login → 200', loginDir.status === 200);
  TOKEN_DIRECTOR = loginDir.body.token;

  const loginSec = await request('POST', '/api/auth/login', {
    nombre_usuario: 'secretaria.feliciano', password: 'Secretaria2027!',
  });
  assert('Secretaría login → 200', loginSec.status === 200);
  TOKEN_SECRETARIA = loginSec.body.token;

  const cicloRes = await request('GET', '/api/ciclos/activo', null, TOKEN_DIRECTOR);
  assert('Hay ciclo activo (activo=true)', cicloRes.status === 200 && Boolean(cicloRes.body.activo));

  const gradosRes = await request('GET', '/api/grados', null, TOKEN_DIRECTOR);
  let grado3ro = gradosRes.body.grados?.find((g) => g.nombre_grado === '3er Grado');
  if (!grado3ro) {
    const gRes = await request('POST', '/api/grados', { nombre_grado: '3er Grado', orden: 4 }, TOKEN_DIRECTOR);
    grado3ro = { id_grado: gRes.body.id_grado };
  }
  const ID_GRADO = grado3ro.id_grado;

  // Crear sección Z con cupo_maximo = 2 para probar cupo lleno
  const secRes = await request('POST', '/api/secciones', {
    id_grado: ID_GRADO, id_turno: 1, letra: 'Z', cupo_maximo: 2,
  }, TOKEN_DIRECTOR);
  assert('Crear sección cupo=2 → 201', secRes.status === 201);
  const ID_SECCION = secRes.body.id_seccion;

  // ═══════════════════════════════════════════════════
  // 1. REPRESENTANTES (NOMBRES ATÓMICOS + MD5)
  // ═══════════════════════════════════════════════════
  console.log('\n1. REPRESENTANTES');

  const repRes = await request('POST', '/api/representantes', {
    cedula: 'V-55667788',
    primer_nombre: 'Luisa',
    segundo_nombre: 'Elena',
    primer_apellido: 'García',
    segundo_apellido: 'Morales',
    telefono: '0424-5551111',
    id_parroquia: 473,
    direccion_detalle: 'Calle 5, El Molino',
    correo: 'luisa.garcia@correo.com',
    nombre_usuario: 'lgarcia',
    password: 'Representante2027!',
  }, TOKEN_SECRETARIA);
  assert('POST /representantes → 201', repRes.status === 201);
  assert('Retorna id_usuario', !!repRes.body.id_usuario);
  const ID_REP = repRes.body.id_usuario;

  const busqCed = await request('GET', '/api/representantes?cedula=V-5566', null, TOKEN_SECRETARIA);
  assert('GET /representantes?cedula → encuentra', busqCed.status === 200 && busqCed.body.length > 0);

  const busqNom = await request('GET', '/api/representantes?nombre=Luisa', null, TOKEN_SECRETARIA);
  assert('GET /representantes?nombre → encuentra', busqNom.status === 200 && busqNom.body.length > 0);

  const repDetalle = await request('GET', `/api/representantes/${ID_REP}`, null, TOKEN_SECRETARIA);
  assert('GET /representantes/:id → 200', repDetalle.status === 200);
  assert('Representante resuelve ubicación en cascada (Cuara / Jiménez / Lara)',
    repDetalle.body.representante?.parroquia === 'Cuara' &&
    repDetalle.body.representante?.municipio === 'Jiménez' &&
    repDetalle.body.representante?.estado === 'Lara');
  assert('Tiene array estudiantes', Array.isArray(repDetalle.body.estudiantes));

  const loginRep = await request('POST', '/api/auth/login', {
    nombre_usuario: 'lgarcia', password: 'Representante2027!',
  });
  assert('Representante creado con MD5 puede hacer login', loginRep.status === 200);
  assert('nombre_rol = REPRESENTANTE', loginRep.body.usuario?.nombre_rol === 'REPRESENTANTE');

  const repDup = await request('POST', '/api/representantes', {
    cedula: 'V-55667788', primer_nombre: 'Luisa', primer_apellido: 'García',
    password: 'otra123',
  }, TOKEN_SECRETARIA);
  assert('Representante cédula duplicada → cuenta_existente', repDup.body.cuenta_existente === true);

  // ═══════════════════════════════════════════════════
  // 2. ESTUDIANTES (NOMBRES ATÓMICOS)
  // ═══════════════════════════════════════════════════
  console.log('\n2. ESTUDIANTES');

  const estRes = await request('POST', '/api/estudiantes', {
    cedula_escolar: 'ESC-00001',
    primer_nombre: 'Andrés',
    segundo_nombre: 'José',
    primer_apellido: 'García',
    segundo_apellido: 'Pérez',
    fecha_nacimiento: '2018-03-15',
    sexo: 'M',
    id_parroquia: 473,
    direccion_detalle: 'Calle 5, El Molino',
    representantes: [
      { id_usuario_representante: ID_REP, id_parentesco: 1, es_contacto_principal: true },
    ],
  }, TOKEN_SECRETARIA);
  assert('POST /estudiantes con nombres atómicos y parroquia → 201', estRes.status === 201);
  assert('representantes_vinculados = 1', estRes.body.representantes_vinculados === 1);
  const ID_EST1 = estRes.body.id_estudiante;

  const est2Res = await request('POST', '/api/estudiantes', {
    cedula_escolar: 'ESC-00002',
    primer_nombre: 'María',
    segundo_nombre: 'Valentina',
    primer_apellido: 'García',
    segundo_apellido: 'Pérez',
    fecha_nacimiento: '2019-07-20',
    sexo: 'F',
    representantes: [
      { id_usuario_representante: ID_REP, id_parentesco: 1, es_contacto_principal: true },
    ],
  }, TOKEN_SECRETARIA);
  assert('POST segundo estudiante → 201', est2Res.status === 201);
  const ID_EST2 = est2Res.body.id_estudiante;

  const est3Res = await request('POST', '/api/estudiantes', {
    cedula_escolar: 'ESC-00003',
    primer_nombre: 'Carlos',
    segundo_nombre: 'Daniel',
    primer_apellido: 'López',
    segundo_apellido: 'Roa',
    fecha_nacimiento: '2017-11-01',
    sexo: 'M',
    representantes: [
      { id_usuario_representante: ID_REP, id_parentesco: 3, es_contacto_principal: false },
    ],
  }, TOKEN_SECRETARIA);
  assert('POST tercer estudiante → 201', est3Res.status === 201);
  const ID_EST3 = est3Res.body.id_estudiante;

  const busqEst = await request('GET', '/api/estudiantes?cedula_escolar=ESC-0000', null, TOKEN_SECRETARIA);
  assert('GET /estudiantes?cedula_escolar → encuentra', busqEst.status === 200 && busqEst.body.length >= 2);

  const estDetalle = await request('GET', `/api/estudiantes/${ID_EST1}`, null, TOKEN_SECRETARIA);
  assert('GET /estudiantes/:id → 200', estDetalle.status === 200);
  assert('Estudiante resuelve ubicación territorial (Cuara / Jiménez / Lara)',
    estDetalle.body.estudiante?.parroquia === 'Cuara' &&
    estDetalle.body.estudiante?.municipio === 'Jiménez' &&
    estDetalle.body.estudiante?.estado === 'Lara' &&
    estDetalle.body.estudiante?.direccion_detalle === 'Calle 5, El Molino');
  assert('Tiene representantes vinculados', estDetalle.body.representantes.length > 0);

  const estParroquiaMala = await request('POST', '/api/estudiantes', {
    cedula_escolar: 'ESC-BAD-PAR', primer_nombre: 'Test', primer_apellido: 'Test',
    fecha_nacimiento: '2018-01-01', sexo: 'M', id_parroquia: 999999,
    representantes: [{ id_usuario_representante: ID_REP, id_parentesco: 1 }],
  }, TOKEN_SECRETARIA);
  assert('Parroquia inexistente en POST /estudiantes → 400', estParroquiaMala.status === 400);

  const repDetalle2 = await request('GET', `/api/representantes/${ID_REP}`, null, TOKEN_SECRETARIA);
  assert('Representante ahora tiene estudiantes', repDetalle2.body.estudiantes.length > 0);

  const estDup = await request('POST', '/api/estudiantes', {
    cedula_escolar: 'ESC-00001', primer_nombre: 'Otro', primer_apellido: 'Otro',
    fecha_nacimiento: '2018-01-01', sexo: 'M',
    representantes: [{ id_usuario_representante: ID_REP, id_parentesco: 1 }],
  }, TOKEN_SECRETARIA);
  assert('Cédula escolar duplicada → 409', estDup.status === 409);

  // ═══════════════════════════════════════════════════
  // 3. INSCRIPCIONES + CUPO + ALERTA DOCUMENTOS
  // ═══════════════════════════════════════════════════
  console.log('\n3. INSCRIPCIONES + CUPO + ALERTA DOCUMENTOS');

  const insc1 = await request('POST', '/api/inscripciones', {
    id_estudiante: ID_EST1,
    id_seccion: ID_SECCION,
    checklist_documentos: {
      partida_nacimiento: true, fotos: true,
      boleta_anterior: true, cedula_representante: true,
    },
  }, TOKEN_SECRETARIA);
  assert('Inscripción 1 → 201', insc1.status === 201);
  assert('documentos_completos = true', insc1.body.documentos_completos === true);
  assert('alerta_documentos = false', insc1.body.alerta_documentos === false);

  const insc2 = await request('POST', '/api/inscripciones', {
    id_estudiante: ID_EST2,
    id_seccion: ID_SECCION,
    checklist_documentos: {
      partida_nacimiento: true, fotos: false,
      boleta_anterior: false, cedula_representante: true,
    },
  }, TOKEN_SECRETARIA);
  assert('Inscripción 2 (docs incompletos) → 201', insc2.status === 201);
  assert('documentos_completos = false', insc2.body.documentos_completos === false);
  assert('alerta_documentos = true', insc2.body.alerta_documentos === true);

  const insc3 = await request('POST', '/api/inscripciones', {
    id_estudiante: ID_EST3,
    id_seccion: ID_SECCION,
    checklist_documentos: {
      partida_nacimiento: true, fotos: true,
      boleta_anterior: true, cedula_representante: true,
    },
  }, TOKEN_SECRETARIA);
  assert('Inscripción 3 (cupo lleno) → 400', insc3.status === 400);
  assert('Mensaje menciona "Cupo lleno"', insc3.body.mensaje?.includes('Cupo lleno'));

  const inscDup = await request('POST', '/api/inscripciones', {
    id_estudiante: ID_EST1,
    id_seccion: ID_SECCION,
    checklist_documentos: { partida_nacimiento: true, fotos: true, boleta_anterior: true, cedula_representante: true },
  }, TOKEN_SECRETARIA);
  assert('Estudiante ya inscrito → 409', inscDup.status === 409);

  const listInsc = await request('GET', '/api/inscripciones', null, TOKEN_SECRETARIA);
  assert('GET /inscripciones → 200', listInsc.status === 200);
  assert('Retorna estatus_inscripcion',
    Array.isArray(listInsc.body.inscripciones) &&
    listInsc.body.inscripciones[0]?.estatus_inscripcion === 'INSCRITO');

  const estDetalle2 = await request('GET', `/api/estudiantes/${ID_EST1}`, null, TOKEN_SECRETARIA);
  assert('Estudiante tiene historial de inscripciones', estDetalle2.body.inscripciones.length > 0);

  // ═══════════════════════════════════════════════════
  // 4. ALERTAS
  // ═══════════════════════════════════════════════════
  console.log('\n4. ALERTAS');

  const alertasPend = await request('GET', '/api/alertas?leida=0', null, TOKEN_DIRECTOR);
  assert('GET /alertas?leida=0 → 200', alertasPend.status === 200);
  assert('Hay alertas pendientes', alertasPend.body.length > 0);

  const alertaDoc = alertasPend.body.find((a) => a.tipo_alerta === 'DOCUMENTOS_PENDIENTES');
  assert('Existe alerta DOCUMENTOS_PENDIENTES', !!alertaDoc);

  if (alertaDoc) {
    const atender = await request('PATCH', `/api/alertas/${alertaDoc.id_alerta}/atender`, {}, TOKEN_DIRECTOR);
    assert('PATCH /alertas/:id/atender → 200', atender.status === 200);

    const alertasPost = await request('GET', '/api/alertas?leida=0', null, TOKEN_DIRECTOR);
    const sigueAhi = alertasPost.body.find((a) => a.id_alerta === alertaDoc.id_alerta);
    assert('Alerta atendida ya no aparece en pendientes', !sigueAhi);

    const alertasAtendidas = await request('GET', '/api/alertas?leida=1', null, TOKEN_DIRECTOR);
    const enAtendidas = alertasAtendidas.body.find((a) => a.id_alerta === alertaDoc.id_alerta);
    assert('Alerta aparece en atendidas (leida=1)', !!enAtendidas);
  }

  const alertaFake = await request('PATCH', '/api/alertas/999999/atender', {}, TOKEN_DIRECTOR);
  assert('Atender alerta inexistente → 404', alertaFake.status === 404);

  console.log('\n══════════════════════════════════════════════════════');
  console.log(` RESULTADO: ${passed} pasaron, ${failed} fallaron`);
  console.log('══════════════════════════════════════════════════════\n');

  process.exit(failed > 0 ? 1 : 0);
}

run().catch((err) => {
  console.error('Error fatal en tests:', err);
  process.exit(1);
});
