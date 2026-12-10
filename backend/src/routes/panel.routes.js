
const express = require('express');
const db = require('../config/database');

function crearRutasPanel(ariRequest) {

    const router = express.Router();

    // consultar historial telefonico
    router.get('/llamadas', async (req, res) => {

        try {

            const [rows] = await db.execute(`
                SELECT *,
                    TIMESTAMPDIFF(
                        SECOND, inicio, fin
                    ) AS duracion
                FROM llamadas
                ORDER BY id_llamada DESC
            `);

            res.json(rows);

        } catch (error) {

            console.error(error.message);

            res.status(500).json({
                error: 'Error consultando llamadas'
            });
        }
    });

    // consultar mensajes de voz
    router.get('/grabaciones', async (req, res) => {

        try {

            const [rows] = await db.execute(`
                SELECT id_llamada, origen,
                    inicio, grabacion
                FROM llamadas
                WHERE grabacion IS NOT NULL
                ORDER BY id_llamada DESC
            `);

            res.json(rows);

        } catch (error) {

            console.error(error.message);

            res.status(500).json({
                error: 'Error consultando grabaciones'
            });
        }
    });

    // reproducir una grabacion
    router.get('/grabaciones/:id/audio',
        async (req, res) => {

        try {

            const [rows] = await db.execute(`
                SELECT grabacion
                FROM llamadas
                WHERE id_llamada = ?
            `, [req.params.id]);

            if (!rows.length || !rows[0].grabacion) {

                return res.status(404).json({
                    error: 'Grabacion no encontrada'
                });
            }

            const nombre = encodeURIComponent(
                rows[0].grabacion
            );

            const respuesta = await ariRequest(
                'GET',
                `/recordings/stored/${nombre}/file`
            );

            const audio = Buffer.from(
                await respuesta.arrayBuffer()
            );

            res.setHeader(
                'Content-Type', 'audio/wav'
            );

            res.setHeader(
                'Cache-Control', 'no-store'
            );

            res.send(audio);

        } catch (error) {

            console.error(error.message);

            res.status(502).json({
                error: 'No se pudo reproducir el audio'
            });
        }
    });

    return router;
}

module.exports = crearRutasPanel;
