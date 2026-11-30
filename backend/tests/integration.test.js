// tests/integration.test.js
// Pruebas automatizadas: permisos, ciclos, secciones, alertas, personal

const http = require('http');

const BASE = 'http://localhost:4000';
let TOKEN_DIRECTOR   = '';
let TOKEN_SECRETARIA = '';
let passed = 0;
let failed = 0;

// ── Utilidad HTTP ──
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
  console.log(' PRUEBAS DE INTEGRACIÓN – Backend E.B.B.');
  console.log('══════════════════════════════════════════════\n');

  // ─────────────── 1. LOGIN ───────────────
  console.log('1. LOGIN');

  const loginDir = await request('POST', '/api/auth/login', {
    nombre_usuario: 'director.feliciano',
    password: 'Director2027!',
  });
  assert('Director login → 200', loginDir.status === 200);
  assert('Director recibe token', !!loginDir.body.token);
  assert('nombre_rol = DIRECTOR', loginDir.body.usuario?.nombre_rol === 'DIRECTOR');
  TOKEN_DIRECTOR = loginDir.body.token;

  const loginSec = await request('POST', '/api/auth/login', {
    nombre_usuario: 'secretaria.feliciano',
    password: 'Secretaria2027!',
  });
  assert('Secretaría login → 200', loginSec.status === 200);
  assert('nombre_rol = SECRETARIA', loginSec.body.usuario?.nombre_rol === 'SECRETARIA');
  TOKEN_SECRETARIA = loginSec.body.token;

  // ─────────────── 2. MIDDLEWARE: sin token / rol incorrecto ───────────────
  console.log('\n2. MIDDLEWARE DE SEGURIDAD');

  const sinToken = await request('GET', '/api/ciclos');
  assert('Sin token → 401', sinToken.status === 401);

  const secIntentaCiclo = await request('POST', '/api/ciclos', {
    nombre: '2099-2100', correo_google: 'x@g.com', fecha_inicio: '2099-09-01',
  }, TOKEN_SECRETARIA);
  assert('Secretaría POST /ciclos → 403', secIntentaCiclo.status === 403);

  // ─────────────── 3. CICLOS ESCOLARES ───────────────
  console.log('\n3. CICLOS ESCOLARES');

  const listCiclos = await request('GET', '/api/ciclos', null, TOKEN_DIRECTOR);
  assert('GET /ciclos → 200', listCiclos.status === 200);
  assert('Retorna array', Array.isArray(listCiclos.body));

  const cicloActivo = await request('GET', '/api/ciclos/activo', null, TOKEN_DIRECTOR);
  assert('GET /ciclos/activo → 200', cicloActivo.status === 200);
  assert('Ciclo activo es 2026-2027', cicloActivo.body.nombre === '2026-2027');

  // Crear un nuevo ciclo que cierra el anterior
  const nuevoCiclo = await request('POST', '/api/ciclos', {
    nombre: '2027-2028',
    correo_google: 'ebbfeliciano2028@gmail.com',
    estado: 'ACTIVO',
    fecha_inicio: '2027-09-15',
  }, TOKEN_DIRECTOR);
  assert('POST /ciclos nuevo → 201', nuevoCiclo.status === 201);
  assert('Retorna id_ciclo', !!nuevoCiclo.body.id_ciclo);

  // Verificar que el anterior se cerró
  const cicloActivoNuevo = await request('GET', '/api/ciclos/activo', null, TOKEN_DIRECTOR);
  assert('Ciclo activo ahora es 2027-2028', cicloActivoNuevo.body.nombre === '2027-2028');

  // Restaurar: reactivar 2026-2027 creando otro ciclo no es viable,
  // así que revertimos vía SQL directamente.

  // ─────────────── 4. GRADOS ───────────────
  console.log('\n4. GRADOS');

  // Crear un grado en el nuevo ciclo activo (2027-2028)
  const nuevoGrado = await request('POST', '/api/grados', {
    nombre: 'Test Grado', orden: 99,
  }, TOKEN_DIRECTOR);
  assert('POST /grados (Director) → 201', nuevoGrado.status === 201);

  const secIntentaGrado = await request('POST', '/api/grados', {
    nombre: 'Otro', orden: 98,
  }, TOKEN_SECRETARIA);
  assert('Secretaría POST /grados → 403', secIntentaGrado.status === 403);

  const listGrados = await request('GET', '/api/grados', null, TOKEN_DIRECTOR);
  assert('GET /grados → 200', listGrados.status === 200);
  assert('Retorna array de grados', Array.isArray(listGrados.body.grados));

  // ─────────────── 5. SECCIONES + ALERTA ───────────────
  console.log('\n5. SECCIONES + ALERTA AUTOMÁTICA');

  // Necesitamos el id_grado recién creado y un turno válido
  const idGradoTest = nuevoGrado.body.id_grado;

  // Secretaría crea sección → debe generar alerta
  const seccionSec = await request('POST', '/api/secciones', {
    id_grado: idGradoTest,
    id_turno: 1,          // MAÑANA
    letra: 'A',
    cupo_maximo: 25,
  }, TOKEN_SECRETARIA);
  assert('Secretaría POST /secciones → 201', seccionSec.status === 201);
  assert('alerta_generada = true', seccionSec.body.alerta_generada === true);

  // Director crea sección → sin alerta
  const seccionDir = await request('POST', '/api/secciones', {
    id_grado: idGradoTest,
    id_turno: 1,
    letra: 'B',
  }, TOKEN_DIRECTOR);
  assert('Director POST /secciones → 201', seccionDir.status === 201);
  assert('alerta_generada = false', seccionDir.body.alerta_generada === false);

  // Listar secciones
  const listSecciones = await request('GET', '/api/secciones', null, TOKEN_DIRECTOR);
  assert('GET /secciones → 200', listSecciones.status === 200);
  assert('Retorna array de secciones', Array.isArray(listSecciones.body.secciones));

  // ─────────────── 6. PERSONAL ───────────────
  console.log('\n6. PERSONAL INSTITUCIONAL');

  const secIntentaPersonal = await request('GET', '/api/personal', null, TOKEN_SECRETARIA);
  assert('Secretaría GET /personal → 403', secIntentaPersonal.status === 403);

  // Director registra personal con cuenta de usuario
  const nuevoPersonal = await request('POST', '/api/personal', {
    id_tipo_personal: 2,         // DOCENTE
    cedula: 'V-99887766',
    nombres: 'Ana María',
    apellidos: 'Torres Gil',
    cargo: 'Docente de Aula',
    telefono: '0416-5550000',
    crear_usuario: true,
    nombre_usuario: 'atorres',
    correo: 'atorres@ebbfeliciano.edu.ve',
    password: 'Docente2027!',
    id_rol: 3,                   // DOCENTE
  }, TOKEN_DIRECTOR);
  assert('POST /personal con cuenta → 201', nuevoPersonal.status === 201);
  assert('cuenta_creada = true', nuevoPersonal.body.cuenta_creada === true);
  assert('Retorna id_usuario', !!nuevoPersonal.body.id_usuario);

  // Listar personal
  const listPersonal = await request('GET', '/api/personal', null, TOKEN_DIRECTOR);
  assert('GET /personal → 200', listPersonal.status === 200);
  assert('Retorna array de personal', Array.isArray(listPersonal.body.personal));

  // Verificar que la cuenta creada puede hacer login
  const loginDocente = await request('POST', '/api/auth/login', {
    nombre_usuario: 'atorres',
    password: 'Docente2027!',
  });
  assert('Docente creado puede hacer login', loginDocente.status === 200);
  assert('nombre_rol = DOCENTE', loginDocente.body.usuario?.nombre_rol === 'DOCENTE');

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
