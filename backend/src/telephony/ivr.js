
const { randomUUID } = require('crypto');
const citas = require('../services/citas.service');
const voz = require('../services/voz.service');

const sesiones = new Map();

const MENU = `
    Hola. Gracias por comunicarte con MediVoice,
    tu centro de atención médica.

    Para consultar, confirmar o cancelar una cita, marca uno.

    Para conocer nuestras especialidades médicas, marca dos.

    Para consultar nuestros horarios, ubicación y requisitos, marca tres.

    Si deseas comunicarte con uno de nuestros asesores, marca cuatro.

    Para escuchar nuevamente estas opciones, marca cero.
`;

function crearIVR(ariRequest, callCenter) {

    function canal(sesion) {
        return '/channels/' +
            encodeURIComponent(sesion.id);
    }

    // verificar si la llamada sigue activa
    function activa(sesion) {
        return sesiones.get(sesion.id) === sesion;
    }

    // limpiar la sesion de una llamada
    async function limpiar(sesion) {
        sesiones.delete(sesion.id);
        clearTimeout(sesion.timer);

        if (sesion.audio) {
            await voz.eliminarAudio(sesion.audio);
        }
    }

    // finalizar llamadas sin actividad
    function temporizador(sesion) {
        clearTimeout(sesion.timer);

        if (!activa(sesion)) return;

        sesion.timer = setTimeout(async () => {
            try {
                await ariRequest(
                    'DELETE', canal(sesion)
                );
            } catch (error) {
                console.error(error.message);
            } finally {
                if (activa(sesion)) {
                    await limpiar(sesion);
                }
            }
        }, 45000);
    }

    // reproducir un mensaje generado en tiempo real
    async function hablar(sesion, texto) {

        clearTimeout(sesion.timer);

        const audioId = randomUUID();

        const media = await voz.generarAudio(
            texto, audioId
        );

        if (!activa(sesion)) {
            await voz.eliminarAudio(audioId);
            return;
        }

        sesion.audio = audioId;

        try {
            await ariRequest(
                'POST',
                `${canal(sesion)}/play/${audioId}` +
                `?media=${encodeURIComponent(media)}&lang=es`
            );

        } catch (error) {
            sesion.audio = null;
            await voz.eliminarAudio(audioId);
            throw error;
        }
    }

    // regresar al menu principal
    async function menuPrincipal(sesion, mensaje = '') {

        sesion.estado = 'menu';
        sesion.documento = '';
        sesion.citas = [];
        sesion.citaSeleccionada = null;

        await hablar(sesion, mensaje + ' ' + MENU);
    }

    // contestar una nueva llamada
    async function iniciar(evento) {

        const id = evento.channel.id;

        const sesion = {
            id,
            origen: evento.channel.caller?.number || 'desconocido',
            estado: 'menu',
            documento: '',
            citas: [],
            citaSeleccionada: null,
            audio: null,
            timer: null,
            ocupado: true
        };

        sesiones.set(id, sesion);

        console.log('Nueva llamada:', id);

        try {
            await ariRequest(
                'POST', `${canal(sesion)}/answer`
            );

            await menuPrincipal(
                sesion,
                'Bienvenido a MediVoice, su sistema de atención médica.'
            );

        } finally {
            sesion.ocupado = false;
        }
    }

    // consultar citas del paciente
    async function consultarCitas(sesion) {

        try {
            const registros =
                await citas.citasPorPaciente(
                    sesion.documento
                );

            if (registros.length === 0) {
                return menuPrincipal(
                    sesion,
                    'Usted no tiene citas registradas.'
                );
            }

            sesion.citas = registros.slice(0, 9);
            sesion.estado = 'seleccionar_cita';

            let mensaje =
                'Seleccione una de sus citas. ';

            sesion.citas.forEach((cita, i) => {
                mensaje +=
                    `Marque ${i + 1} para ` +
                    `${cita.especialidad}. ` +
                    `Estado ${cita.estado}. `;
            });

            mensaje +=
                'Marque cero para regresar.';

            await hablar(sesion, mensaje);

        } catch (error) {

            if (error.status === 404) {
                await menuPrincipal(
                    sesion,
                    'Documento no encontrado.'
                );
            } else {
                throw error;
            }
        }
    }

    // reproducir informacion de una cita
    async function detalleCita(sesion) {

        const cita = sesion.citaSeleccionada;

        const fecha = new Date(
            cita.fecha + 'T12:00:00'
        ).toLocaleDateString('es-CO', {
            day: 'numeric',
            month: 'long',
            year: 'numeric'
        });

        const [hora, minuto] =
            cita.hora.split(':');

        sesion.estado = 'acciones';

        await hablar(sesion, `
            Su cita es de ${cita.especialidad},
            con ${cita.medico},
            el día ${fecha},
            a las ${Number(hora)} horas
            y ${Number(minuto)} minutos.
            El estado de su cita es ${cita.estado}.
            Marque uno para confirmar.
            Marque dos para cancelar.
            Marque cero para regresar.
        `);
    }

    // actualizar cita mediante nuestro servicio
    async function actualizarCita(sesion, estado) {

        try {
            const resultado =
                await citas.cambiarEstado(
                    sesion.citaSeleccionada.id_cita,
                    sesion.documento,
                    estado
                );

            console.log(
                'Operacion IVR:',
                resultado.id_cita,
                resultado.estado
            );

            await menuPrincipal(
                sesion,
                resultado.mensaje +
                '. Su cita está ' +
                resultado.estado + '.'
            );

        } catch (error) {

            if (error.status) {
                await menuPrincipal(
                    sesion, error.message
                );
            } else {
                throw error;
            }
        }
    }

    // procesar las opciones del menu
    async function procesarTecla(sesion, tecla) {

        switch (sesion.estado) {

            case 'menu':

                if (tecla === '1') {
                    sesion.estado = 'documento';
                    sesion.documento = '';

                    await hablar(sesion, `
                        Ingrese su número de documento.
                        Al finalizar presione numeral.
                        Para borrar presione asterisco.
                    `);

                } else if (tecla === '2') {

                    await menuPrincipal(sesion, `
                        Contamos con medicina general,
                        odontología, psicología,
                        pediatría y cardiología.
                    `);

                } else if (tecla === '3') {

                    await menuPrincipal(sesion, `
                        Nuestro horario de demostración
                        es de lunes a viernes,
                        de ocho de la mañana
                        a cinco de la tarde.
                    `);

                } else if (tecla === '4') {

    			// finalizar el control del ivr sin colgar
    			await limpiar(sesion);

    			// transferir el control al call center
    			await callCenter.encolar(
        			sesion.id,
  			        sesion.origen
  			);

                	return;

                } else if (tecla === '0') {

                    await menuPrincipal(sesion);

                } else {

                    await menuPrincipal(
                        sesion, 'Opción incorrecta.'
                    );
                }

                break;

            case 'documento':

                if (/^\d$/.test(tecla)) {

                    if (sesion.documento.length < 20) {
                        sesion.documento += tecla;
                    }

                } else if (tecla === '*') {

                    sesion.documento = '';

                    await hablar(
                        sesion,
                        'Ingrese nuevamente su documento.'
                    );

                } else if (tecla === '#') {

                    if (!sesion.documento) {

                        await hablar(
                            sesion,
                            'Debe ingresar su documento.'
                        );

                    } else {

                        await consultarCitas(sesion);
                    }
                }

                break;

            case 'seleccionar_cita':

                if (tecla === '0') {
                    return menuPrincipal(sesion);
                }

                const indice = Number(tecla) - 1;

                if (sesion.citas[indice]) {

                    sesion.citaSeleccionada =
                        sesion.citas[indice];

                    await detalleCita(sesion);

                } else {

                    await hablar(
                        sesion,
                        'Seleccione una cita válida.'
                    );
                }

                break;

            case 'acciones':

                if (tecla === '1') {

                    await actualizarCita(
                        sesion, 'confirmada'
                    );

                } else if (tecla === '2') {

                    sesion.estado = 'cancelar';

                    await hablar(sesion, `
                        Está a punto de cancelar su cita.
                        Marque uno para aceptar.
                        Marque cero para regresar.
                    `);

                } else if (tecla === '0') {

                    await menuPrincipal(sesion);

                } else {

                    await detalleCita(sesion);
                }

                break;

            case 'cancelar':

                if (tecla === '1') {

                    await actualizarCita(
                        sesion, 'cancelada'
                    );

                } else if (tecla === '0') {

                    await detalleCita(sesion);

                } else {

                    await hablar(sesion, `
                        Marque uno para aceptar
                        la cancelación.
                        Marque cero para regresar.
                    `);
                }

                break;
        }
    }

    // recibir eventos de asterisk mediante ari
    async function manejarEvento(evento) {

        let sesion;

        try {

            if (evento.type === 'StasisStart') {

                await iniciar(evento);
                return;
            }

            if (evento.type === 'PlaybackFinished') {

                sesion = [...sesiones.values()].find(
                    s => s.audio === evento.playback.id
                );

                if (sesion) {

                    const audio = sesion.audio;
                    sesion.audio = null;

                    await voz.eliminarAudio(audio);

                    temporizador(sesion);
                }

                return;
            }

            sesion = sesiones.get(evento.channel?.id);

            if (!sesion) return;

            if (evento.type === 'StasisEnd') {

                await limpiar(sesion);

                console.log(
                    'Llamada finalizada:', sesion.id
                );

                return;
            }

            if (evento.type === 'ChannelDtmfReceived') {

                // esperar a que termine el mensaje
                if (sesion.audio || sesion.ocupado) {
                    return;
                }

                clearTimeout(sesion.timer);
                sesion.ocupado = true;

                try {

                    await procesarTecla(
                        sesion, evento.digit
                    );

                } finally {

                    sesion.ocupado = false;

                    if (!sesion.audio) {
                        temporizador(sesion);
                    }
                }
            }

        } catch (error) {

            console.error('Error IVR:', error.message);

            sesion = sesion ||
                sesiones.get(evento.channel?.id);

            if (sesion && activa(sesion)) {

                try {
                    await ariRequest(
                        'DELETE', canal(sesion)
                    );
                } catch (error) {
                    console.error(error.message);
                }

                if (activa(sesion)) {
                    await limpiar(sesion);
                }
            }
        }
    }

    return manejarEvento;
}

module.exports = crearIVR;
