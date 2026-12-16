// tests/integration3.test.js
// Pruebas: módulo docente + portal representante con diferenciación detallada (Bloque B)

const http = require('http');

const BASE = process.env.API_URL || 'http://localhost:3000';
let TOKEN_DIRECTOR   = '';
let TOKEN_SECRETARIA = '';
let TOKEN_DOCENTE    = '';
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
  if (condition) { console.log(`  ✅ ${label}`); passed++; }
  else           { console.log(`  ❌ ${label}`); failed++; }
}

async function run() {
  console.log('\n══════════════════════════════════════════════════════════');
  console.log(' PRUEBAS DE INTEGRACIÓN 3 – Docente + Portal Representante');
  console.log('══════════════════════════════════════════════════════════\n');

  console.log('0. SETUP (login + datos de prueba con nombres atómicos)');

  const ld = await request('POST', '/api/auth/login', {
    nombre_usuario: 'director.feliciano', password: 'Director2027!',
  });
  assert('Director login', ld.status === 200);
  TOKEN_DIRECTOR = ld.body.token;

  const ls = await request('POST', '/api/auth/login', {
    nombre_usuario: 'secretaria.feliciano', password: 'Secretaria2027!',
  });
  assert('Secretaría login', ls.status === 200);
  TOKEN_SECRETARIA = ls.body.token;

  const ciclo = await request('GET', '/api/ciclos/activo', null, TOKEN_DIRECTOR);
  assert('Hay ciclo activo', ciclo.status === 200);

  const docRes = await request('POST', '/api/personal', {
    id_tipo_personal: 2, cedula: 'V-33445566',
    primer_nombre: 'Pedro', segundo_nombre: 'Luis',
    primer_apellido: 'Ramírez', segundo_apellido: 'Bravo',
    cargo: 'Docente de Aula', telefono: '0412-7770000',
    crear_usuario: true,
    nombre_usuario: 'pramirez', correo: 'pramirez@ebb.edu.ve',
    password: 'Docente2027!', id_rol: 3,
  }, TOKEN_DIRECTOR);
  assert('Crear docente → 201 o 409 (ya existe)', [201, 409].includes(docRes.status));

  const loginDoc = await request('POST', '/api/auth/login', {
    nombre_usuario: 'pramirez', password: 'Docente2027!',
  });
  assert('Docente login MD5', loginDoc.status === 200);
  TOKEN_DOCENTE = loginDoc.body.token;
  const ID_DOCENTE = loginDoc.body.usuario.id_usuario;

  const gradosRes = await request('GET', '/api/grados', null, TOKEN_DIRECTOR);
  let grado2do = gradosRes.body.grados?.find((g) => g.nombre_grado === '2do Grado');
  if (!grado2do) {
    const g2Res = await request('POST', '/api/grados', { nombre_grado: '2do Grado', orden: 3 }, TOKEN_DIRECTOR);
    grado2do = { id_grado: g2Res.body.id_grado };
  }
  let grado4to = gradosRes.body.grados?.find((g) => g.nombre_grado === '4to Grado');
  if (!grado4to) {
    const g4Res = await request('POST', '/api/grados', { nombre_grado: '4to Grado', orden: 5 }, TOKEN_DIRECTOR);
    grado4to = { id_grado: g4Res.body.id_grado };
  }

  const secA = await request('POST', '/api/secciones', {
    id_grado: grado2do.id_grado, id_turno: 1, letra: 'D', cupo_maximo: 30,
    id_usuario_docente: ID_DOCENTE,
  }, TOKEN_DIRECTOR);
  assert('Crear sección D (docente asignado) → 201', secA.status === 201);
  const ID_SECCION_A = secA.body.id_seccion;

  const secB = await request('POST', '/api/secciones', {
    id_grado: grado4to.id_grado, id_turno: 1, letra: 'E', cupo_maximo: 30,
  }, TOKEN_DIRECTOR);
  assert('Crear sección E (sin docente) → 201', secB.status === 201);
  const ID_SECCION_B = secB.body.id_seccion;

  const repRes = await request('POST', '/api/representantes', {
    cedula: 'V-77889900',
    primer_nombre: 'Rosa', segundo_nombre: 'María',
    primer_apellido: 'Pérez', segundo_apellido: 'Díaz',
    telefono: '0426-1112222', nombre_usuario: 'rperez',
    correo: 'rperez@correo.com', password: 'Repre2027!',
  }, TOKEN_SECRETARIA);
  assert('Crear representante', [201, 409].includes(repRes.status));
  const ID_REP = repRes.body.id_usuario;

  const loginRep = await request('POST', '/api/auth/login', {
    nombre_usuario: 'rperez', password: 'Repre2027!',
  });
  assert('Representante login MD5', loginRep.status === 200);
  TOKEN_REP = loginRep.body.token;

  // Crear 2 hermanos en distintos grados (2do Grado D y 4to Grado E)
  const est1 = await request('POST', '/api/estudiantes', {
    cedula_escolar: 'ESC-T3-001',
    primer_nombre: 'Sofía', segundo_nombre: 'Valentina',
    primer_apellido: 'Pérez', segundo_apellido: 'Ruiz',
    fecha_nacimiento: '2018-05-10', sexo: 'F',
    representantes: [{ id_usuario_representante: ID_REP, id_parentesco: 1, es_contacto_principal: true }],
  }, TOKEN_SECRETARIA);
  assert('Crear estudiante 1', [201, 409].includes(est1.status));
  const ID_EST1 = est1.body.id_estudiante;

  const est2 = await request('POST', '/api/estudiantes', {
    cedula_escolar: 'ESC-T3-002',
    cedula_identidad: 'V-34111222',
    primer_nombre: 'Diego', segundo_nombre: 'Alejandro',
    primer_apellido: 'Pérez', segundo_apellido: 'Ruiz',
    fecha_nacimiento: '2016-02-28', sexo: 'M',
    representantes: [{ id_usuario_representante: ID_REP, id_parentesco: 1, es_contacto_principal: true }],
  }, TOKEN_SECRETARIA);
  assert('Crear estudiante 2 (hermano mayor con C.I.)', [201, 409].includes(est2.status));
  const ID_EST2 = est2.body.id_estudiante;

  const insc1 = await request('POST', '/api/inscripciones', {
    id_estudiante: ID_EST1, id_seccion: ID_SECCION_A,
    checklist_documentos: { partida_nacimiento: true, fotos: true, boleta_anterior: true, cedula_representante: true },
  }, TOKEN_SECRETARIA);
  assert('Inscribir est1 en sección A (2do Grado D)', insc1.status === 201);
  const ID_INSCRIPCION_1 = insc1.body.id_inscripcion;

  const insc2 = await request('POST', '/api/inscripciones', {
    id_estudiante: ID_EST2, id_seccion: ID_SECCION_B,
    checklist_documentos: { partida_nacimiento: true, fotos: false, boleta_anterior: true, cedula_representante: true },
  }, TOKEN_SECRETARIA);
  assert('Inscribir est2 en sección B (4to Grado E)', insc2.status === 201);
  const ID_INSCRIPCION_2 = insc2.body.id_inscripcion;

  // ═══════════════════════════════════════════════════
  // 1. MIS SECCIONES (Docente)
  // ═══════════════════════════════════════════════════
  console.log('\n1. DOCENTE – MIS SECCIONES');

  const misSec = await request('GET', '/api/docente/mis-secciones', null, TOKEN_DOCENTE);
  assert('GET /docente/mis-secciones → 200', misSec.status === 200);
  assert('Tiene secciones asignadas', misSec.body.secciones?.length > 0);

  const secDocente = misSec.body.secciones.find(s => s.id_seccion === ID_SECCION_A);
  assert('Sección A aparece en mis-secciones', !!secDocente);
  assert('Sección A tiene estudiantes inscritos', secDocente?.estudiantes?.length > 0);

  const secNoAuth = await request('GET', '/api/docente/mis-secciones', null, TOKEN_SECRETARIA);
  assert('Secretaría GET /docente/mis-secciones → 403', secNoAuth.status === 403);

  // ═══════════════════════════════════════════════════
  // 2. NOTAS (Docente)
  // ═══════════════════════════════════════════════════
  console.log('\n2. DOCENTE – REGISTRO DE NOTAS');

  const nota1 = await request('POST', '/api/docente/notas', {
    id_inscripcion: ID_INSCRIPCION_1,
    lapso: '1ER_LAPSO',
    calificaciones_json: { matematica: 18, lenguaje: 17, ciencias: 19, sociales: 16 },
  }, TOKEN_DOCENTE);
  assert('POST notas est1 (su sección) → 201', nota1.status === 201);

  const nota1b = await request('POST', '/api/docente/notas', {
    id_inscripcion: ID_INSCRIPCION_1,
    lapso: '1ER_LAPSO',
    calificaciones_json: { matematica: 20, lenguaje: 17, ciencias: 19, sociales: 16 },
  }, TOKEN_DOCENTE);
  assert('Actualizar notas mismo lapso → 201 (upsert)', nota1b.status === 201);

  const nota2 = await request('POST', '/api/docente/notas', {
    id_inscripcion: ID_INSCRIPCION_1,
    lapso: '2DO_LAPSO',
    calificaciones_json: { matematica: 15, lenguaje: 18, ciencias: 20, sociales: 17 },
  }, TOKEN_DOCENTE);
  assert('POST notas 2DO_LAPSO → 201', nota2.status === 201);

  const notaProhibida = await request('POST', '/api/docente/notas', {
    id_inscripcion: ID_INSCRIPCION_2,
    lapso: '1ER_LAPSO',
    calificaciones_json: { matematica: 10 },
  }, TOKEN_DOCENTE);
  assert('Notas est2 (otra sección) → 403', notaProhibida.status === 403);

  const notasSec = await request('GET', `/api/docente/notas/${ID_SECCION_A}`, null, TOKEN_DOCENTE);
  assert('GET notas de sección A → 200', notasSec.status === 200);
  assert('Hay notas registradas', notasSec.body.notas?.length > 0);

  const notasLapso = await request('GET',
    `/api/docente/notas/${ID_SECCION_A}?lapso=1ER_LAPSO`, null, TOKEN_DOCENTE);
  assert('Filtro por lapso → solo 1ER_LAPSO',
    notasLapso.body.notas?.every(n => n.lapso === '1ER_LAPSO'));

  const notasOtraSec = await request('GET',
    `/api/docente/notas/${ID_SECCION_B}`, null, TOKEN_DOCENTE);
  assert('GET notas sección B (no asignada) → 403', notasOtraSec.status === 403);

  // ═══════════════════════════════════════════════════
  // 3. NOVEDADES (Docente)
  // ═══════════════════════════════════════════════════
  console.log('\n3. DOCENTE – NOVEDADES');

  const nov1 = await request('POST', '/api/docente/novedades', {
    alcance: 'ESTUDIANTE',
    id_seccion: ID_SECCION_A,
    id_estudiante: ID_EST1,
    titulo: 'Excelente participación',
    descripcion: 'Sofía destacó en la actividad de matemáticas del día.',
    fecha_evento: '2027-02-15',
    visible_representante: true,
  }, TOKEN_DOCENTE);
  assert('POST novedad ESTUDIANTE → 201', nov1.status === 201);

  const nov2 = await request('POST', '/api/docente/novedades', {
    alcance: 'SECCION',
    id_seccion: ID_SECCION_A,
    titulo: 'Reunión de padres',
    descripcion: 'Se convoca reunión de padres para el 20 de febrero.',
    fecha_evento: '2027-02-20',
  }, TOKEN_DOCENTE);
  assert('POST novedad SECCION → 201', nov2.status === 201);

  const novProhibida = await request('POST', '/api/docente/novedades', {
    alcance: 'ESTUDIANTE',
    id_seccion: ID_SECCION_B,
    id_estudiante: ID_EST2,
    titulo: 'Test', descripcion: 'Test', fecha_evento: '2027-02-15',
  }, TOKEN_DOCENTE);
  assert('Novedad est2 (otra sección) → 403', novProhibida.status === 403);

  // ═══════════════════════════════════════════════════
  // 4. PORTAL REPRESENTANTE – DIFERENCIACIÓN DE HERMANOS (BLOQUE B)
  // ═══════════════════════════════════════════════════
  console.log('\n4. PORTAL REPRESENTANTE (BLOQUE B)');

  const misRep = await request('GET', '/api/mi-portal/representados', null, TOKEN_REP);
  assert('GET /mi-portal/representados → 200', misRep.status === 200);
  assert('Devuelve los 2 hermanos representados', misRep.body.representados?.length === 2);

  const repEst1 = misRep.body.representados.find(r => r.id_estudiante === ID_EST1);
  const repEst2 = misRep.body.representados.find(r => r.id_estudiante === ID_EST2);

  assert('Hermano 1 incluye nombres atómicos, sexo, parentesco y cedula_escolar',
    repEst1?.primer_nombre === 'Sofía' &&
    repEst1?.segundo_nombre === 'Valentina' &&
    repEst1?.primer_apellido === 'Pérez' &&
    repEst1?.sexo === 'F' &&
    repEst1?.parentesco === 'MADRE' &&
    repEst1?.cedula_escolar === 'ESC-T3-001');

  assert('Hermano 1 incluye grado, seccion, turno, estatus_inscripcion y docente_nombre',
    repEst1?.inscripcion_actual?.grado === '2do Grado' &&
    repEst1?.inscripcion_actual?.seccion === 'D' &&
    repEst1?.inscripcion_actual?.turno === 'MAÑANA' &&
    repEst1?.inscripcion_actual?.estatus_inscripcion === 'INSCRITO' &&
    repEst1?.inscripcion_actual?.docente_nombre?.includes('Pedro'));

  assert('Hermano 2 diferenciado en 4to Grado E con cedula_identidad y recaudos pendientes',
    repEst2?.cedula_identidad === 'V-34111222' &&
    repEst2?.inscripcion_actual?.grado === '4to Grado' &&
    repEst2?.inscripcion_actual?.seccion === 'E' &&
    repEst2?.inscripcion_actual?.documentos_completos === false &&
    repEst2?.inscripcion_actual?.detalle_checklist?.pendientes_count >= 1);

  const boletin = await request('GET',
    `/api/mi-portal/representados/${ID_EST1}/boletin`, null, TOKEN_REP);
  assert('GET boletín est1 → 200', boletin.status === 200);
  assert('Boletín tiene notas y novedades',
    boletin.body.notas?.length > 0 && boletin.body.novedades?.length > 0);

  const notaPrimerLapso = boletin.body.notas.find(n => n.lapso === '1ER_LAPSO');
  if (notaPrimerLapso) {
    const cal = typeof notaPrimerLapso.calificaciones_json === 'string'
      ? JSON.parse(notaPrimerLapso.calificaciones_json)
      : notaPrimerLapso.calificaciones_json;
    assert('Matemática actualizada a 20 (upsert)', cal.matematica === 20);
  }

  const boletinProhibido = await request('GET',
    `/api/mi-portal/representados/999999/boletin`, null, TOKEN_REP);
  assert('Boletín estudiante no representado → 403', boletinProhibido.status === 403);

  const dirPortal = await request('GET', '/api/mi-portal/representados', null, TOKEN_DIRECTOR);
  assert('Director GET /mi-portal → 403', dirPortal.status === 403);

  console.log('\n══════════════════════════════════════════════════════════');
  console.log(` RESULTADO: ${passed} pasaron, ${failed} fallaron`);
  console.log('══════════════════════════════════════════════════════════\n');

  process.exit(failed > 0 ? 1 : 0);
}

run().catch((err) => {
  console.error('Error fatal en tests:', err);
  process.exit(1);
});
