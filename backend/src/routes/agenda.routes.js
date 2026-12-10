
const express = require('express');
const db = require('../config/database');

const router = express.Router();

// generar errores controlados
function error(mensaje, status = 400) {
    return Object.assign(new Error(mensaje), { status });
}

// gestionar errores de las rutas
function ejecutar(funcion) {

    return async (req, res) => {

        try {

            await funcion(req, res);

        } catch (e) {

            if (e.code === 'ER_DUP_ENTRY') {

                return res.status(409).json({
                    error: 'Ya existe un registro con esos datos'
                });
            }

            if (e.code === 'ER_LOCK_DEADLOCK' ||
                e.code === 'ER_LOCK_WAIT_TIMEOUT') {

                return res.status(409).json({
                    error: 'Operacion simultanea. Intente nuevamente'
                });
            }

            console.error(e.message);

            res.status(e.status || 500).json({
                error: e.status
                    ? e.message
                    : 'Error interno del servidor'
            });
        }
    };
}

// comprobar permisos
function administrador(req, res, next) {

    if (req.session?.usuario?.rol !== 'administrador') {

        return res.status(403).json({
            error: 'Solo el administrador puede realizar esta operacion'
        });
    }

    next();
}

// validar identificadores
function idValido(valor) {

    const id = Number(valor);

    if (!Number.isSafeInteger(id) ||
        id <= 0 || id > 2147483647) {

        throw error('Identificador invalido');
    }

    return id;
}

// validar textos
function texto(valor, maximo, campo, obligatorio = true) {

    if (typeof valor !== 'string') {
        throw error('Campo invalido: ' + campo);
    }

    const limpio = valor.trim();

    if (limpio.length > maximo ||
        (obligatorio && !limpio)) {

        throw error('Campo invalido: ' + campo);
    }

    return limpio;
}

// ejecutar transacciones
async function transaccion(funcion) {

    const conexion = await db.getConnection();

    try {

        await conexion.query(
            'SET TRANSACTION ISOLATION LEVEL READ COMMITTED'
        );

        await conexion.beginTransaction();

        const resultado = await funcion(conexion);

        await conexion.commit();

        return resultado;

    } catch (e) {

        await conexion.rollback();

        throw e;

    } finally {

        conexion.release();
    }
}

// consultar medicos y especialidades
router.get('/catalogo', ejecutar(async (req, res) => {

    const [especialidades] = await db.execute(`
        SELECT *
        FROM especialidades
        ORDER BY nombre
    `);

    const [medicos] = await db.execute(`
        SELECT m.*, e.nombre AS especialidad
        FROM medicos m
        JOIN especialidades e
            ON m.id_especialidad = e.id_especialidad
        ORDER BY m.nombre, m.apellido
    `);

    res.json({

        especialidades,
        medicos,

        puedeEditar:
            req.session.usuario.rol === 'administrador'
    });
}));

// registrar especialidad
router.post('/especialidades', administrador,
    ejecutar(async (req, res) => {

        const nombre = texto(
            req.body?.nombre, 100, 'nombre'
        );

        const descripcion = texto(
            req.body?.descripcion ?? '',
            255, 'descripcion', false
        );

        const [resultado] = await db.execute(`
            INSERT INTO especialidades
            (nombre, descripcion)
            VALUES (?, ?)
        `, [nombre, descripcion]);

        res.status(201).json({
            mensaje: 'Especialidad registrada correctamente',
            id_especialidad: resultado.insertId
        });
    })
);

// editar especialidad
router.put('/especialidades/:id', administrador,
    ejecutar(async (req, res) => {

        const id = idValido(req.params.id);

        const nombre = texto(
            req.body?.nombre, 100, 'nombre'
        );

        const descripcion = texto(
            req.body?.descripcion ?? '',
            255, 'descripcion', false
        );

        const [rows] = await db.execute(`
            SELECT id_especialidad
            FROM especialidades
            WHERE id_especialidad = ?
        `, [id]);

        if (!rows.length) {
            throw error('Especialidad no encontrada', 404);
        }

        await db.execute(`
            UPDATE especialidades
            SET nombre = ?, descripcion = ?
            WHERE id_especialidad = ?
        `, [nombre, descripcion, id]);

        res.json({
            mensaje: 'Especialidad actualizada correctamente'
        });
    })
);

// validar informacion de un medico
function validarMedico(datos) {

    const nombre = texto(
        datos?.nombre, 80, 'nombre'
    );

    const apellido = texto(
        datos?.apellido, 80, 'apellido'
    );

    const id_especialidad = idValido(
        datos?.id_especialidad
    );

    if (typeof datos?.activo !== 'boolean') {

        throw error('Estado del medico invalido');
    }

    return {
        nombre,
        apellido,
        id_especialidad,
        activo: datos.activo
    };
}

// comprobar especialidad
async function comprobarEspecialidad(conexion, id) {

    const [rows] = await conexion.execute(`
        SELECT id_especialidad
        FROM especialidades
        WHERE id_especialidad = ?
    `, [id]);

    if (!rows.length) {

        throw error('La especialidad no existe', 404);
    }
}

