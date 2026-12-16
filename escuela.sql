CREATE DATABASE IF NOT EXISTS ebb_feliciano_rodriguez
CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE ebb_feliciano_rodriguez;

-- ==========================================================
-- 1. TABLAS CATÁLOGO Y MAESTRAS (Todas con estatus BOOLEAN)
-- ==========================================================

CREATE TABLE IF NOT EXISTS roles (
    id_rol TINYINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nombre_rol VARCHAR(30) NOT NULL UNIQUE,
    estatus BOOLEAN NOT NULL DEFAULT TRUE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS parentescos (
    id_parentesco TINYINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nombre_parentesco VARCHAR(30) NOT NULL UNIQUE,
    estatus BOOLEAN NOT NULL DEFAULT TRUE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS turnos (
    id_turno TINYINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nombre_turno VARCHAR(20) NOT NULL UNIQUE,
    estatus BOOLEAN NOT NULL DEFAULT TRUE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS tipos_personal (
    id_tipo_personal TINYINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nombre_tipo VARCHAR(30) NOT NULL UNIQUE,
    estatus BOOLEAN NOT NULL DEFAULT TRUE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS tipos_alerta (
    id_tipo_alerta TINYINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nombre_tipo VARCHAR(50) NOT NULL UNIQUE,
    estatus BOOLEAN NOT NULL DEFAULT TRUE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS tipos_constancia (
    id_tipo_constancia TINYINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nombre_tipo VARCHAR(40) NOT NULL UNIQUE,
    estatus BOOLEAN NOT NULL DEFAULT TRUE
) ENGINE=InnoDB;

-- División Político-Territorial de Venezuela (estados → municipios → parroquias; estados → ciudades)
CREATE TABLE IF NOT EXISTS estados (
    id_estado INT AUTO_INCREMENT PRIMARY KEY,
    estado VARCHAR(250) NOT NULL,
    codigo_iso VARCHAR(6) NOT NULL UNIQUE,
    estatus BOOLEAN NOT NULL DEFAULT TRUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS municipios (
    id_municipio INT AUTO_INCREMENT PRIMARY KEY,
    id_estado INT NOT NULL,
    municipio VARCHAR(100) NOT NULL,
    estatus BOOLEAN NOT NULL DEFAULT TRUE,
    INDEX idx_municipios_estado (id_estado),
    FOREIGN KEY (id_estado) REFERENCES estados(id_estado) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS parroquias (
    id_parroquia INT AUTO_INCREMENT PRIMARY KEY,
    id_municipio INT NOT NULL,
    parroquia VARCHAR(250) NOT NULL,
    estatus BOOLEAN NOT NULL DEFAULT TRUE,
    INDEX idx_parroquias_municipio (id_municipio),
    FOREIGN KEY (id_municipio) REFERENCES municipios(id_municipio) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ciudades (
    id_ciudad INT AUTO_INCREMENT PRIMARY KEY,
    id_estado INT NOT NULL,
    ciudad VARCHAR(200) NOT NULL,
    capital BOOLEAN NOT NULL DEFAULT FALSE,
    estatus BOOLEAN NOT NULL DEFAULT TRUE,
    INDEX idx_ciudades_estado (id_estado),
    FOREIGN KEY (id_estado) REFERENCES estados(id_estado) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ==========================================================
-- 2. TABLAS PRINCIPALES (Cada llave primaria identificada)
-- ==========================================================

-- Usuarios (incluye Representantes, Docentes, Secretaría, Director y Administrador)
-- Nombres y apellidos atómicos, nombre_usuario y correo UNIQUE, password_hash MD5 (VARCHAR(33)), ubicación en cascada vía id_parroquia
CREATE TABLE IF NOT EXISTS usuarios (
    id_usuario INT AUTO_INCREMENT PRIMARY KEY,
    id_rol TINYINT UNSIGNED NOT NULL,
    cedula VARCHAR(20) NOT NULL UNIQUE,
    primer_nombre VARCHAR(50) NOT NULL,
    segundo_nombre VARCHAR(50) NULL,
    primer_apellido VARCHAR(50) NOT NULL,
    segundo_apellido VARCHAR(50) NULL,
    nombre_usuario VARCHAR(50) NULL UNIQUE,
    correo VARCHAR(150) NULL UNIQUE,
    password_hash VARCHAR(33) NOT NULL,
    telefono VARCHAR(25) NULL,
    id_parroquia INT NULL,
    direccion_detalle VARCHAR(200) NULL,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    debe_cambiar_password BOOLEAN NOT NULL DEFAULT TRUE,
    intentos_fallidos SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    bloqueado_hasta DATETIME NULL,
    ultimo_acceso DATETIME NULL,
    creado_por INT NULL,
    creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    estatus BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT chk_cedula_no_vacia CHECK (cedula <> ''),
    CONSTRAINT chk_usuario_no_vacio CHECK (nombre_usuario IS NULL OR nombre_usuario <> ''),
    CONSTRAINT chk_correo_no_vacio CHECK (correo IS NULL OR correo <> ''),
    INDEX idx_usuarios_rol_activo (id_rol, activo, estatus),
    FOREIGN KEY (id_rol) REFERENCES roles(id_rol) ON DELETE RESTRICT,
    FOREIGN KEY (id_parroquia) REFERENCES parroquias(id_parroquia) ON DELETE RESTRICT,
    FOREIGN KEY (creado_por) REFERENCES usuarios(id_usuario) ON DELETE SET NULL
) ENGINE=InnoDB;

-- Datos editables de la página principal (Misión, Visión, Fotos)
CREATE TABLE IF NOT EXISTS configuracion_portal (
    id_configuracion TINYINT PRIMARY KEY DEFAULT 1,
    nombre_institucion VARCHAR(150) NOT NULL,
    mision TEXT NOT NULL,
    vision TEXT NOT NULL,
    informacion_adicional TEXT NULL,
    galeria_fotos JSON NOT NULL,
    id_usuario_actualizo INT NULL,
    ultima_actualizacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    estatus BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT chk_config_unica CHECK (id_configuracion = 1),
    FOREIGN KEY (id_usuario_actualizo) REFERENCES usuarios(id_usuario) ON DELETE SET NULL
) ENGINE=InnoDB;

-- Control de Ciclos Escolares con activo BOOLEAN en lugar de ENUM('ACTIVO','CERRADO')
CREATE TABLE IF NOT EXISTS ciclos_escolares (
    id_ciclo INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(20) NOT NULL UNIQUE,
    correo_google VARCHAR(150) NOT NULL,
    refresh_token_google TEXT NULL,
    drive_root_id VARCHAR(120) NULL,
    drive_carpetas_json JSON NULL,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    es_activo TINYINT GENERATED ALWAYS AS (
        CASE WHEN activo = TRUE AND estatus = TRUE THEN 1 ELSE NULL END
    ) STORED,
    fecha_inicio DATE NOT NULL,
    fecha_cierre DATE NULL,
    estatus BOOLEAN NOT NULL DEFAULT TRUE,
    UNIQUE KEY uk_un_solo_ciclo_activo (es_activo),
    CONSTRAINT chk_fechas_ciclo CHECK (fecha_cierre IS NULL OR fecha_cierre >= fecha_inicio)
) ENGINE=InnoDB;

-- Grados académicos por ciclo (ciclos_escolares → grados)
CREATE TABLE IF NOT EXISTS grados (
    id_grado INT AUTO_INCREMENT PRIMARY KEY,
    id_ciclo INT NOT NULL,
    nombre_grado VARCHAR(20) NOT NULL,
    orden TINYINT UNSIGNED NOT NULL,
    estatus BOOLEAN NOT NULL DEFAULT TRUE,
    UNIQUE KEY uk_ciclo_orden (id_ciclo, orden),
    UNIQUE KEY uk_ciclo_nombre (id_ciclo, nombre_grado),
    FOREIGN KEY (id_ciclo) REFERENCES ciclos_escolares(id_ciclo) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- Secciones enlazadas solo a grados(id_grado) en la jerarquía en cascada (grados → secciones)
CREATE TABLE IF NOT EXISTS secciones (
    id_seccion INT AUTO_INCREMENT PRIMARY KEY,
    id_grado INT NOT NULL,
    id_turno TINYINT UNSIGNED NOT NULL,
    letra VARCHAR(5) NOT NULL,
    cupo_maximo SMALLINT UNSIGNED NOT NULL DEFAULT 30,
    id_usuario_docente INT NULL,
    creada_por_secretaria BOOLEAN NOT NULL DEFAULT FALSE,
    horarios_json JSON NULL,
    estatus BOOLEAN NOT NULL DEFAULT TRUE,
    UNIQUE KEY uk_seccion_grado (id_grado, letra, id_turno),
    CONSTRAINT chk_cupo_positivo CHECK (cupo_maximo > 0),
    FOREIGN KEY (id_grado) REFERENCES grados(id_grado) ON DELETE RESTRICT,
    FOREIGN KEY (id_turno) REFERENCES turnos(id_turno) ON DELETE RESTRICT,
    FOREIGN KEY (id_usuario_docente) REFERENCES usuarios(id_usuario) ON DELETE SET NULL
) ENGINE=InnoDB;

-- Ficha permanente del estudiante con nombres y apellidos atómicos y ubicación vía id_parroquia
CREATE TABLE IF NOT EXISTS estudiantes (
    id_estudiante INT AUTO_INCREMENT PRIMARY KEY,
    cedula_escolar VARCHAR(25) NOT NULL UNIQUE,
    cedula_identidad VARCHAR(20) NULL UNIQUE,
    primer_nombre VARCHAR(50) NOT NULL,
    segundo_nombre VARCHAR(50) NULL,
    primer_apellido VARCHAR(50) NOT NULL,
    segundo_apellido VARCHAR(50) NULL,
    fecha_nacimiento DATE NOT NULL,
    sexo ENUM('M', 'F') NOT NULL,
    id_parroquia INT NULL,
    direccion_detalle VARCHAR(200) NULL,
    creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    estatus BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT chk_cedula_est_no_vacia CHECK (cedula_identidad IS NULL OR cedula_identidad <> ''),
    INDEX idx_nombre_estudiante (primer_apellido, segundo_apellido, primer_nombre),
    FOREIGN KEY (id_parroquia) REFERENCES parroquias(id_parroquia) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- Relación N:M entre Estudiantes y Padres/Representantes
CREATE TABLE IF NOT EXISTS estudiante_representante (
    id_estudiante_representante INT AUTO_INCREMENT PRIMARY KEY,
    id_estudiante INT NOT NULL,
    id_usuario_representante INT NOT NULL,
    id_parentesco TINYINT UNSIGNED NOT NULL,
    es_contacto_principal BOOLEAN NOT NULL DEFAULT FALSE,
    estatus BOOLEAN NOT NULL DEFAULT TRUE,
    UNIQUE KEY uk_est_rep (id_estudiante, id_usuario_representante),
    FOREIGN KEY (id_estudiante) REFERENCES estudiantes(id_estudiante) ON DELETE CASCADE,
    FOREIGN KEY (id_usuario_representante) REFERENCES usuarios(id_usuario) ON DELETE RESTRICT,
    FOREIGN KEY (id_parentesco) REFERENCES parentescos(id_parentesco) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- Matrícula anual + Checklist en JSON (secciones → inscripciones; solo id_estudiante e id_seccion)
CREATE TABLE IF NOT EXISTS inscripciones (
    id_inscripcion INT AUTO_INCREMENT PRIMARY KEY,
    id_estudiante INT NOT NULL,
    id_seccion INT NOT NULL,
    id_usuario_secretaria INT NOT NULL,
    estatus_inscripcion ENUM('POR_CONFIRMAR', 'INSCRITO', 'RETIRADO', 'EGRESADO') NOT NULL DEFAULT 'INSCRITO',
    checklist_documentos JSON NOT NULL,
    documentos_completos BOOLEAN NOT NULL DEFAULT FALSE,
    fecha_inscripcion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    estatus BOOLEAN NOT NULL DEFAULT TRUE,
    UNIQUE KEY uk_estudiante_seccion (id_estudiante, id_seccion),
    INDEX idx_inscripciones_stats (id_seccion, estatus_inscripcion, documentos_completos),
    FOREIGN KEY (id_estudiante) REFERENCES estudiantes(id_estudiante) ON DELETE RESTRICT,
    FOREIGN KEY (id_seccion) REFERENCES secciones(id_seccion) ON DELETE RESTRICT,
    FOREIGN KEY (id_usuario_secretaria) REFERENCES usuarios(id_usuario) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- Notas académicas visibles para el Representante
CREATE TABLE IF NOT EXISTS notas_evaluaciones (
    id_nota INT AUTO_INCREMENT PRIMARY KEY,
    id_inscripcion INT NOT NULL,
    lapso ENUM('1ER_LAPSO', '2DO_LAPSO', '3ER_LAPSO', 'FINAL') NOT NULL,
    calificaciones_json JSON NOT NULL,
    id_usuario_registro INT NOT NULL,
    actualizado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    estatus BOOLEAN NOT NULL DEFAULT TRUE,
    UNIQUE KEY uk_inscripcion_lapso (id_inscripcion, lapso),
    FOREIGN KEY (id_inscripcion) REFERENCES inscripciones(id_inscripcion) ON DELETE RESTRICT,
    FOREIGN KEY (id_usuario_registro) REFERENCES usuarios(id_usuario) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- Observaciones de novedades o eventos
CREATE TABLE IF NOT EXISTS novedades_eventos (
    id_novedad INT AUTO_INCREMENT PRIMARY KEY,
    id_ciclo INT NOT NULL,
    id_usuario_autor INT NOT NULL,
    alcance ENUM('GENERAL', 'SECCION', 'ESTUDIANTE') NOT NULL DEFAULT 'GENERAL',
    id_seccion INT NULL,
    id_estudiante INT NULL,
    titulo VARCHAR(150) NOT NULL,
    descripcion TEXT NOT NULL,
    fecha_evento DATE NOT NULL,
    visible_representante BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    estatus BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT chk_alcance_novedad CHECK (
        (alcance = 'GENERAL' AND id_seccion IS NULL AND id_estudiante IS NULL) OR
        (alcance = 'SECCION' AND id_seccion IS NOT NULL AND id_estudiante IS NULL) OR
        (alcance = 'ESTUDIANTE' AND id_estudiante IS NOT NULL)
    ),
    INDEX idx_novedades_ciclo_fecha (id_ciclo, fecha_evento),
    FOREIGN KEY (id_ciclo) REFERENCES ciclos_escolares(id_ciclo) ON DELETE RESTRICT,
    FOREIGN KEY (id_usuario_autor) REFERENCES usuarios(id_usuario) ON DELETE RESTRICT,
    FOREIGN KEY (id_seccion) REFERENCES secciones(id_seccion) ON DELETE RESTRICT,
    FOREIGN KEY (id_estudiante) REFERENCES estudiantes(id_estudiante) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- Sistema de Alertas
CREATE TABLE IF NOT EXISTS alertas_sistema (
    id_alerta INT AUTO_INCREMENT PRIMARY KEY,
    id_ciclo INT NOT NULL,
    id_usuario_destino INT NOT NULL,
    id_tipo_alerta TINYINT UNSIGNED NOT NULL,
    titulo VARCHAR(120) NOT NULL,
    mensaje TEXT NOT NULL,
    metadata_json JSON NULL,
    leida BOOLEAN NOT NULL DEFAULT FALSE,
    creada_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    estatus BOOLEAN NOT NULL DEFAULT TRUE,
    INDEX idx_alertas_bandeja (id_usuario_destino, leida, creada_en),
    FOREIGN KEY (id_ciclo) REFERENCES ciclos_escolares(id_ciclo) ON DELETE RESTRICT,
    FOREIGN KEY (id_usuario_destino) REFERENCES usuarios(id_usuario) ON DELETE CASCADE,
    FOREIGN KEY (id_tipo_alerta) REFERENCES tipos_alerta(id_tipo_alerta) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- Personal institucional por ciclo con nombres y apellidos atómicos y ubicación vía id_parroquia
CREATE TABLE IF NOT EXISTS personal_institucional (
    id_personal INT AUTO_INCREMENT PRIMARY KEY,
    id_ciclo INT NOT NULL,
    id_usuario INT NULL,
    id_tipo_personal TINYINT UNSIGNED NOT NULL,
    cedula VARCHAR(20) NOT NULL,
    primer_nombre VARCHAR(50) NOT NULL,
    segundo_nombre VARCHAR(50) NULL,
    primer_apellido VARCHAR(50) NOT NULL,
    segundo_apellido VARCHAR(50) NULL,
    cargo VARCHAR(100) NOT NULL,
    telefono VARCHAR(25) NULL,
    id_parroquia INT NULL,
    direccion_detalle VARCHAR(200) NULL,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    estatus BOOLEAN NOT NULL DEFAULT TRUE,
    UNIQUE KEY uk_personal_ciclo_cedula (id_ciclo, cedula),
    FOREIGN KEY (id_ciclo) REFERENCES ciclos_escolares(id_ciclo) ON DELETE RESTRICT,
    FOREIGN KEY (id_usuario) REFERENCES usuarios(id_usuario) ON DELETE SET NULL,
    FOREIGN KEY (id_tipo_personal) REFERENCES tipos_personal(id_tipo_personal) ON DELETE RESTRICT,
    FOREIGN KEY (id_parroquia) REFERENCES parroquias(id_parroquia) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- Registro de constancias emitidas y su respaldo en Google Drive
CREATE TABLE IF NOT EXISTS constancias_emitidas (
    id_constancia INT AUTO_INCREMENT PRIMARY KEY,
    id_ciclo INT NOT NULL,
    id_inscripcion INT NOT NULL,
    id_tipo_constancia TINYINT UNSIGNED NOT NULL,
    codigo_verificacion VARCHAR(40) NOT NULL UNIQUE,
    id_usuario_emitio INT NOT NULL,
    drive_file_id VARCHAR(120) NULL,
    fecha_emision TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    estatus BOOLEAN NOT NULL DEFAULT TRUE,
    FOREIGN KEY (id_ciclo) REFERENCES ciclos_escolares(id_ciclo) ON DELETE RESTRICT,
    FOREIGN KEY (id_inscripcion) REFERENCES inscripciones(id_inscripcion) ON DELETE RESTRICT,
    FOREIGN KEY (id_tipo_constancia) REFERENCES tipos_constancia(id_tipo_constancia) ON DELETE RESTRICT,
    FOREIGN KEY (id_usuario_emitio) REFERENCES usuarios(id_usuario) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- Historial de exportaciones y respaldos en Google Drive (exitoso BOOLEAN en lugar de ENUM binario)
CREATE TABLE IF NOT EXISTS respaldos_drive (
    id_respaldo INT AUTO_INCREMENT PRIMARY KEY,
    id_ciclo INT NOT NULL,
    tipo_respaldo ENUM('MATRICULA', 'PERSONAL', 'GRADOS_SECCIONES', 'CONSTANCIAS', 'COMPLETO') NOT NULL,
    nombre_archivo VARCHAR(180) NOT NULL,
    drive_file_id VARCHAR(120) NULL,
    id_usuario_ejecuto INT NOT NULL,
    exitoso BOOLEAN NOT NULL DEFAULT TRUE,
    detalle_error TEXT NULL,
    creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    estatus BOOLEAN NOT NULL DEFAULT TRUE,
    INDEX idx_respaldos_ciclo (id_ciclo, creado_en),
    FOREIGN KEY (id_ciclo) REFERENCES ciclos_escolares(id_ciclo) ON DELETE RESTRICT,
    FOREIGN KEY (id_usuario_ejecuto) REFERENCES usuarios(id_usuario) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ==========================================================
-- 3. CARGA INICIAL DE CATÁLOGOS (IDs explícitos)
-- ==========================================================

INSERT IGNORE INTO roles (id_rol, nombre_rol, estatus) VALUES
(1, 'DIRECTOR', TRUE),
(2, 'SECRETARIA', TRUE),
(3, 'DOCENTE', TRUE),
(4, 'REPRESENTANTE', TRUE),
(5, 'ADMIN', TRUE);

INSERT IGNORE INTO parentescos (id_parentesco, nombre_parentesco, estatus) VALUES
(1, 'MADRE', TRUE),
(2, 'PADRE', TRUE),
(3, 'TUTOR_LEGAL', TRUE);

INSERT IGNORE INTO turnos (id_turno, nombre_turno, estatus) VALUES
(1, 'MAÑANA', TRUE),
(2, 'TARDE', TRUE);

INSERT IGNORE INTO tipos_personal (id_tipo_personal, nombre_tipo, estatus) VALUES
(1, 'DIRECTIVO', TRUE),
(2, 'DOCENTE', TRUE),
(3, 'ADMINISTRATIVO', TRUE),
(4, 'OBRERO', TRUE);

INSERT IGNORE INTO tipos_alerta (id_tipo_alerta, nombre_tipo, estatus) VALUES
(1, 'NUEVA_SECCION_SECRETARIA', TRUE),
(2, 'DOCUMENTOS_PENDIENTES', TRUE),
(3, 'SISTEMA', TRUE);

INSERT IGNORE INTO tipos_constancia (id_tipo_constancia, nombre_tipo, estatus) VALUES
(1, 'INSCRIPCION', TRUE),
(2, 'ESTUDIO', TRUE),
(3, 'BUENA_CONDUCTA', TRUE),
(4, 'RETIRO', TRUE);