// tests/integration.test.js
// Pruebas automatizadas: login MD5 (4 roles), permisos, ciclos (activo BOOLEAN), grados maestros, secciones, alertas y personal (nombres atómicos)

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
  console.log('\n══════════════════════════════════════════════');
  console.log(' PRUEBAS DE INTEGRACIÓN 1 – Base, MD5 y Estructura');
  console.log('══════════════════════════════════════════════\n');

  // ─────────────── 1. LOGIN MD5 (4 ROLES DEL SEED) ───────────────
  console.log('1. LOGIN MD5 Y NOMBRES ATÓMICOS');

  const loginDir = await request('POST', '/api/auth/login', {
    nombre_usuario: 'director.feliciano',
    password: 'Director2027!',
  });
  assert('Director login MD5 → 200', loginDir.status === 200);
  assert('Director recibe token', !!loginDir.body.token);
  assert('nombre_rol = DIRECTOR', loginDir.body.usuario?.nombre_rol === 'DIRECTOR');
  assert('Devuelve primer_nombre y primer_apellido atómicos',
    loginDir.body.usuario?.primer_nombre === 'Carlos' &&
    loginDir.body.usuario?.primer_apellido === 'Mendoza');
  TOKEN_DIRECTOR = loginDir.body.token;

  const loginSec = await request('POST', '/api/auth/login', {
    nombre_usuario: 'secretaria.feliciano',
    password: 'Secretaria2027!',
  });
  assert('Secretaría login MD5 → 200', loginSec.status === 200);
  assert('nombre_rol = SECRETARIA', loginSec.body.usuario?.nombre_rol === 'SECRETARIA');
  TOKEN_SECRETARIA = loginSec.body.token;

  const loginDocSeed = await request('POST', '/api/auth/login', {
    nombre_usuario: 'docente.feliciano',
    password: 'Docente2027!',
  });
  assert('Docente seed login MD5 → 200', loginDocSeed.status === 200);

  const loginRepSeed = await request('POST', '/api/auth/login', {
    nombre_usuario: 'representante.feliciano',
    password: 'Representante2027!',
  });
  assert('Representante seed login MD5 → 200', loginRepSeed.status === 200);

  // ─────────────── 2. MIDDLEWARE DE SEGURIDAD ───────────────
  console.log('\n2. MIDDLEWARE DE SEGURIDAD');

  const sinToken = await request('GET', '/api/ciclos');
  assert('Sin token → 401', sinToken.status === 401);

  const secIntentaCiclo = await request('POST', '/api/ciclos', {
    nombre: '2099-2100', correo_google: 'x@g.com', fecha_inicio: '2099-09-01',
  }, TOKEN_SECRETARIA);
  assert('Secretaría POST /ciclos → 403', secIntentaCiclo.status === 403);

  // ─────────────── 3. CICLOS ESCOLARES (activo BOOLEAN) ───────────────
  console.log('\n3. CICLOS ESCOLARES (activo BOOLEAN)');

  const listCiclos = await request('GET', '/api/ciclos', null, TOKEN_DIRECTOR);
  assert('GET /ciclos → 200', listCiclos.status === 200);
  assert('Retorna array', Array.isArray(listCiclos.body));

  const cicloActivo = await request('GET', '/api/ciclos/activo', null, TOKEN_DIRECTOR);
  assert('GET /ciclos/activo → 200', cicloActivo.status === 200);
  assert('Ciclo activo es 2026-2027 con activo=1',
    cicloActivo.body.nombre === '2026-2027' && Boolean(cicloActivo.body.activo) === true);

  const grados2026 = await request('GET', `/api/grados?id_ciclo=${cicloActivo.body.id_ciclo}`, null, TOKEN_DIRECTOR);
  assert('GET /grados ciclo 2026-2027 incluye Inicial a 6to Grado (7)',
    grados2026.status === 200 && grados2026.body.grados?.length === 7);
  const idGradoOtraCiclo = grados2026.body.grados[0].id_grado;

  // Crear un nuevo ciclo activo que desactiva el anterior
  const nuevoCiclo = await request('POST', '/api/ciclos', {
    nombre: '2027-2028',
    correo_google: 'ebbfeliciano2028@gmail.com',
    activo: true,
    fecha_inicio: '2027-09-15',
  }, TOKEN_DIRECTOR);
  assert('POST /ciclos nuevo con activo=true → 201', nuevoCiclo.status === 201);
  assert('Retorna id_ciclo', !!nuevoCiclo.body.id_ciclo);

  const cicloActivoNuevo = await request('GET', '/api/ciclos/activo', null, TOKEN_DIRECTOR);
  assert('Ciclo activo ahora es 2027-2028', cicloActivoNuevo.body.nombre === '2027-2028');

  // ─────────────── 4. GRADOS EN CASCADA (ciclos_escolares → grados) ───────────────
  console.log('\n4. GRADOS POR CICLO (CASCADA)');

  const nuevoGrado = await request('POST', '/api/grados', {
    nombre_grado: 'Maternal', orden: 0,
  }, TOKEN_DIRECTOR);
  assert('POST /grados (Director) → 201', nuevoGrado.status === 201);
  assert('Grado enlazado al ciclo activo 2027-2028', nuevoGrado.body.id_ciclo === cicloActivoNuevo.body.id_ciclo);

  const grado1eroNuevo = await request('POST', '/api/grados', {
    nombre_grado: '1er Grado', orden: 2,
  }, TOKEN_DIRECTOR);
  assert('POST /grados 1er Grado en 2027-2028 → 201', grado1eroNuevo.status === 201);

  const secIntentaGrado = await request('POST', '/api/grados', {
    nombre_grado: 'Otro', orden: 98,
  }, TOKEN_SECRETARIA);
  assert('Secretaría POST /grados → 403', secIntentaGrado.status === 403);

  const listGrados = await request('GET', '/api/grados', null, TOKEN_DIRECTOR);
  assert('GET /grados ciclo activo → 200', listGrados.status === 200);
  assert('Ciclo 2027-2028 contiene los 2 grados creados',
    Array.isArray(listGrados.body.grados) && listGrados.body.grados.length === 2);

  // ─────────────── 5. SECCIONES + ALERTA AUTOMÁTICA (grados → secciones) ───────────────
  console.log('\n5. SECCIONES + ALERTA AUTOMÁTICA');

  const seccionOtroCiclo = await request('POST', '/api/secciones', {
    id_grado: idGradoOtraCiclo,
    id_turno: 1,
    letra: 'X',
  }, TOKEN_DIRECTOR);
  assert('POST /secciones con grado de otro ciclo → 400 rechazado', seccionOtroCiclo.status === 400);

  const idGradoTest = grado1eroNuevo.body.id_grado;

  const seccionSec = await request('POST', '/api/secciones', {
    id_grado: idGradoTest,
    id_turno: 1,
    letra: 'A',
    cupo_maximo: 25,
  }, TOKEN_SECRETARIA);
  assert('Secretaría POST /secciones → 201', seccionSec.status === 201);
  assert('alerta_generada = true', seccionSec.body.alerta_generada === true);

  const seccionDir = await request('POST', '/api/secciones', {
    id_grado: idGradoTest,
    id_turno: 1,
    letra: 'B',
  }, TOKEN_DIRECTOR);
  assert('Director POST /secciones → 201', seccionDir.status === 201);
  assert('alerta_generada = false', seccionDir.body.alerta_generada === false);

  const listSecciones = await request('GET', '/api/secciones', null, TOKEN_DIRECTOR);
  assert('GET /secciones → 200', listSecciones.status === 200);
  assert('Retorna array de secciones', Array.isArray(listSecciones.body.secciones));

  // ─────────────── 6. PERSONAL INSTITUCIONAL (NOMBRES ATÓMICOS + MD5) ───────────────
  console.log('\n6. PERSONAL INSTITUCIONAL');

  const secIntentaPersonal = await request('GET', '/api/personal', null, TOKEN_SECRETARIA);
  assert('Secretaría GET /personal → 403', secIntentaPersonal.status === 403);

  const nuevoPersonal = await request('POST', '/api/personal', {
    id_tipo_personal: 2,
    cedula: 'V-99887766',
    primer_nombre: 'Ana',
    segundo_nombre: 'María',
    primer_apellido: 'Torres',
    segundo_apellido: 'Gil',
    cargo: 'Docente de Aula',
    telefono: '0416-5550000',
    id_parroquia: 473,
    direccion_detalle: 'Sector La Plaza, Cuara',
    crear_usuario: true,
    nombre_usuario: 'atorres',
    correo: 'atorres@ebbfeliciano.edu.ve',
    password: 'Docente2027!',
    id_rol: 3,
  }, TOKEN_DIRECTOR);
  assert('POST /personal con nombres atómicos, MD5 y parroquia → 201', nuevoPersonal.status === 201);
  assert('cuenta_creada = true', nuevoPersonal.body.cuenta_creada === true);
  assert('Retorna id_usuario', !!nuevoPersonal.body.id_usuario);

  const listPersonal = await request('GET', '/api/personal', null, TOKEN_DIRECTOR);
  assert('GET /personal → 200', listPersonal.status === 200);
  const pAna = listPersonal.body.personal?.find((p) => p.cedula === 'V-99887766');
  assert('Personal resuelve ubicación territorial vía id_parroquia (Cuara / Jiménez / Lara)',
    pAna?.primer_nombre === 'Ana' &&
    pAna?.parroquia === 'Cuara' &&
    pAna?.municipio === 'Jiménez' &&
    pAna?.estado === 'Lara' &&
    pAna?.codigo_iso === 'VE-K');

  const loginDocente = await request('POST', '/api/auth/login', {
    nombre_usuario: 'atorres',
    password: 'Docente2027!',
  });
  assert('Docente creado con MD5 puede hacer login → 200', loginDocente.status === 200);
  assert('nombre_rol = DOCENTE', loginDocente.body.usuario?.nombre_rol === 'DOCENTE');

  // ─────────────── 7. CATÁLOGO TERRITORIAL DE VENEZUELA ───────────────
  console.log('\n7. DIVISIÓN POLÍTICO-TERRITORIAL DE VENEZUELA');

  const resEstados = await request('GET', '/api/ubicacion/estados');
  assert('GET /ubicacion/estados (público) → 200', resEstados.status === 200);
  assert('Retorna exactamente 25 entidades federales', resEstados.body.estados?.length === 25);
  const lara = resEstados.body.estados?.find((e) => e.codigo_iso === 'VE-K');
  assert('Incluye Estado Lara con codigo_iso VE-K', lara?.estado === 'Lara');

  const resMuns = await request('GET', `/api/ubicacion/municipios/${lara.id_estado}`);
  assert('GET /ubicacion/municipios/:id_estado → 200', resMuns.status === 200);
  const jimenez = resMuns.body.municipios?.find((m) => m.municipio === 'Jiménez');
  assert('Incluye Municipio Jiménez en Lara', !!jimenez);

  const resParrs = await request('GET', `/api/ubicacion/parroquias/${jimenez.id_municipio}`);
  assert('GET /ubicacion/parroquias/:id_municipio → 200', resParrs.status === 200);
  const cuara = resParrs.body.parroquias?.find((p) => p.parroquia === 'Cuara');
  assert('Incluye Parroquia Cuara en Jiménez', cuara?.id_parroquia === 473);

  const resCiudades = await request('GET', `/api/ubicacion/ciudades/${lara.id_estado}`);
  assert('GET /ubicacion/ciudades/:id_estado → 200', resCiudades.status === 200);
  const bqto = resCiudades.body.ciudades?.find((c) => c.ciudad === 'Barquisimeto');
  assert('Incluye Barquisimeto como capital y Quíbor',
    Boolean(bqto?.capital) && resCiudades.body.ciudades?.some((c) => c.ciudad === 'Quíbor'));

  const resMun404 = await request('GET', '/api/ubicacion/municipios/999');
  assert('Estado inexistente → 404', resMun404.status === 404);

  const resPar400 = await request('GET', '/api/ubicacion/parroquias/abc');
  assert('Municipio inválido → 400', resPar400.status === 400);

  // ─────────────── RESUMEN ───────────────
  console.log('\n══════════════════════════════════════════════');
  console.log(` RESULTADO: ${passed} pasaron, ${failed} fallaron`);
  console.log('══════════════════════════════════════════════\n');

  process.exit(failed > 0 ? 1 : 0);
}

run().catch((err) => {
  console.error('Error fatal en tests:', err);
  process.exit(1);
});
