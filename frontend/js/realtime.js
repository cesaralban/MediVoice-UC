
// conectar con el backend
const socket = io();

const indicadorTiempoReal =
    document.getElementById('realtime-status');

const listaEventos =
    document.getElementById('eventos-lista');

let temporizadorActualizacion = null;

// no actualizar mientras se edita un formulario
const formularioAbierto = document.querySelector(
    '.medical-form:not([hidden])'
);

if (formularioAbierto) {
    return;
}
let primerEvento = true;

// nombres de eventos telefonicos
const eventosTelefonicos = {

    StasisStart: 'Canal ingresado a MediVoice',

    StasisEnd: 'Canal finalizado',

    ChannelStateChange: 'Cambio de estado telefonico',

    ChannelHangupRequest: 'Solicitud de finalizar llamada',

    PlaybackStarted: 'Reproduciendo mensaje de voz',

    PlaybackFinished: 'Mensaje de voz finalizado',

    ChannelDtmfReceived: 'Opcion ingresada desde el telefono',

    BridgeCreated: 'Puente de comunicacion creado',

    BridgeDestroyed: 'Puente de comunicacion eliminado',

    ChannelEnteredBridge: 'Canal conectado al puente',

    ChannelLeftBridge: 'Canal retirado del puente',

    RecordingStarted: 'Grabacion de voz iniciada',

    RecordingFinished: 'Grabacion de voz finalizada',

    RecordingFailed: 'Error durante la grabacion'
};

// estilos para cada evento
const estilosEventos = {

    StasisStart: 'evento-conectado',

    StasisEnd: 'evento-finalizado',

    ChannelHangupRequest: 'evento-finalizado',

    ChannelEnteredBridge: 'evento-conectado',

    RecordingStarted: 'evento-grabacion',

    RecordingFinished: 'evento-grabacion',

    RecordingFailed: 'evento-finalizado'
};

// agregar evento a la interfaz
function agregarEvento(texto, fecha, clase = '') {

    if (primerEvento) {

        listaEventos.replaceChildren();
        primerEvento = false;
    }

    const fila = document.createElement('div');

    fila.className = 'evento ' + clase;

    const punto = document.createElement('span');

    punto.className = 'evento-punto';

    const descripcion = document.createElement('span');

    descripcion.className = 'evento-texto';
    descripcion.textContent = texto;

    const hora = document.createElement('span');

    hora.className = 'evento-hora';

    hora.textContent = new Date(
        fecha || Date.now()
    ).toLocaleTimeString('es-CO');

    fila.append(punto, descripcion, hora);

    listaEventos.prepend(fila);

    // conservar los ultimos 50 eventos
    while (listaEventos.children.length > 50) {

        listaEventos.lastElementChild.remove();
    }
}

// actualizar sin recargar toda la pagina
function programarActualizacion() {

    if (temporizadorActualizacion) return;

    temporizadorActualizacion = setTimeout(() => {

        temporizadorActualizacion = null;

        // no interrumpir la reproduccion de mensajes
        const reproduciendo = [...document.querySelectorAll('audio')]
            .some(audio => !audio.paused && !audio.ended);

        if (reproduciendo) {

            programarActualizacion();
            return;
        }

        cargarVista();

    }, 500);
}

// detectar conexion inicial y reconexiones
socket.on('connect', () => {

    indicadorTiempoReal.textContent =
        'Tiempo real activo';

    indicadorTiempoReal.className =
        'status success';

    agregarEvento(
        'Panel conectado al servidor',
        Date.now(),
        'evento-conectado'
    );

    programarActualizacion();
});

// detectar desconexiones
socket.on('disconnect', () => {

    indicadorTiempoReal.textContent =
        'Reconectando...';

    indicadorTiempoReal.className =
        'status warning';

    agregarEvento(
        'Conexion con el servidor interrumpida',
        Date.now(),
        'evento-finalizado'
    );

    verificarConexion();
});

// detectar errores
socket.on('connect_error', () => {

    indicadorTiempoReal.textContent =
        'Tiempo real no disponible';

    indicadorTiempoReal.className =
        'status danger';
});

// recibir eventos de asterisk
socket.on('telephony:event', evento => {

    const descripcion =
        eventosTelefonicos[evento.type];

    if (!descripcion) return;

    agregarEvento(
        descripcion,
        evento.timestamp,
        estilosEventos[evento.type] || ''
    );
});

// recibir cambios en los modulos
socket.on('panel:cambios', datos => {

    const modulos = datos.modulos || [];

    if (
    vistaActual === 'inicio' ||

    modulos.includes(vistaActual) ||

    (
        vistaActual === 'citas' &&
        (
            modulos.includes('pacientes') ||
            modulos.includes('catalogo')
        )
    )
) {

    programarActualizacion();
}

    // actualizar los modulos que hayan cambiado
    if (
        vistaActual === 'inicio' ||
        modulos.includes(vistaActual)
    ) {

        programarActualizacion();
    }
});

// limpiar historial visual
document.getElementById('limpiar-eventos')
    .addEventListener('click', () => {

        listaEventos.textContent =
            'Esperando eventos telefonicos...';

        primerEvento = true;
    });
