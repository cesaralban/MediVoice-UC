
const crypto = require('crypto');
const { promisify } = require('util');

const scrypt = promisify(crypto.scrypt);

const opciones = {
    N: 65536,
    r: 8,
    p: 1,
    maxmem: 128 * 1024 * 1024
};

// generar hash de contraseña
async function generarHash(password) {

    const salt = crypto.randomBytes(16).toString('hex');

    const hash = await scrypt(
        password, salt, 64, opciones
    );

    return salt + ':' + hash.toString('hex');
}

// verificar contraseña
async function verificarHash(password, almacenado) {

    const existe = typeof almacenado === 'string';

    const [salt, hash] = (
        almacenado ||
        '0'.repeat(32) + ':' + '0'.repeat(128)
    ).split(':');

    const original = Buffer.from(hash, 'hex');

    const calculado = await scrypt(
        password, salt, 64, opciones
    );

    if (original.length !== calculado.length) {
        return false;
    }

    const coincide = crypto.timingSafeEqual(
        original, calculado
    );

    return existe && coincide;
}

module.exports = {
    generarHash,
    verificarHash
};
