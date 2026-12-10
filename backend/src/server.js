
require('dotenv').config();

const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const WebSocket = require('ws');

const configurarSeguridad = require('./services/auth.service');
const citasRoutes = require('./routes/citas.routes');
const pacientesRoutes = require('./routes/pacientes.routes');
const agendaRoutes = require('./routes/agenda.routes');
const crearIVR = require('./telephony/ivr');
const encuestasRoutes = require('./routes/encuestas.routes');
const crearEncuesta = require('./telephony/encuesta');
const iniciarTiempoReal = require('./services/realtime.service');
const crearCallCenter = require('./telephony/callcenter');

const app = express();

app.use(express.json({ limit: '16kb' }));

const server = http.createServer(app);
const io = new Server(server);

// proteger la plataforma
configurarSeguridad(app, io);

// habilitar las rutas protegidas
app.use('/api', citasRoutes);

app.use('/api', pacientesRoutes);
app.use('/api', agendaRoutes);
app.use('/api', encuestasRoutes);
const PORT = process.env.PORT || 3000;

let ariConnected = false;

const auth = Buffer.from(
    `${process.env.ARI_USER}:${process.env.ARI_PASSWORD}`
).toString('base64');

// ejecutar operaciones sobre asterisk
async function ariRequest(method, path) {

    const response = await fetch(
        `${process.env.ARI_URL}${path}`,
        {
            method,
            headers: {
                Authorization: `Basic ${auth}`
            }
        }
    );

    if (!response.ok) {

        const detalle = await response.text();

        throw new Error(
            `ARI: ${response.status} ${detalle}`
        );
    }

    return response;
}

// inicializar nuestro ivr
const callCenter = crearCallCenter(
    ariRequest,
    () => ariConnected
);
const encuesta = crearEncuesta(ariRequest);
const manejarIVR = crearIVR(
    ariRequest,
    callCenter
);

// iniciar supervision en tiempo real
iniciarTiempoReal(
    io,
    callCenter,
    () => ariConnected
);

// conectar con eventos de asterisk
const ariUrl = new URL(
    process.env.ARI_URL + '/events'
);

ariUrl.protocol = 'ws:';

ariUrl.searchParams.set(
    'app', process.env.ARI_APP
);

ariUrl.searchParams.set(
    'api_key',
    `${process.env.ARI_USER}:${process.env.ARI_PASSWORD}`
);

const ari = new WebSocket(ariUrl);

ari.on('open', () => {

    ariConnected = true;

    console.log(
        'ARI conectado correctamente'
    );
});

ari.on('close', () => {

    ariConnected = false;

    console.log('ARI desconectado');
});

ari.on('error', (error) => {

    console.error(
        'Error ARI:', error.message
    );
});

// recibir y distribuir eventos
ari.on('message', async (data) => {

    try {

        const event = JSON.parse(
            data.toString()
        );

        console.log('Evento:', event.type);

        // publicar eventos para la futura interfaz
        io.emit('telephony:event', {
            type: event.type,
            timestamp: event.timestamp
        });

        // entregar el control al ivr propio
        // procesar primero las encuestas
const encuestaProcesada =
    await encuesta.manejarEvento(event);

if (encuestaProcesada) return;

// conservar call center e ivr
const procesado =
    await callCenter.manejarEvento(event);

if (!procesado) {

    await manejarIVR(event);
}

    } catch (error) {

        console.error(error.message);
    }
});

// verificar estado del sistema
app.get('/api/status', (req, res) => {

    res.json({
        system: 'MediVoice UC',
        backend: 'online',
        asterisk: ariConnected
            ? 'connected'
            : 'disconnected',
        ivr: ariConnected
            ? 'enabled'
            : 'unavailable'
    });
});

// consultar estado del call center
app.get('/api/callcenter', (req, res) => {

    res.json(callCenter.obtenerEstado());

});

// rutas del panel administrativo
const crearRutasPanel = require('./routes/panel.routes');

app.use('/api', crearRutasPanel(ariRequest));

// publicar la interfaz web
const path = require('path');

app.use(express.static(
    path.resolve(__dirname, '../../frontend')
));

// iniciar servidor
server.listen(PORT, '127.0.0.1', () => {

    console.log('==============================');
    console.log(' MEDIVOICE UC - BACKEND');
    console.log('==============================');
    console.log(`Puerto: ${PORT}`);
    console.log('IVR MediVoice iniciado');
    console.log('Call Center MediVoice iniciado');
});
