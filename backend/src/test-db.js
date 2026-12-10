
const db = require('./config/database');

async function probarConexion() {
    try {
        console.log('Conectando con MySQL...');

        const [pacientes] = await db.execute(
            'SELECT * FROM pacientes'
        );

        const [citas] = await db.execute(
            'SELECT * FROM citas'
        );

        console.log('Conexion exitosa con MySQL');

        console.log('\nPACIENTES REGISTRADOS');
        console.table(pacientes);

        console.log('\nCITAS REGISTRADAS');
        console.table(citas);

        console.log('\nTotal pacientes:', pacientes.length);
        console.log('Total citas:', citas.length);

    } catch (error) {
        console.error('Error:', error.message);
        process.exitCode = 1;
    } finally {
        await db.end();
    }
}

probarConexion();
