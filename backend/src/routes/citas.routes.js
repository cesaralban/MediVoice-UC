
const express = require('express');
const controller = require('../controllers/citas.controller');

const router = express.Router();

// rutas de pacientes
router.get(
    '/pacientes',
    controller.listarPacientes
);

router.get(
    '/pacientes/:documento',
    controller.buscarPaciente
);

// rutas de citas
router.get(
    '/citas',
    controller.listarCitas
);

router.get(
    '/citas/paciente/:documento',
    controller.citasPorPaciente
);

router.patch(
    '/citas/:id/estado',
    controller.cambiarEstado
);

// historial de operaciones
router.get(
    '/operaciones',
    controller.listarOperaciones
);

module.exports = router;
