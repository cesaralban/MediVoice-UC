

require('dotenv').config();

const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');

// clave publica del servidor mysql
const publicKey = fs.readFileSync(
    path.join(__dirname, 'mysql-public-key.pem'),
    'utf8'
);

// configuracion de la base de datos
const pool = mysql.createPool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,

    serverPublicKey: publicKey,

    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    dateStrings: true
});

module.exports = pool;

