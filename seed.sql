-- ============================================================
-- seed.sql  –  Datos iniciales de prueba
-- E.B.B. Maestro Feliciano Rodríguez
-- Ejecutar DESPUÉS de escuela.sql
-- ============================================================

USE ebb_feliciano_rodriguez;

-- ==========================================================
-- 1. CATÁLOGOS BASE
--    (INSERT IGNORE para no duplicar si ya se corrió escuela.sql)
-- ==========================================================

-- 1.1  Roles
INSERT IGNORE INTO roles (nombre_rol) VALUES
('DIRECTOR'),        -- id_rol = 1
('SECRETARIA'),      -- id_rol = 2
('DOCENTE'),         -- id_rol = 3
('REPRESENTANTE');   -- id_rol = 4

-- 1.2  Parentescos
INSERT IGNORE INTO parentescos (nombre_parentesco) VALUES
('MADRE'), ('PADRE'), ('TUTOR_LEGAL');

-- 1.3  Turnos
INSERT IGNORE INTO turnos (nombre_turno) VALUES
('MAÑANA'), ('TARDE');

-- 1.4  Tipos de personal
INSERT IGNORE INTO tipos_personal (nombre_tipo) VALUES
('DIRECTIVO'), ('DOCENTE'), ('ADMINISTRATIVO'), ('OBRERO');

-- 1.5  Tipos de alerta
INSERT IGNORE INTO tipos_alerta (nombre_tipo) VALUES
('NUEVA_SECCION_SECRETARIA'), ('DOCUMENTOS_PENDIENTES'), ('SISTEMA');

-- 1.6  Tipos de constancia
INSERT IGNORE INTO tipos_constancia (nombre_tipo) VALUES
('INSCRIPCION'), ('ESTUDIO'), ('BUENA_CONDUCTA'), ('RETIRO');

-- ==========================================================
-- 2. USUARIOS DE PRUEBA
--    Contraseñas: bcrypt de "Director2027!" y "Secretaria2027!"
--    Se pueden usar directamente con cualquier backend que
--    verifique bcrypt (Node.js bcrypt, PHP password_verify, etc.)
-- ==========================================================

-- 2.1  Director
INSERT INTO usuarios (
    id_rol, cedula, nombres, apellidos,
    nombre_usuario, correo, password_hash,
    telefono, activo, debe_cambiar_password,
    intentos_fallidos, creado_por
) VALUES (
    1,                                      -- id_rol  = DIRECTOR
    'V-12345678',
    'Carlos Eduardo',
    'Mendoza Pérez',
    'director.feliciano',
    'director@ebbfeliciano.edu.ve',
    -- Contraseña en texto plano para referencia: Director2027!
    '$2b$10$WnBSrtLdw0C/bIeInnTXReToy4sbZhDiy42da2B7LBdMlejxVejwa',
    '0412-5551234',
    TRUE,
    FALSE,                                  -- No forzar cambio (cuenta de prueba)
    0,
    NULL                                    -- Sin creador (es el primer usuario)
);

SET @id_director = LAST_INSERT_ID();

-- 2.2  Secretaría
INSERT INTO usuarios (
    id_rol, cedula, nombres, apellidos,
    nombre_usuario, correo, password_hash,
    telefono, activo, debe_cambiar_password,
    intentos_fallidos, creado_por
) VALUES (
    2,                                      -- id_rol  = SECRETARIA
    'V-23456789',
    'María Gabriela',
    'López Rivas',
    'secretaria.feliciano',
    'secretaria@ebbfeliciano.edu.ve',
    -- Contraseña en texto plano para referencia: Secretaria2027!
    '$2b$10$8X5TkAVkdeUne5OmZMQF3ec5cRIkbwOwB89PyVHQPV013VkUsM3F6',
    '0414-5559876',
    TRUE,
    FALSE,
    0,
    @id_director                            -- Creada por el Director
);

SET @id_secretaria = LAST_INSERT_ID();

-- ==========================================================
-- 3. CONFIGURACIÓN DEL PORTAL (registro único, PK = 1)
-- ==========================================================

