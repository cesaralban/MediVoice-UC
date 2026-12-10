
const db = require('../config/database');

function iniciarTiempoReal(io, callCenter, conectado) {

    let anterior = null;
    let consultando = false;

    // detectar conexiones del navegador
    io.on('connection', socket => {

        console.log(
            'Panel web conectado:', socket.id
        );

        socket.on('disconnect', () => {

            console.log(
                'Panel web desconectado:', socket.id
            );
        });
    });

    // consultar los cambios del sistema
    async function revisarCambios() {

        if (consultando) return;

        // no consultar si no hay navegadores conectados
        if (io.engine.clientsCount === 0) {

            anterior = null;
            return;
        }

        consultando = true;

        try {

            const [
                [pacientes],
                [citas],
                [llamadas],
                [operaciones],
                [medicos],
                [especialidades]
            ] = await Promise.all([

                db.execute(`
                    SELECT * FROM pacientes
                    ORDER BY id_paciente
                `),

                db.execute(`
                    SELECT * FROM citas
                    ORDER BY id_cita
                `),

                db.execute(`
                    SELECT * FROM llamadas
                    ORDER BY id_llamada
                `),

                db.execute(`
                    SELECT * FROM operaciones
                    ORDER BY id_operacion
                `),

                db.execute(`
                    SELECT * FROM medicos
                    ORDER BY id_medico
                `),

                db.execute(`
                    SELECT * FROM especialidades
                    ORDER BY id_especialidad
                `)
            ]);

            // construir estado actual
               const [encuestas] = await db.execute(`
    SELECT calificacion, COUNT(*) AS total
    FROM encuestas
    GROUP BY calificacion
    ORDER BY calificacion
`);
               const actual = {

                pacientes: JSON.stringify(pacientes),

                citas: JSON.stringify(citas),

                llamadas: JSON.stringify(llamadas),

                operaciones: JSON.stringify(operaciones),

                catalogo: JSON.stringify({
                    medicos,
                    especialidades
                }),

                grabaciones: JSON.stringify(
                    llamadas.filter(l => l.grabacion)
                ),

                callcenter: JSON.stringify(
                    callCenter.obtenerEstado()
                ),

                conexion: conectado()
            };

            // detectar cambios
            actual.encuestas = JSON.stringify(encuestas);
            const cambios = Object.keys(actual)
                .filter(clave =>
                    !anterior ||
                    anterior[clave] !== actual[clave]
                );

            anterior = actual;

            if (cambios.length > 0) {

                io.emit('panel:cambios', {
                    modulos: cambios,
                    timestamp: new Date().toISOString()
                });

                console.log(
                    'Panel actualizado:',
                    cambios.join(', ')
                );
            }

        } catch (error) {

            console.error(
                'Error tiempo real:',
                error.message
            );

        } finally {

            consultando = false;
        }
    }

    // detectar cambios cada dos segundos
    setInterval(revisarCambios, 2000).unref();
}

module.exports = iniciarTiempoReal;
