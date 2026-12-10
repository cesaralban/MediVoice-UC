
const db = require('./config/database');

const {
    generarHash
} = require('./services/password.service');

async function crearUsuario() {

    try {

        const [, , usuario, nombre, rol] = process.argv;

        const password = process.env.MV_PASSWORD;

        if (!usuario ||
            !/^[a-zA-Z0-9_]{3,50}$/.test(usuario)) {

            throw new Error('Usuario invalido');
        }

        if (!nombre || nombre.length > 100) {

            throw new Error('Nombre invalido');
        }

        if (!['administrador', 'asesor'].includes(rol)) {

            throw new Error('Rol invalido');
        }

        if (!password || password.length < 12 ||
            password.length > 128) {

            throw new Error(
                'La contrasena debe tener entre 12 y 128 caracteres'
            );
        }

        const hash = await generarHash(password);

        await db.execute(`
            INSERT INTO usuarios
            (nombre, usuario, password_hash, rol)
            VALUES (?, ?, ?, ?)
        `, [
            nombre,
            usuario.toLowerCase(),
            hash,
            rol
        ]);

        console.log('Usuario creado correctamente');
        console.log('Usuario:', usuario);
        console.log('Nombre:', nombre);
        console.log('Rol:', rol);

    } catch (error) {

        console.error('Error:', error.message);

        process.exitCode = 1;

    } finally {

        await db.end();
    }
}

crearUsuario();
