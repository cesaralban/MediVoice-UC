
const express = require('express');
const db = require('../config/database');

const router = express.Router();

// validar informacion del paciente
function validarPaciente(datos) {

    const campos = [
        'documento',
        'nombres',
        'apellidos',
        'telefono'
    ];

    const paciente = {};

    for (const campo of campos) {

        const valor = datos?.[campo] ?? '';

        if (typeof valor !== 'string') {
            throw new Error('Campo invalido: ' + campo);
        }

        paciente[campo] = valor.trim();
    }

    if (!/^\d{1,20}$/.test(paciente.documento)) {
        throw new Error(
            'El documento debe contener entre 1 y 20 numeros'
        );
    }

    const formatoNombre = /^[\p{L}\p{M}\s.'’-]+$/u;

    if (!paciente.nombres ||
        paciente.nombres.length > 80 ||
        !formatoNombre.test(paciente.nombres)) {

        throw new Error('Nombres invalidos');
    }

    if (!paciente.apellidos ||
        paciente.apellidos.length > 80 ||
        !formatoNombre.test(paciente.apellidos)) {

        throw new Error('Apellidos invalidos');
    }

    if (paciente.telefono &&
        (!/^[0-9+() -]{1,20}$/.test(paciente.telefono) ||
        !/\d/.test(paciente.telefono))) {

        throw new Error('Telefono invalido');
    }

    return paciente;
}

// controlar errores de mysql
function responderError(res, error) {

    if (error.code === 'ER_DUP_ENTRY') {

        return res.status(409).json({
            error: 'Ya existe un paciente con ese documento'
        });
    }

    console.error(error.message);

    return res.status(500).json({
        error: 'Error interno del servidor'
    });
}

// comprobar permisos de gestion
function permitirGestion(req, res, next) {

    const rol = req.session?.usuario?.rol;

    if (!['administrador', 'asesor'].includes(rol)) {

        return res.status(403).json({
            error: 'Permisos insuficientes'
        });
    }

    next();
}

// registrar paciente
router.post('/pacientes',
    permitirGestion,
    async (req, res) => {

        let paciente;

        try {

            paciente = validarPaciente(req.body);

        } catch (error) {

            return res.status(400).json({
                error: error.message
            });
        }

        try {

            const [resultado] = await db.execute(`
                INSERT INTO pacientes
                (documento, nombres, apellidos, telefono)
                VALUES (?, ?, ?, ?)
            `, [
                paciente.documento,
                paciente.nombres,
                paciente.apellidos,
                paciente.telefono || null
            ]);

            res.status(201).json({

                mensaje: 'Paciente registrado correctamente',

                id_paciente: resultado.insertId,

                ...paciente
            });

        } catch (error) {

            responderError(res, error);
        }
    }
);

// editar paciente
router.put('/pacientes/:id',
    permitirGestion,
    async (req, res) => {

        const id = Number(req.params.id);

        if (!Number.isSafeInteger(id) || id <= 0) {

            return res.status(400).json({
                error: 'ID de paciente invalido'
            });
        }

        let paciente;

        try {

            paciente = validarPaciente(req.body);

        } catch (error) {

            return res.status(400).json({
                error: error.message
            });
        }

        try {

            const [registros] = await db.execute(`
                SELECT id_paciente
                FROM pacientes
                WHERE id_paciente = ?
            `, [id]);

            if (!registros.length) {

                return res.status(404).json({
                    error: 'Paciente no encontrado'
                });
            }

            await db.execute(`
                UPDATE pacientes
                SET documento = ?,
                    nombres = ?,
                    apellidos = ?,
                    telefono = ?
                WHERE id_paciente = ?
            `, [
                paciente.documento,
                paciente.nombres,
                paciente.apellidos,
                paciente.telefono || null,
                id
            ]);

            res.json({

                mensaje: 'Paciente actualizado correctamente',

                id_paciente: id,

                ...paciente
            });

        } catch (error) {

            responderError(res, error);
        }
    }
);

module.exports = router;