// registrar medico
router.post('/medicos', administrador,
    ejecutar(async (req, res) => {

        const medico = validarMedico(req.body);

        await comprobarEspecialidad(
            db, medico.id_especialidad
        );

        const [resultado] = await db.execute(`
            INSERT INTO medicos
            (id_especialidad, nombre, apellido, activo)
            VALUES (?, ?, ?, ?)
        `, [
            medico.id_especialidad,
            medico.nombre,
            medico.apellido,
            medico.activo
        ]);

        res.status(201).json({
            mensaje: 'Medico registrado correctamente',
            id_medico: resultado.insertId
        });
    })
);

// editar medico
router.put('/medicos/:id', administrador,
    ejecutar(async (req, res) => {

        const id = idValido(req.params.id);

        const medico = validarMedico(req.body);

        await transaccion(async conexion => {

            const [rows] = await conexion.execute(`
                SELECT *
                FROM medicos
                WHERE id_medico = ?
                FOR UPDATE
            `, [id]);

            if (!rows.length) {
                throw error('Medico no encontrado', 404);
            }

            await comprobarEspecialidad(
                conexion, medico.id_especialidad
            );

            // conservar la especialidad del historial
            if (rows[0].id_especialidad !==
                medico.id_especialidad) {

                const [citas] = await conexion.execute(`
                    SELECT id_cita
                    FROM citas
                    WHERE id_medico = ?
                    LIMIT 1
                `, [id]);

                if (citas.length) {

                    throw error(
                        'No puede cambiar la especialidad de un medico con historial de citas',
                        409
                    );
                }
            }

            await conexion.execute(`
                UPDATE medicos
                SET id_especialidad = ?,
                    nombre = ?,
                    apellido = ?,
                    activo = ?
                WHERE id_medico = ?
            `, [
                medico.id_especialidad,
                medico.nombre,
                medico.apellido,
                medico.activo,
                id
            ]);
        });

        res.json({
            mensaje: 'Medico actualizado correctamente'
        });
    })
);

// validar fecha
function fechaValida(valor) {

    if (typeof valor !== 'string' ||
        !/^\d{4}-\d{2}-\d{2}$/.test(valor)) {

        return false;
    }

    const fecha = new Date(valor + 'T00:00:00Z');

    return !Number.isNaN(fecha.getTime()) &&
        fecha.toISOString().slice(0, 10) === valor &&
        Number(valor.slice(0, 4)) >= 1000;
}

// agendar nueva cita
router.post('/citas', ejecutar(async (req, res) => {

    const idPaciente = idValido(
        req.body?.id_paciente
    );

    const idMedico = idValido(
        req.body?.id_medico
    );

    const fecha = req.body?.fecha;
    const hora = req.body?.hora;

    if (!fechaValida(fecha)) {

        throw error('Fecha invalida');
    }

    if (typeof hora !== 'string' ||
        !/^([01]\d|2[0-3]):(00|30)$/.test(hora)) {

        throw error('Seleccione un horario de 30 minutos');
    }

    const idCita = await transaccion(async conexion => {

        // bloquear paciente
        const [pacientes] = await conexion.execute(`
            SELECT id_paciente
            FROM pacientes
            WHERE id_paciente = ?
            FOR UPDATE
        `, [idPaciente]);

        if (!pacientes.length) {

            throw error('Paciente no encontrado', 404);
        }

        // bloquear medico
        const [medicos] = await conexion.execute(`
            SELECT id_medico, activo
            FROM medicos
            WHERE id_medico = ?
            FOR UPDATE
        `, [idMedico]);

        if (!medicos.length || !medicos[0].activo) {

            throw error('Medico no disponible', 409);
        }

        // impedir fechas pasadas
        const [validacion] = await conexion.execute(`
            SELECT TIMESTAMP(?, ?) > NOW() AS futura
        `, [fecha, hora]);

        if (!validacion[0].futura) {

            throw error('La cita debe ser en el futuro');
        }

        // detectar horarios superpuestos
        const [conflictos] = await conexion.execute(`
            SELECT id_cita, id_medico, id_paciente
            FROM citas
            WHERE estado <> 'cancelada'
              AND (id_medico = ? OR id_paciente = ?)
              AND ABS(TIMESTAMPDIFF(
                  SECOND,
                  TIMESTAMP(fecha, hora),
                  TIMESTAMP(?, ?)
              )) < 1800
            LIMIT 1
        `, [idMedico, idPaciente, fecha, hora]);

        if (conflictos.length) {

            if (conflictos[0].id_medico === idMedico) {

                throw error(
                    'El medico ya tiene una cita en ese horario',
                    409
                );
            }

            throw error(
                'El paciente ya tiene una cita en ese horario',
                409
            );
        }

        // guardar nueva cita
        const [resultado] = await conexion.execute(`
            INSERT INTO citas
            (id_paciente, id_medico, fecha, hora, estado)
            VALUES (?, ?, ?, ?, 'pendiente')
        `, [
            idPaciente,
            idMedico,
            fecha,
            hora
        ]);

        // registrar la operacion
        await conexion.execute(`
            INSERT INTO operaciones
            (id_cita, accion, descripcion)
            VALUES (?, ?, ?)
        `, [
            resultado.insertId,
            'AGENDAR_CITA',
            'Cita creada por ' + req.session.usuario.usuario
        ]);

        return resultado.insertId;
    });

    res.status(201).json({

        mensaje: 'Cita agendada correctamente',

        id_cita: idCita,

        estado: 'pendiente'
    });
}));

module.exports = router;
