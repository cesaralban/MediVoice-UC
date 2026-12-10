
const session = require('express-session');
const { rateLimit } = require('express-rate-limit');

const db = require('../config/database');

const {
    verificarHash
} = require('./password.service');

function configurarSeguridad(app, io) {

    const DURACION = 8 * 60 * 60 * 1000;

    if (!process.env.SESSION_SECRET) {

        throw new Error('Falta SESSION_SECRET');
    }

    const hostsPermitidos = new Set([
        'localhost:8080',
        '127.0.0.1:8080',
        'localhost:3000',
        '127.0.0.1:3000'
    ]);

    function origenPermitido(req) {

        const host = req.headers.host;

        const origen = req.headers.origin;

        if (!hostsPermitidos.has(host)) {
            return false;
        }

        return !origen ||
            origen === `http://${host}`;
    }

    // sesiones del servidor
    const middlewareSesion = session({

        name: 'medivoice.sid',

        secret: process.env.SESSION_SECRET,

        resave: false,

        saveUninitialized: false,

        cookie: {

            httpOnly: true,

            sameSite: 'strict',

            secure: false,

            maxAge: DURACION
        }
    });

    function sesionValida(datos) {

        return Boolean(
            datos?.usuario &&
            datos.expira > Date.now()
        );
    }

    // restringir acceso al entorno local
    app.use((req, res, next) => {

        if (!origenPermitido(req)) {

            return res.status(403).json({
                error: 'Origen no permitido'
            });
        }

        res.setHeader(
            'Cache-Control', 'no-store'
        );

        next();
    });

    app.use(middlewareSesion);

    // limitar intentos de acceso
    const limiteLogin = rateLimit({

        windowMs: 5 * 60 * 1000,

        limit: 10,

        skipSuccessfulRequests: true,

        message: {
            error: 'Demasiados intentos. Intente mas tarde.'
        }
    });

    // iniciar sesion
    app.post('/api/auth/login',
        limiteLogin,
        async (req, res) => {

        try {

            const { usuario, password } = req.body || {};

            if (typeof usuario !== 'string' ||
                typeof password !== 'string' ||
                usuario.length > 50 ||
                password.length > 128) {

                return res.status(400).json({
                    error: 'Datos invalidos'
                });
            }

            const [rows] = await db.execute(`
                SELECT *
                FROM usuarios
                WHERE usuario = ?
                AND activo = 1
            `, [usuario.trim().toLowerCase()]);

            const cuenta = rows[0];

            const valida = await verificarHash(
                password,
                cuenta?.password_hash
            );

            if (!cuenta || !valida) {

                return res.status(401).json({
                    error: 'Usuario o contrasena incorrectos'
                });
            }

            const anterior = req.sessionID;

            await new Promise((resolve, reject) => {

                req.session.regenerate(error => {

                    if (error) reject(error);
                    else resolve();
                });
            });

            io.in(anterior).disconnectSockets(true);

            req.session.usuario = {

                id: cuenta.id_usuario,

                nombre: cuenta.nombre,

                usuario: cuenta.usuario,

                rol: cuenta.rol
            };

            req.session.expira =
                Date.now() + DURACION;

            await new Promise((resolve, reject) => {

                req.session.save(error => {

                    if (error) reject(error);
                    else resolve();
                });
            });

            res.json({

                mensaje: 'Sesion iniciada',

                usuario: req.session.usuario
            });

        } catch (error) {

            console.error(error.message);

            res.status(500).json({
                error: 'Error iniciando sesion'
            });
        }
    });

    // consultar usuario conectado
    app.get('/api/auth/me', (req, res) => {

        if (!sesionValida(req.session)) {

            return res.status(401).json({
                error: 'Sesion no iniciada'
            });
        }

        res.json({
            ...req.session.usuario,
            expira: req.session.expira
        });
    });

    // cerrar sesion
    app.post('/api/auth/logout', (req, res) => {

        const id = req.sessionID;

        req.session.destroy(error => {

            if (error) {

                return res.status(500).json({
                    error: 'Error cerrando sesion'
                });
            }

            io.in(id).disconnectSockets(true);

            res.clearCookie('medivoice.sid', {
                path: '/'
            });

            res.json({
                mensaje: 'Sesion finalizada'
            });
        });
    });

    // proteger las api y las paginas privadas
    app.use((req, res, next) => {

        const publicas = [
            '/login.html',
            '/css/styles.css',
            '/css/login.css',
            '/js/login.js'
        ];

        if (publicas.includes(req.path)) {
            return next();
        }

        if (!sesionValida(req.session)) {

            if (req.path.startsWith('/api/')) {

                return res.status(401).json({
                    error: 'Debe iniciar sesion'
                });
            }

            return res.redirect('/login.html');
        }

        next();
    });

    // autorizar exclusivamente al administrador
    app.use('/api/operaciones', (req, res, next) => {

        if (req.session.usuario.rol !==
            'administrador') {

            return res.status(403).json({
                error: 'Permisos insuficientes'
            });
        }

        next();
    });

    // compartir sesiones con socket.io
    io.engine.use((req, res, next) => {

        if (!origenPermitido(req)) {

            return next(new Error(
                'Origen no permitido'
            ));
        }

        middlewareSesion(req, res, next);
    });

    // impedir conexiones sin autenticacion
    io.use((socket, next) => {

        if (!sesionValida(socket.request.session)) {

            return next(new Error(
                'Sesion no autorizada'
            ));
        }

        next();
    });

    io.on('connection', socket => {

        socket.join(socket.request.sessionID);

        const restante =
            socket.request.session.expira - Date.now();

        const timer = setTimeout(() => {

            socket.disconnect(true);

        }, Math.max(0, restante));

        socket.on('disconnect', () => {

            clearTimeout(timer);
        });
    });
}

module.exports = configurarSeguridad;
