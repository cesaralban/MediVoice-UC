
const { randomUUID } = require('crypto');

const db = require('../config/database');

function crearEncuesta(ariRequest) {

    const sesiones = new Map();

    // establecer tiempo maximo de respuesta
    function temporizador(sesion, segundos) {

        clearTimeout(sesion.timer);

        sesion.timer = setTimeout(() => {

            cerrar(sesion).catch(error => {
                console.error(error.message);
            });

        }, segundos * 1000);
    }

    // eliminar sesion local
    function limpiar(sesion) {

        clearTimeout(sesion.timer);

        sesiones.delete(sesion.id);
    }

    // finalizar llamada
    async function cerrar(sesion) {

        if (!sesiones.has(sesion.id)) return;

        limpiar(sesion);

        try {

            await ariRequest(
                'DELETE',
                `/channels/${encodeURIComponent(sesion.id)}`
            );

        } catch (error) {

            console.error(
                'Fin encuesta:', error.message
            );
        }
    }

    // reproducir audio
    async function reproducir(sesion, archivo, estado) {

        sesion.estado = estado;

        sesion.playback = 'mv-enc-' + randomUUID();

        temporizador(sesion, 60);

        const canal = encodeURIComponent(sesion.id);

        const media = encodeURIComponent(
            'sound:medivoice/' + archivo
        );

        await ariRequest(

            'POST',

            `/channels/${canal}/play/${sesion.playback}` +
            `?media=${media}&lang=es`
        );
    }

    // iniciar encuesta telefonica
    async function iniciar(canal, idLlamada = null) {

        if (sesiones.has(canal.id)) return;

        const sesion = {

            id: canal.id,

            origen: String(
                canal.caller?.number || ''
            ).slice(0, 30),

            idLlamada,

            estado: 'iniciando',

            playback: null,

            timer: null
        };

        sesiones.set(sesion.id, sesion);

        try {

            temporizador(sesion, 60);

            if (canal.state !== 'Up') {

                await ariRequest(

                    'POST',

                    `/channels/${encodeURIComponent(sesion.id)}/answer`
                );
            }

            await reproducir(
                sesion,
                'encuesta-pregunta',
                'preguntando'
            );

            console.log(
                'Encuesta iniciada:', sesion.origen
            );

        } catch (error) {

            console.error(
                'Error iniciando encuesta:',
                error.message
            );

            await cerrar(sesion);
        }
    }

    // guardar calificacion
    async function guardarRespuesta(sesion, numero) {

        // impedir respuestas simultaneas
        sesion.estado = 'guardando';

        temporizador(sesion, 60);

        try {

            await db.execute(`

                INSERT INTO encuestas

                (canal, id_llamada, origen, calificacion)

                VALUES (?, ?, ?, ?)

            `, [

                sesion.id,

                sesion.idLlamada,

                sesion.origen,

                numero
            ]);

            console.log(
                'Encuesta registrada:',
                numero + '/5'
            );

            if (!sesiones.has(sesion.id)) return;

            await reproducir(

                sesion,

                'encuesta-gracias',

                'finalizando'
            );

        } catch (error) {

            console.error(
                'Error guardando encuesta:',
                error.message
            );

            if (!sesiones.has(sesion.id)) return;

            try {

                await reproducir(

                    sesion,

                    'encuesta-error',

                    'finalizando'
                );

            } catch {

                await cerrar(sesion);
            }
        }
    }

    // procesar eventos provenientes de ARI
    async function manejarEvento(evento) {

        // llamada destinada a la encuesta
        if (

            evento.type === 'StasisStart' &&

            evento.args?.[0] === 'encuesta'

        ) {

            await iniciar(evento.channel);

            return true;
        }

        // comprobar finalizacion del audio
        if (evento.type === 'PlaybackFinished') {

            const sesion = [...sesiones.values()]
                .find(s =>
                    s.playback === evento.playback?.id
                );

            if (!sesion) return false;

            if (sesion.estado === 'preguntando') {

                sesion.estado = 'esperando';

                sesion.playback = null;

                temporizador(sesion, 25);

            } else if (
                sesion.estado === 'finalizando'
            ) {

                await cerrar(sesion);
            }

            return true;
        }

        const id = evento.channel?.id;

        const sesion = sesiones.get(id);

        if (!sesion) return false;

        // detectar salida de la llamada
        if (

            evento.type === 'StasisEnd' ||

            evento.type === 'ChannelDestroyed'

        ) {

            limpiar(sesion);

            return true;
        }

        // procesar tecla DTMF
        if (

            evento.type === 'ChannelDtmfReceived' &&

            sesion.estado === 'esperando'

        ) {

            const tecla = evento.digit;

            if (/^[1-5]$/.test(tecla)) {

                await guardarRespuesta(

                    sesion,

                    Number(tecla)
                );

            } else {

                console.log(
                    'Calificacion invalida:', tecla
                );
            }
        }

        return true;
    }

    return {

        iniciar,

        manejarEvento
    };
}

module.exports = crearEncuesta;
