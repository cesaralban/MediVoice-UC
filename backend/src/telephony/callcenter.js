

const { randomUUID } = require('crypto');
const db = require('../config/database');

function crearCallCenter(ariRequest, estaConectado) {

    // agentes del centro de salud
    const agentes = [
    	{ extension: '8001', nombre: 'Recepcion' },
    	{ extension: '8002', nombre: 'Admisiones' },
    	{ extension: '8003', nombre: 'Informacion' },
    	{ extension: '8004', nombre: 'Asesor Web' }
    ];

    const llamadas = new Map();
    const reservas = new Map();
    const ultimoIntento = new Map();

    let endpoints = [];
    let cadena = Promise.resolve();
    let revisando = false;

    const ESPERA_MAXIMA = 90000;
    const TIEMPO_MARCACION = 15000;

    // ejecutar operaciones de manera ordenada
    function serializar(tarea) {
        const resultado = cadena.then(tarea);

        cadena = resultado.catch(error => {
            console.error(
                'Error Call Center:',
                error.message
            );
        });

        return resultado;
    }

    function canal(id) {
        return '/channels/' + encodeURIComponent(id);
    }

    function puente(id) {
        return '/bridges/' + encodeURIComponent(id);
    }

    // eliminar recursos sin interrumpir la limpieza
    async function eliminar(ruta) {
        try {
            await ariRequest('DELETE', ruta);
        } catch (error) {
            if (!error.message.includes('ARI: 404')) {
                console.error(error.message);
            }
        }
    }

    // finalizar una llamada
    async function finalizar(llamada, resultado) {

        if (!llamadas.has(llamada.id)) return;

        llamadas.delete(llamada.id);

        if (llamada.canalAgente) {
            await eliminar(
                canal(llamada.canalAgente)
            );
        }

        await eliminar(canal(llamada.id));

        if (llamada.bridgeId) {
            await eliminar(
                puente(llamada.bridgeId)
            );
        }

        if (llamada.agente) {
            reservas.delete(llamada.agente);
        }

        try {
            await db.execute(`
                UPDATE llamadas
                SET fin = NOW(),
                    resultado = ?
                WHERE canal = ?
            `, [resultado, llamada.id]);

        } catch (error) {
            console.error(
                'Error guardando historial:',
                error.message
            );
        }

        console.log(
            'Call Center finalizado:',
            llamada.id,
            resultado
        );
    }

    // ingresar paciente a la cola
    function encolar(id, origen) {

        return serializar(async () => {

            if (llamadas.has(id)) return;

            const llamada = {
                id,
                origen,
                inicio: Date.now(),
                estado: 'esperando',
                agente: null,
                canalAgente: null,
                bridgeId: null,
                limiteMarcacion: null,
                conectado: null
            };

            llamadas.set(id, llamada);

            try {

                // guardar ingreso a la cola
                await db.execute(`
                    INSERT INTO llamadas
                    (canal, origen, destino, resultado)
                    VALUES (?, ?, ?, ?)
                `, [
                    id,
                    origen,
                    '9000',
                    'en_espera'
                ]);

                // iniciar musica en espera
                await ariRequest(
                    'POST',
                    canal(id) +
                    '/moh?mohClass=default'
                );

                console.log(
                    'Paciente ingresado a la cola:',
                    id
                );

            } catch (error) {
                console.error(error.message);

                await finalizar(
                    llamada, 'error_tecnico'
                );
            }
        });
    }

    // consultar disponibilidad de extensiones
    function disponible(extension) {

        const endpoint = endpoints.find(
            e => e.resource === extension
        );

        if (!endpoint) return false;

        if (endpoint.state.toLowerCase() !== 'online') {
            return false;
        }

        if (endpoint.channel_ids?.length > 0) {
            return false;
        }

        if (reservas.has(extension)) {
            return false;
        }

        // evitar llamar repetidamente al mismo agente
        const anterior =
            ultimoIntento.get(extension) || 0;

        return Date.now() - anterior >= 10000;
    }

    // liberar un intento de llamada sin respuesta
    async function liberarIntento(llamada) {

        if (llamada.canalAgente) {
            await eliminar(
                canal(llamada.canalAgente)
            );
        }

        if (llamada.agente) {

            reservas.delete(llamada.agente);

            ultimoIntento.set(
                llamada.agente,
                Date.now()
            );
        }

        llamada.agente = null;
        llamada.canalAgente = null;
        llamada.limiteMarcacion = null;
        llamada.estado = 'esperando';
    }

    // llamar a un agente
    async function llamarAgente(llamada, agente) {

        llamada.agente = agente.extension;

        llamada.canalAgente =
            'mv-agent-' + randomUUID();

        llamada.estado = 'marcando';

        llamada.limiteMarcacion =
            Date.now() + TIEMPO_MARCACION;

        reservas.set(
            agente.extension,
            llamada.id
        );

        ultimoIntento.set(
            agente.extension,
            Date.now()
        );

        const parametros = new URLSearchParams({
            endpoint: 'PJSIP/' + agente.extension,
            app: process.env.ARI_APP,
            appArgs: 'agente',
            channelId: llamada.canalAgente,
            callerId: 'MediVoice <9000>',
            timeout: '15'
        });

        try {

            await ariRequest(
                'POST',
                '/channels?' + parametros.toString()
            );

            console.log(
                'Llamando al agente:',
                agente.extension
            );

        } catch (error) {

            console.error(
                'Error llamando agente:',
                error.message
            );

            await liberarIntento(llamada);
        }
    }

    // conectar al paciente con el agente
    async function conectar(llamada) {

        if (llamada.estado !== 'marcando') return;

        llamada.bridgeId =
            'mv-bridge-' + randomUUID();

        try {

            // crear puente de comunicacion
            await ariRequest(
                'POST',
                '/bridges?type=mixing&bridgeId=' +
                llamada.bridgeId
            );

            // detener musica en espera
            await ariRequest(
                'DELETE',
                canal(llamada.id) + '/moh'
            );

            // agregar ambos canales al puente
            const canales = encodeURIComponent(
                llamada.id + ',' +
                llamada.canalAgente
            );

            await ariRequest(
                'POST',
                puente(llamada.bridgeId) +
                '/addChannel?channel=' + canales
            );

            llamada.estado = 'en_atencion';
            llamada.conectado = Date.now();

            const segundos = Math.round(
                (llamada.conectado -
                    llamada.inicio) / 1000
            );

            await db.execute(`
                UPDATE llamadas
                SET destino = ?,
                    resultado = 'en_atencion'
                WHERE canal = ?
            `, [
                llamada.agente,
                llamada.id
            ]);

            console.log(
                'Paciente conectado con agente:',
                llamada.agente
            );

            console.log(
                'Tiempo de espera:',
                segundos,
                'segundos'
            );

        } catch (error) {

            console.error(error.message);

            await finalizar(
                llamada, 'error_tecnico'
            );
        }
    }




    //Revisar periodicamente la cola
     
// iniciar el buzon de voz
async function iniciarBuzon(llamada) {

    try {

        if (llamada.estado === 'marcando') {
            await liberarIntento(llamada);
        }

        llamada.estado = 'buzon_aviso';

        llamada.avisoId =
            'mv-aviso-' + randomUUID();

        llamada.grabacion =
            'mv-msg-' + randomUUID();

        llamada.limiteBuzon =
            Date.now() + 60000;

        // detener la musica en espera
        await ariRequest(
            'DELETE',
            canal(llamada.id) + '/moh'
        );

        // reproducir instrucciones
        await ariRequest(
            'POST',
            canal(llamada.id) +
            '/play/' + llamada.avisoId +
            '?media=sound:medivoice/buzon&lang=es'
        );

        console.log(
            'Paciente enviado al buzon:',
            llamada.id
        );

    } catch (error) {

        console.error(
            'Error buzon:', error.message
        );

        await finalizar(
            llamada, 'error_buzon'
        );
    }
}

// comenzar la grabacion
async function grabarMensaje(llamada) {

    llamada.estado = 'buzon_grabando';

    const parametros = new URLSearchParams({

        name: llamada.grabacion,
        format: 'wav',
        maxDurationSeconds: '30',
        maxSilenceSeconds: '0',
        ifExists: 'fail',
        beep: 'true',
        terminateOn: '#'

    });

    try {

        await ariRequest(
            'POST',
            canal(llamada.id) +
            '/record?' + parametros.toString()
        );

        console.log(
            'Grabando mensaje:',
            llamada.grabacion
        );

    } catch (error) {

        console.error(error.message);

        await finalizar(
            llamada, 'error_grabacion'
        );
    }
}

// verificar y guardar el mensaje
async function guardarMensaje(llamada) {

    let almacenado = false;

    for (let intento = 0; intento < 5; intento++) {

        try {

            await ariRequest(
                'GET',
                '/recordings/stored/' +
                encodeURIComponent(llamada.grabacion)
            );

            almacenado = true;
            break;

        } catch (error) {

            await new Promise(
                resolve => setTimeout(resolve, 400)
            );
        }
    }

    if (!almacenado) {

        await finalizar(
            llamada, 'sin_mensaje'
        );

        return;
    }

    try {

        await db.execute(`
            UPDATE llamadas
            SET grabacion = ?
            WHERE canal = ?
        `, [
            llamada.grabacion,
            llamada.id
        ]);

        console.log(
            'Mensaje guardado:',
            llamada.grabacion
        );

        await finalizar(
            llamada, 'mensaje_voz'
        );

    } catch (error) {

        console.error(error.message);

        await finalizar(
            llamada, 'error_registro'
        );
    }
}	

    async function revisarCola() {

        // comprobar vencimiento de llamadas
        for (const llamada of llamadas.values()) {

            if (llamada.estado === 'en_atencion') {
    continue;
}

if (llamada.estado.startsWith('buzon_')) {

    if (Date.now() >= llamada.limiteBuzon) {

        if (llamada.estado === 'buzon_grabando') {
            await guardarMensaje(llamada);
        } else {
            await finalizar(
                llamada, 'error_buzon'
            );
        }
    }

    continue;
}

            if (Date.now() - llamada.inicio >=
                ESPERA_MAXIMA) {

                await iniciarBuzon(llamada);

                continue;
            }

            if (llamada.estado === 'marcando' &&
                Date.now() >= llamada.limiteMarcacion) {

                await liberarIntento(llamada);
            }
        }

        // consultar extensiones mediante ari
        const respuesta = await ariRequest(
            'GET', '/endpoints/PJSIP'
        );

        endpoints = await respuesta.json();

        // atender en orden de llegada
        const pendientes = [...llamadas.values()]
            .filter(l => l.estado === 'esperando')
            .sort((a, b) => a.inicio - b.inicio);

        for (const llamada of pendientes) {

            const agente = agentes
                .filter(a => disponible(a.extension))
                .sort((a, b) =>
                    (ultimoIntento.get(a.extension) || 0) -
                    (ultimoIntento.get(b.extension) || 0)
                )[0];

            if (!agente) break;

            await llamarAgente(llamada, agente);
        }
    }

    // revisar disponibilidad cada tres segundos
    setInterval(async () => {

        if (revisando || !estaConectado()) return;

        revisando = true;

        try {
            await serializar(revisarCola);
        } catch (error) {
            console.error(error.message);
        } finally {
            revisando = false;
        }

    }, 3000).unref();

    // procesar eventos telefonicos
    function manejarEvento(evento) {

        return serializar(async () => {
	    
// detectar el final del aviso
if (evento.type === 'PlaybackFinished') {

    const llamada =
        [...llamadas.values()].find(
            l => l.estado === 'buzon_aviso' &&
            l.avisoId === evento.playback?.id
        );

    if (llamada) {

        await grabarMensaje(llamada);

        return true;
    }
}

// detectar grabaciones finalizadas
if (evento.type === 'RecordingFinished') {

    const llamada =
        [...llamadas.values()].find(
            l => l.grabacion ===
                evento.recording?.name
        );

    if (llamada) {

        await guardarMensaje(llamada);

        return true;
    }
}

// detectar errores de grabacion
if (evento.type === 'RecordingFailed') {

    const llamada =
        [...llamadas.values()].find(
            l => l.grabacion ===
                evento.recording?.name
        );

    if (llamada) {

        await finalizar(
            llamada, 'error_grabacion'
        );

        return true;
    }
}
            const id = evento.channel?.id;

            if (!id) return false;

            // identificar canales de asesores
            if (id.startsWith('mv-agent-')) {

                const llamada =
                    [...llamadas.values()].find(
                        l => l.canalAgente === id
                    );

                if (evento.type === 'StasisStart') {

                    if (llamada) {
                        await conectar(llamada);
                    } else {
                        await eliminar(canal(id));
                    }
                }

                if (llamada && (
                    evento.type === 'StasisEnd' ||
                    evento.type === 'ChannelDestroyed'
                )) {

                    if (llamada.estado === 'en_atencion') {

                        await finalizar(
                            llamada, 'atendida'
                        );

                    } else {

                        await liberarIntento(llamada);
                    }
                }

                return true;
            }

            // identificar pacientes en la cola
            const llamada = llamadas.get(id);

            if (!llamada) return false;

            if (evento.type === 'StasisEnd' ||
                evento.type === 'ChannelDestroyed') {
		if (llamada.estado === 'buzon_grabando') {

 		   await guardarMensaje(llamada);

	           return true;
		}

                const resultado =
                    llamada.estado === 'en_atencion'
                        ? 'atendida'
                        : 'abandonada';

                await finalizar(
                    llamada, resultado
                );
            }

            return true;
        });
    }

    // obtener estado para nuestra futura interfaz
    function obtenerEstado() {

        const lista = [...llamadas.values()];

        return {
	    en_buzon: lista.filter(
    	    l => l.estado.startsWith('buzon_')
            ).length,

            esperando: lista.filter(
                l => l.estado === 'esperando'
            ).length,

            marcando: lista.filter(
                l => l.estado === 'marcando'
            ).length,

            en_atencion: lista.filter(
                l => l.estado === 'en_atencion'
            ).length,

            agentes: agentes.map(agente => {

                const endpoint = endpoints.find(
                    e => e.resource === agente.extension
                );

                let estado = 'desconectado';

                if (reservas.has(agente.extension) ||
                    endpoint?.channel_ids?.length > 0) {

                    estado = 'ocupado';

                } else if (
                    endpoint?.state?.toLowerCase() === 'online'
                ) {

                    estado = 'disponible';
                }

                return {
                    ...agente,
                    estado
                };
            })
        };
    }

    return {
        encolar,
        manejarEvento,
        obtenerEstado
    };
}

module.exports = crearCallCenter;
