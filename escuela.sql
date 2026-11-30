CREATE DATABASE IF NOT EXISTS ebb_feliciano_rodriguez
CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE ebb_feliciano_rodriguez;

-- ==========================================================
-- 1. TABLAS CATÁLOGO (Categorías y tipos separados por ID)
-- ==========================================================

CREATE TABLE IF NOT EXISTS roles (
    id_rol TINYINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nombre_rol VARCHAR(30) NOT NULL UNIQUE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS parentescos (
    id_parentesco TINYINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nombre_parentesco VARCHAR(30) NOT NULL UNIQUE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS turnos (
    id_turno TINYINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nombre_turno VARCHAR(20) NOT NULL UNIQUE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS tipos_personal (
    id_tipo_personal TINYINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nombre_tipo VARCHAR(30) NOT NULL UNIQUE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS tipos_alerta (
    id_tipo_alerta TINYINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nombre_tipo VARCHAR(50) NOT NULL UNIQUE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS tipos_constancia (
    id_tipo_constancia TINYINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nombre_tipo VARCHAR(40) NOT NULL UNIQUE
) ENGINE=InnoDB;

-- ==========================================================
-- 2. TABLAS PRINCIPALES (Cada llave primaria identificada)
-- ==========================================================

-- Usuarios: Nombre completo obligatorio, nombre de usuario y correo opcionales
CREATE TABLE IF NOT EXISTS usuarios (
    id_usuario INT AUTO_INCREMENT PRIMARY KEY,
    id_rol TINYINT UNSIGNED NOT NULL,
    cedula VARCHAR(20) NOT NULL UNIQUE,
    nombres VARCHAR(100) NOT NULL,
    apellidos VARCHAR(100) NOT NULL,
    nombre_usuario VARCHAR(50) NULL UNIQUE,
    correo VARCHAR(150) NULL UNIQUE,
    password_hash VARCHAR(255) NULL,
    telefono VARCHAR(25) NULL,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    debe_cambiar_password BOOLEAN NOT NULL DEFAULT TRUE,
    intentos_fallidos TINYINT UNSIGNED NOT NULL DEFAULT 0,
    bloqueado_hasta DATETIME NULL,
    ultimo_acceso DATETIME NULL,
    creado_por INT NULL, -- Guarda el id_usuario de la Secretaría/Director que creó la cuenta
    creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_usuario_no_vacio CHECK (nombre_usuario IS NULL OR nombre_usuario <> ''),
    CONSTRAINT chk_correo_no_vacio CHECK (correo IS NULL OR correo <> ''),
    INDEX idx_usuarios_rol_activo (id_rol, activo),
    FOREIGN KEY (id_rol) REFERENCES roles(id_rol) ON DELETE RESTRICT,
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
    CONSTRAINT chk_config_unica CHECK (id_configuracion = 1),
    FOREIGN KEY (id_usuario_actualizo) REFERENCES usuarios(id_usuario) ON DELETE SET NULL
) ENGINE=InnoDB;

-- Control de Ciclos Escolares y cuenta Google del año vigente
CREATE TABLE IF NOT EXISTS ciclos_escolares (
    id_ciclo INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(20) NOT NULL UNIQUE,
    correo_google VARCHAR(150) NOT NULL,
    refresh_token_google TEXT NULL, -- Cifrar en el backend antes de guardar
    drive_root_id VARCHAR(120) NULL,
    drive_carpetas_json JSON NULL,
    estado ENUM('ACTIVO', 'CERRADO') NOT NULL DEFAULT 'ACTIVO',
    es_activo TINYINT GENERATED ALWAYS AS (CASE WHEN estado = 'ACTIVO' THEN 1 ELSE NULL END) STORED,
    fecha_inicio DATE NOT NULL,
    fecha_cierre DATE NULL,
    UNIQUE KEY uk_un_solo_ciclo_activo (es_activo),
    CONSTRAINT chk_fechas_ciclo CHECK (fecha_cierre IS NULL OR fecha_cierre >= fecha_inicio)
) ENGINE=InnoDB;

-- Grados académicos por ciclo
CREATE TABLE IF NOT EXISTS grados (
    id_grado INT AUTO_INCREMENT PRIMARY KEY,
    id_ciclo INT NOT NULL,
    nombre VARCHAR(50) NOT NULL,
    orden TINYINT UNSIGNED NOT NULL,
    UNIQUE KEY uk_ciclo_orden (id_ciclo, orden),
    UNIQUE KEY uk_ciclo_nombre (id_ciclo, nombre),
    UNIQUE KEY uk_ciclo_grado (id_ciclo, id_grado),
    FOREIGN KEY (id_ciclo) REFERENCES ciclos_escolares(id_ciclo) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- Secciones, docente asignado y horarios en JSON
CREATE TABLE IF NOT EXISTS secciones (
    id_seccion INT AUTO_INCREMENT PRIMARY KEY,
    id_ciclo INT NOT NULL,
    id_grado INT NOT NULL,
    id_turno TINYINT UNSIGNED NOT NULL,
    letra VARCHAR(5) NOT NULL,
    cupo_maximo SMALLINT UNSIGNED NOT NULL DEFAULT 30,
    id_usuario_docente INT NULL,
    creada_por_secretaria BOOLEAN NOT NULL DEFAULT FALSE,
    horarios_json JSON NULL,
    UNIQUE KEY uk_seccion_ciclo (id_ciclo, id_grado, letra, id_turno),
    UNIQUE KEY uk_ciclo_seccion (id_ciclo, id_seccion),
    CONSTRAINT chk_cupo_positivo CHECK (cupo_maximo > 0),
    FOREIGN KEY (id_ciclo, id_grado) REFERENCES grados(id_ciclo, id_grado) ON DELETE RESTRICT,
    FOREIGN KEY (id_turno) REFERENCES turnos(id_turno) ON DELETE RESTRICT,
    FOREIGN KEY (id_usuario_docente) REFERENCES usuarios(id_usuario) ON DELETE SET NULL
) ENGINE=InnoDB;

-- Ficha permanente del estudiante
CREATE TABLE IF NOT EXISTS estudiantes (
    id_estudiante INT AUTO_INCREMENT PRIMARY KEY,
    cedula_escolar VARCHAR(25) NOT NULL UNIQUE,
    cedula_identidad VARCHAR(20) NULL UNIQUE,
    nombres VARCHAR(100) NOT NULL,
    apellidos VARCHAR(100) NOT NULL,
    fecha_nacimiento DATE NOT NULL,
    sexo ENUM('M', 'F') NOT NULL,
    direccion TEXT NULL,
    creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_cedula_est_no_vacia CHECK (cedula_identidad IS NULL OR cedula_identidad <> ''),
    INDEX idx_nombre_estudiante (apellidos, nombres)
) ENGINE=InnoDB;

-- Relación N:M entre Estudiantes y Padres/Representantes
CREATE TABLE IF NOT EXISTS estudiante_representante (
    id_estudiante_representante INT AUTO_INCREMENT PRIMARY KEY,
    id_estudiante INT NOT NULL,
    id_usuario_representante INT NOT NULL,
    id_parentesco TINYINT UNSIGNED NOT NULL,
    es_contacto_principal BOOLEAN NOT NULL DEFAULT FALSE,
    UNIQUE KEY uk_est_rep (id_estudiante, id_usuario_representante),
    FOREIGN KEY (id_estudiante) REFERENCES estudiantes(id_estudiante) ON DELETE CASCADE,
    FOREIGN KEY (id_usuario_representante) REFERENCES usuarios(id_usuario) ON DELETE RESTRICT,
    FOREIGN KEY (id_parentesco) REFERENCES parentescos(id_parentesco) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- Matrícula anual + Checklist en JSON
CREATE TABLE IF NOT EXISTS inscripciones (
    id_inscripcion INT AUTO_INCREMENT PRIMARY KEY,
    id_ciclo INT NOT NULL,
    id_estudiante INT NOT NULL,
    id_seccion INT NOT NULL,
    id_usuario_secretaria INT NOT NULL,
    estatus ENUM('POR_CONFIRMAR', 'INSCRITO', 'RETIRADO', 'EGRESADO') NOT NULL DEFAULT 'INSCRITO',
    checklist_documentos JSON NOT NULL,
    documentos_completos BOOLEAN NOT NULL DEFAULT FALSE,
    fecha_inscripcion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_estudiante_ciclo (id_ciclo, id_estudiante),
    INDEX idx_inscripciones_stats (id_ciclo, estatus, documentos_completos),
    FOREIGN KEY (id_ciclo, id_seccion) REFERENCES secciones(id_ciclo, id_seccion) ON DELETE RESTRICT,
    FOREIGN KEY (id_estudiante) REFERENCES estudiantes(id_estudiante) ON DELETE RESTRICT,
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
    CONSTRAINT chk_alcance_novedad CHECK (
        (alcance = 'GENERAL' AND id_seccion IS NULL AND id_estudiante IS NULL) OR
        (alcance = 'SECCION' AND id_seccion IS NOT NULL AND id_estudiante IS NULL) OR
        (alcance = 'ESTUDIANTE' AND id_estudiante IS NOT NULL)
    ),
    INDEX idx_novedades_ciclo_fecha (id_ciclo, fecha_evento),
    FOREIGN KEY (id_ciclo) REFERENCES ciclos_escolares(id_ciclo) ON DELETE RESTRICT,
    FOREIGN KEY (id_usuario_autor) REFERENCES usuarios(id_usuario) ON DELETE RESTRICT,
    FOREIGN KEY (id_ciclo, id_seccion) REFERENCES secciones(id_ciclo, id_seccion) ON DELETE RESTRICT,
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
    INDEX idx_alertas_bandeja (id_usuario_destino, leida, creada_en),
    FOREIGN KEY (id_ciclo) REFERENCES ciclos_escolares(id_ciclo) ON DELETE RESTRICT,
    FOREIGN KEY (id_usuario_destino) REFERENCES usuarios(id_usuario) ON DELETE CASCADE,
    FOREIGN KEY (id_tipo_alerta) REFERENCES tipos_alerta(id_tipo_alerta) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- Personal institucional por ciclo (directivos, docentes, administrativos y obreros)
CREATE TABLE IF NOT EXISTS personal_institucional (
    id_personal INT AUTO_INCREMENT PRIMARY KEY,
    id_ciclo INT NOT NULL,
    id_usuario INT NULL,
    id_tipo_personal TINYINT UNSIGNED NOT NULL,
    cedula VARCHAR(20) NOT NULL,
    nombres VARCHAR(100) NOT NULL,
    apellidos VARCHAR(100) NOT NULL,
    cargo VARCHAR(100) NOT NULL,
    telefono VARCHAR(25) NULL,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    UNIQUE KEY uk_personal_ciclo_cedula (id_ciclo, cedula),
    FOREIGN KEY (id_ciclo) REFERENCES ciclos_escolares(id_ciclo) ON DELETE RESTRICT,
    FOREIGN KEY (id_usuario) REFERENCES usuarios(id_usuario) ON DELETE SET NULL,
    FOREIGN KEY (id_tipo_personal) REFERENCES tipos_personal(id_tipo_personal) ON DELETE RESTRICT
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
    FOREIGN KEY (id_ciclo) REFERENCES ciclos_escolares(id_ciclo) ON DELETE RESTRICT,
    FOREIGN KEY (id_inscripcion) REFERENCES inscripciones(id_inscripcion) ON DELETE RESTRICT,
    FOREIGN KEY (id_tipo_constancia) REFERENCES tipos_constancia(id_tipo_constancia) ON DELETE RESTRICT,
    FOREIGN KEY (id_usuario_emitio) REFERENCES usuarios(id_usuario) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- Historial de exportaciones y respaldos en Google Drive
CREATE TABLE IF NOT EXISTS respaldos_drive (
    id_respaldo INT AUTO_INCREMENT PRIMARY KEY,
    id_ciclo INT NOT NULL,
    tipo_respaldo ENUM('MATRICULA', 'PERSONAL', 'GRADOS_SECCIONES', 'CONSTANCIAS', 'COMPLETO') NOT NULL,
    nombre_archivo VARCHAR(180) NOT NULL,
    drive_file_id VARCHAR(120) NULL,
    id_usuario_ejecuto INT NOT NULL,
    estado ENUM('EXITOSO', 'FALLIDO') NOT NULL DEFAULT 'EXITOSO',
    detalle_error TEXT NULL,
    creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_respaldos_ciclo (id_ciclo, creado_en),
    FOREIGN KEY (id_ciclo) REFERENCES ciclos_escolares(id_ciclo) ON DELETE RESTRICT,
    FOREIGN KEY (id_usuario_ejecuto) REFERENCES usuarios(id_usuario) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ==========================================================
-- 3. CARGA INICIAL DE CATÁLOGOS
-- ==========================================================

INSERT IGNORE INTO roles (nombre_rol) VALUES
('DIRECTOR'), ('SECRETARIA'), ('DOCENTE'), ('REPRESENTANTE');

INSERT IGNORE INTO parentescos (nombre_parentesco) VALUES
('MADRE'), ('PADRE'), ('TUTOR_LEGAL');

INSERT IGNORE INTO turnos (nombre_turno) VALUES
('MAÑANA'), ('TARDE');

INSERT IGNORE INTO tipos_personal (nombre_tipo) VALUES
('DIRECTIVO'), ('DOCENTE'), ('ADMINISTRATIVO'), ('OBRERO');

INSERT IGNORE INTO tipos_alerta (nombre_tipo) VALUES
('NUEVA_SECCION_SECRETARIA'), ('DOCUMENTOS_PENDIENTES'), ('SISTEMA');

INSERT IGNORE INTO tipos_constancia (nombre_tipo) VALUES
('INSCRIPCION'), ('ESTUDIO'), ('BUENA_CONDUCTA'), ('RETIRO');