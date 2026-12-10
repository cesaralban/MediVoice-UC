
// elementos del telefono
const $ = id => document.getElementById(id);

let ua = null;
let sesion = null;
let registrado = false;
let silenciado = false;
let entrante = false;
let contestando = false;

const audioRemoto = $('remote-audio');

const opcionesLlamada = {

    mediaConstraints: {
        audio: true,
        video: false
    },

    pcConfig: {
        iceServers: []
    }
};

// actualizar estado sip
function estadoSIP(texto, clase = '') {

    $('sip-status').textContent = texto;

    $('sip-status').className =
        'status ' + clase;
}

// actualizar estado de llamada
function estadoLlamada(texto) {

    $('call-status').textContent = texto;
}

// habilitar botones segun estado
function actualizarBotones() {

    const activa = Boolean(
        sesion && !sesion.isEnded()
    );

    const establecida = Boolean(
        activa && sesion.isEstablished()
    );

    $('registrar').disabled = Boolean(ua);
    $('desregistrar').disabled = !ua;

    $('llamar').disabled =
        !registrado || activa;

    $('contestar').disabled =
        !activa || !entrante ||
        establecida || contestando;

    $('colgar').disabled = !activa;

    $('silenciar').disabled = !establecida;
}

// conectar el audio remoto
function reproducirAudio(stream) {

    audioRemoto.srcObject = stream;

    audioRemoto.play().catch(() => {

        estadoLlamada(
            'Pulse Activar audio para escuchar'
        );
    });
}

// conectar eventos webrtc
const conexiones = new WeakSet();

function conectarAudio(pc) {

    if (!pc || conexiones.has(pc)) return;

    conexiones.add(pc);

    const stream = new MediaStream();

    function agregarTrack(track) {

        if (track.kind !== 'audio') return;

        if (!stream.getTracks().includes(track)) {
            stream.addTrack(track);
        }

        reproducirAudio(stream);
    }

    pc.addEventListener('track', evento => {

        agregarTrack(evento.track);
    });

    pc.getReceivers().forEach(receiver => {

        if (receiver.track) {
            agregarTrack(receiver.track);
        }
    });

    pc.addEventListener(
        'iceconnectionstatechange',
        () => {

            console.log(
                'ICE:', pc.iceConnectionState
            );

            if (pc.iceConnectionState === 'failed') {

                estadoLlamada(
                    'Error en la conexion de audio'
                );
            }
        }
    );
}

// finalizar el estado local de llamada
function finalizarSesion(actual, texto) {

    if (sesion !== actual) return;

    sesion = null;
    entrante = false;
    contestando = false;
    silenciado = false;

    audioRemoto.pause();
    audioRemoto.srcObject = null;

    $('silenciar').textContent = 'Silenciar';

    estadoLlamada(texto);

    actualizarBotones();
}

// gestionar sesiones sip
function gestionarSesion(evento) {

    const nueva = evento.session;

    // permitir solamente una llamada simultanea
    if (sesion && !sesion.isEnded()) {

        if (evento.originator === 'remote') {

            nueva.terminate({
                status_code: 486
            });
        }

        return;
    }

    sesion = nueva;

    entrante =
        evento.originator === 'remote';

    contestando = false;
    silenciado = false;

    if (entrante) {

        $('numero').value =
            nueva.remote_identity.uri.user;

        estadoLlamada(
            'Llamada entrante'
        );

    } else {

        estadoLlamada(
            'Realizando llamada...'
        );
    }

    // recibir la conexion multimedia
    nueva.on('peerconnection', datos => {

        conectarAudio(datos.peerconnection);
    });

    // la conexion puede existir previamente
    conectarAudio(nueva.connection);

    nueva.on('progress', () => {

        estadoLlamada(
            'Llamando...'
        );
    });

    nueva.on('accepted', () => {

        conectarAudio(nueva.connection);

        estadoLlamada(
            'Llamada conectada'
        );

        actualizarBotones();
    });

    nueva.on('confirmed', () => {

        conectarAudio(nueva.connection);

        estadoLlamada(
            'En conversacion'
        );

        actualizarBotones();
    });

    nueva.on('ended', () => {

        finalizarSesion(
            nueva,
            'Llamada finalizada'
        );
    });

    nueva.on('failed', datos => {

        finalizarSesion(
            nueva,
            'Llamada fallida: ' + datos.cause
        );
    });

    actualizarBotones();
}

