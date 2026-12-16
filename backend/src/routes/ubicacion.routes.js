// src/routes/ubicacion.routes.js

const { Router } = require('express');
const {
  listarEstados,
  listarMunicipiosPorEstado,
  listarParroquiasPorMunicipio,
  listarCiudadesPorEstado,
} = require('../controllers/ubicacion.controller');

const router = Router();

// Rutas de catálogo territorial de Venezuela (acceso público / autenticado)
router.get('/estados',                  listarEstados);
router.get('/municipios/:id_estado',    listarMunicipiosPorEstado);
router.get('/parroquias/:id_municipio', listarParroquiasPorMunicipio);
router.get('/ciudades/:id_estado',      listarCiudadesPorEstado);

module.exports = router;