INSERT INTO configuracion_portal (
    id_configuracion,
    nombre_institucion,
    mision,
    vision,
    informacion_adicional,
    galeria_fotos,
    id_usuario_actualizo
) VALUES (
    1,
    'E.B.B. Maestro Feliciano Rodríguez',

    'Formar integralmente a niños y niñas con valores éticos, cívicos y humanistas, '
    'brindando una educación de calidad que promueva el pensamiento crítico, la creatividad '
    'y el compromiso social, en un ambiente inclusivo y participativo dentro del marco de la '
    'educación bolivariana.',

    'Ser una institución educativa referencia en la comunidad por la excelencia académica, '
    'la innovación pedagógica y la formación de ciudadanos responsables, solidarios y '
    'comprometidos con el desarrollo sostenible de su entorno y del país.',

    'Fundada en 1985 en honor al insigne educador Maestro Feliciano Rodríguez. '
    'Código DEA: OD-12345678. Dirección: Av. Principal, Sector Centro, Municipio XYZ. '
    'Teléfono: (0212) 555-0000.',

    JSON_OBJECT(
        'fotos', JSON_ARRAY(
            JSON_OBJECT('url', '/img/fachada.jpg',   'titulo', 'Fachada principal',   'orden', 1),
            JSON_OBJECT('url', '/img/patio.jpg',     'titulo', 'Patio central',        'orden', 2),
            JSON_OBJECT('url', '/img/biblioteca.jpg','titulo', 'Biblioteca escolar',   'orden', 3)
        )
    ),

    @id_director
);

-- ==========================================================
-- 4. CICLO ESCOLAR ACTIVO  2026-2027
-- ==========================================================

INSERT INTO ciclos_escolares (
    nombre, correo_google, refresh_token_google,
    drive_root_id, drive_carpetas_json,
    estado, fecha_inicio, fecha_cierre
) VALUES (
    '2026-2027',
    'ebbfeliciano2027@gmail.com',
    NULL,                                   -- Se configurará al vincular Google
    NULL,
    NULL,
    'ACTIVO',
    '2026-09-16',                           -- Inicio según calendario escolar
    NULL                                    -- Aún no cerrado
);

SET @id_ciclo = LAST_INSERT_ID();

-- ==========================================================
-- 5. GRADOS ACADÉMICOS (Inicial hasta 6to Grado)
-- ==========================================================

INSERT INTO grados (id_ciclo, nombre, orden) VALUES
(@id_ciclo, 'Inicial',    1),
(@id_ciclo, '1er Grado',  2),
(@id_ciclo, '2do Grado',  3),
(@id_ciclo, '3er Grado',  4),
(@id_ciclo, '4to Grado',  5),
(@id_ciclo, '5to Grado',  6),
(@id_ciclo, '6to Grado',  7);

-- ==========================================================
-- 6. PERSONAL INSTITUCIONAL
--    (Requerido por FK para relaciones; vinculado al ciclo)
-- ==========================================================

-- 6.1  Director como personal directivo
INSERT INTO personal_institucional (
    id_ciclo, id_usuario, id_tipo_personal,
    cedula, nombres, apellidos, cargo,
    telefono, activo
) VALUES (
    @id_ciclo,
    @id_director,
    1,                          -- DIRECTIVO
    'V-12345678',
    'Carlos Eduardo',
    'Mendoza Pérez',
    'Director(a)',
    '0412-5551234',
    TRUE
);

-- 6.2  Secretaría como personal administrativo
INSERT INTO personal_institucional (
    id_ciclo, id_usuario, id_tipo_personal,
    cedula, nombres, apellidos, cargo,
    telefono, activo
) VALUES (
    @id_ciclo,
    @id_secretaria,
    3,                          -- ADMINISTRATIVO
    'V-23456789',
    'María Gabriela',
    'López Rivas',
    'Secretaria',
    '0414-5559876',
    TRUE
);

-- ==========================================================
-- RESUMEN DE CREDENCIALES DE PRUEBA
-- ==========================================================
-- ┌──────────────┬────────────────────────┬──────────────────┐
-- │ Rol          │ Usuario                │ Contraseña       │
-- ├──────────────┼────────────────────────┼──────────────────┤
-- │ Director     │ director.feliciano     │ Director2027!    │
-- │ Secretaría   │ secretaria.feliciano   │ Secretaria2027!  │
-- └──────────────┴────────────────────────┴──────────────────┘
--
-- Los hashes son bcrypt ($2a$10$…). Tu backend debe verificar
-- con la función correspondiente (ej: bcrypt.compare en Node.js).
-- ============================================================