// registrar extension web
$('registrar').onclick = () => {

    if (ua) return;

    const extension =
        $('extension').value.trim();

    const password =
        $('password').value;

    if (!password) {

        estadoSIP(
            'Ingrese la contrasena SIP',
            'warning'
        );

        return;
    }

    if (!window.isSecureContext ||
        !navigator.mediaDevices) {

        estadoSIP(
            'El navegador requiere un contexto seguro',
            'danger'
        );

        return;
    }

    try {

        const socket =
            new JsSIP.WebSocketInterface(
                'ws://127.0.0.1:8081/ws'
            );

        ua = new JsSIP.UA({

            sockets: [socket],

            uri: `sip:${extension}@127.0.0.1`,

            authorization_user: extension,

            password: password,

            display_name: 'MediVoice Web',

            register: true,

            register_expires: 300,

            session_timers: false
        });

        ua.on('connected', () => {

            estadoSIP(
                'WebSocket conectado',
                'warning'
            );
        });

        ua.on('registered', () => {

            registrado = true;

            $('password').value = '';

            estadoSIP(
                'Extension registrada',
                'success'
            );

            actualizarBotones();
        });

        ua.on('unregistered', () => {

            registrado = false;

            estadoSIP(
                'Extension no registrada',
                'warning'
            );

            actualizarBotones();
        });

        ua.on('registrationFailed', datos => {

            registrado = false;

            estadoSIP(
                'Error de registro: ' + datos.cause,
                'danger'
            );

            actualizarBotones();
        });

        ua.on('disconnected', () => {

            registrado = false;

            estadoSIP(
                'WebSocket desconectado',
                'danger'
            );

            actualizarBotones();
        });

        ua.on(
            'newRTCSession',
            gestionarSesion
        );

        estadoSIP(
            'Conectando...',
            'warning'
        );

        ua.start();

        actualizarBotones();

    } catch (error) {

        if (ua) ua.stop();

        ua = null;
        registrado = false;

        estadoSIP(
            error.message,
            'danger'
        );

        actualizarBotones();
    }
};

// desconectar extension
$('desregistrar').onclick = () => {

    if (sesion && !sesion.isEnded()) {

        sesion.terminate();
    }

    if (ua) ua.stop();

    ua = null;
    registrado = false;

    estadoSIP('Desconectado');

    actualizarBotones();
};

// realizar llamadas
$('llamar').onclick = () => {

    const numero =
        $('numero').value.trim();

    if (!registrado || sesion) return;

    if (!/^\d{1,10}$/.test(numero)) {

        estadoLlamada(
            'Ingrese una extension valida'
        );

        return;
    }

    try {

        ua.call(
            `sip:${numero}@127.0.0.1`,
            opcionesLlamada
        );

    } catch (error) {

        estadoLlamada(error.message);
    }
};

// contestar llamadas
$('contestar').onclick = () => {

    if (!sesion || !entrante ||
        contestando) return;

    try {

        contestando = true;

        actualizarBotones();

        sesion.answer(opcionesLlamada);

    } catch (error) {

        contestando = false;

        estadoLlamada(error.message);

        actualizarBotones();
    }
};

// finalizar llamada
$('colgar').onclick = () => {

    if (sesion && !sesion.isEnded()) {

        sesion.terminate();
    }
};

// silenciar microfono
$('silenciar').onclick = () => {

    if (!sesion || !sesion.isEstablished()) {
        return;
    }

    silenciado = !silenciado;

    if (silenciado) {

        sesion.mute({
            audio: true
        });

    } else {

        sesion.unmute({
            audio: true
        });
    }

    $('silenciar').textContent =
        silenciado
            ? 'Activar microfono'
            : 'Silenciar';
};

// teclado telefonico y dtmf
const teclas = [
    '1', '2', '3',
    '4', '5', '6',
    '7', '8', '9',
    '*', '0', '#'
];

teclas.forEach(tecla => {

    const boton =
        document.createElement('button');

    boton.textContent = tecla;

    boton.onclick = () => {

        if (sesion && sesion.isEstablished()) {

            try {

                sesion.sendDTMF(tecla, {
                    transportType: 'RFC2833',
                    duration: 160
                });

            } catch (error) {

                estadoLlamada(
                    'Error DTMF: ' + error.message
                );
            }

        } else if (!sesion) {

            if ($('numero').value.length < 20) {

                $('numero').value += tecla;
            }
        }
    };

    $('teclado').append(boton);
});

// borrar numero
$('borrar').onclick = () => {

    $('numero').value =
        $('numero').value.slice(0, -1);
};

// permitir reproduccion manual
$('audio-play').onclick = () => {

    audioRemoto.play().catch(error => {

        estadoLlamada(
            'Audio: ' + error.message
        );
    });
};

window.addEventListener('beforeunload', () => {

    if (ua) ua.stop();
});

actualizarBotones();
