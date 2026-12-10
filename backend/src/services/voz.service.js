
const { execFile } = require('child_process');
const { promisify } = require('util');
const fs = require('fs/promises');
const path = require('path');

const ejecutar = promisify(execFile);

const carpetaAudios =
    '/var/lib/asterisk/sounds/medivoice';

// convertir texto en audio telefonico
async function generarAudio(texto, id) {

    const temporal = path.join(
        carpetaAudios, `${id}-temp.wav`
    );

    const destino = path.join(
        carpetaAudios, `${id}.wav`
    );

    try {
        await ejecutar('/bin/bash', ['/home/vagrant/medivoice/tts/voz.sh',
            '-v', 'es',
            '-s', '145',
            '-w', temporal,
            texto
        ]);

        await ejecutar('sox', [
            temporal,
            '-r', '8000',
            '-c', '1',
            '-b', '16',
            destino
        ]);

        await fs.chmod(destino, 0o644);

        return `sound:medivoice/${id}`;

    } catch (error) {
        await eliminarAudio(id);
        throw error;

    } finally {
        await fs.rm(temporal, { force: true });
    }
}

// eliminar audios temporales
async function eliminarAudio(id) {
    const archivo = path.join(
        carpetaAudios, `${id}.wav`
    );

    await fs.rm(archivo, { force: true });
}

module.exports = {
    generarAudio,
    eliminarAudio
};
