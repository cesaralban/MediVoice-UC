
const db = require('../config/database');

// crear errores controlados
function crearError(mensaje, status) {
    const error = new Error(mensaje);
    error.status = status;
    return error;
}

// consultar todos los pacientes
async function listarPacientes() {
    const [rows] = await db.execute(
        'SELECT * FROM pacientes ORDER BY id_paciente'
    );

    return rows;
}

// buscar paciente por documento
async function buscarPaciente(documento) {
    const [rows] = await db.execute(
        'SELECT * FROM pacientes WHERE documento = ?',
        [documento]
    );

    if (rows.length === 0) {
        throw crearError('Paciente no encontrado', 404);
    }

    return rows[0];
}

// consulta general de citas
const consultaCitas = `
    SELECT
        c.id_cita,
        p.documento,
        p.nombres,
        p.apellidos,
        e.nombre AS especialidad,
        CONCAT(m.nombre, ' ', m.apellido) AS medico,
        c.fecha,
        c.hora,
        c.estado
    FROM citas c
    JOIN pacientes p
        ON c.id_paciente = p.id_paciente
    JOIN medicos m
        ON c.id_medico = m.id_medico
    JOIN especialidades e
        ON m.id_especialidad = e.id_especialidad
`;

// listar todas las citas
async function listarCitas() {
    const [rows] = await db.execute(
        consultaCitas + ' ORDER BY c.fecha, c.hora'
    );

    return rows;
}

// consultar citas de un paciente
async function citasPorPaciente(documento) {
    await buscarPaciente(documento);

    const [rows] = await db.execute(
        consultaCitas +
        ' WHERE p.documento = ? ORDER BY c.fecha, c.hora',
        [documento]
    );

    return rows;
}

// confirmar o cancelar una cita
async function cambiarEstado(id, documento, estado) {

    if (!Number.isInteger(id) || id <= 0) {
        throw crearError('ID de cita invalido', 400);
    }

    if (typeof documento !== 'string' ||
        !/^\d{1,20}$/.test(documento)) {
        throw crearError('Documento invalido', 400);
    }

    if (!['confirmada', 'cancelada'].includes(estado)) {
        throw crearError('Estado no permitido', 400);
    }

    const conexion = await db.getConnection();

    try {
        await conexion.beginTransaction();

        // bloquear el registro durante la operacion
        const [rows] = await conexion.execute(`
            SELECT c.id_cita, c.estado
            FROM citas c
            JOIN pacientes p
                ON c.id_paciente = p.id_paciente
            WHERE c.id_cita = ?
                AND p.documento = ?
            FOR UPDATE
        `, [id, documento]);

        if (rows.length === 0) {
            throw crearError('Cita no encontrada', 404);
        }

        const estadoAnterior = rows[0].estado;

        // evitar operaciones repetidas
        if (estadoAnterior === estado) {
            await conexion.commit();

            return {
                mensaje: 'La cita ya tiene ese estado',
                id_cita: id,
                estado: estado
            };
        }

        // impedir cambios sobre citas finalizadas
        if (['cancelada', 'atendida'].includes(estadoAnterior)) {
            throw crearError(
                'No se puede modificar esta cita', 409
            );
        }

        // actualizar la cita
        await conexion.execute(`
            UPDATE citas
            SET estado = ?
            WHERE id_cita = ?
        `, [estado, id]);

        const accion = estado === 'confirmada'
            ? 'CONFIRMAR_CITA'
            : 'CANCELAR_CITA';

        // registrar la operacion
        await conexion.execute(`
            INSERT INTO operaciones
                (id_cita, accion, descripcion)
            VALUES (?, ?, ?)
        `, [
            id,
            accion,
            `Cambio de ${estadoAnterior} a ${estado}`
        ]);

        await conexion.commit();

        return {
            mensaje: 'Cita actualizada correctamente',
            id_cita: id,
            estado_anterior: estadoAnterior,
            estado: estado
        };

    } catch (error) {
        await conexion.rollback();
        throw error;

    } finally {
        conexion.release();
    }
}

// consultar historial de operaciones
async function listarOperaciones() {
    const [rows] = await db.execute(`
        SELECT *
        FROM operaciones
        ORDER BY id_operacion DESC
    `);

    return rows;
}

module.exports = {
    listarPacientes,
    buscarPaciente,
    listarCitas,
    citasPorPaciente,
    cambiarEstado,
    listarOperaciones
};
