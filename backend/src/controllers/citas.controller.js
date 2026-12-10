
const servicio = require('../services/citas.service');

// gestionar errores
function responderError(res, error) {
    console.error(error.message);

    res.status(error.status || 500).json({
        error: error.status
            ? error.message
            : 'Error interno del servidor'
    });
}

// listar pacientes
async function listarPacientes(req, res) {
    try {
        const datos = await servicio.listarPacientes();
        res.json(datos);
    } catch (error) {
        responderError(res, error);
    }
}

// buscar paciente
async function buscarPaciente(req, res) {
    try {
        const datos = await servicio.buscarPaciente(
            req.params.documento
        );

        res.json(datos);
    } catch (error) {
        responderError(res, error);
    }
}

// listar citas
async function listarCitas(req, res) {
    try {
        const datos = await servicio.listarCitas();
        res.json(datos);
    } catch (error) {
        responderError(res, error);
    }
}

// consultar citas por documento
async function citasPorPaciente(req, res) {
    try {
        const datos = await servicio.citasPorPaciente(
            req.params.documento
        );

        res.json(datos);
    } catch (error) {
        responderError(res, error);
    }
}

// modificar estado de una cita
async function cambiarEstado(req, res) {
    try {
        const id = Number(req.params.id);
        const { documento, estado } = req.body || {};

        const resultado = await servicio.cambiarEstado(
            id,
            documento,
            estado
        );

        res.json(resultado);

    } catch (error) {
        responderError(res, error);
    }
}

// consultar operaciones
async function listarOperaciones(req, res) {
    try {
        const datos = await servicio.listarOperaciones();
        res.json(datos);
    } catch (error) {
        responderError(res, error);
    }
}

module.exports = {
    listarPacientes,
    buscarPaciente,
    listarCitas,
    citasPorPaciente,
    cambiarEstado,
    listarOperaciones
};
