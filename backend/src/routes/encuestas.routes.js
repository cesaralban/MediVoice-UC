
const express = require('express');

const db = require('../config/database');

const router = express.Router();

// consultar estadisticas de satisfaccion
router.get('/encuestas', async (req, res) => {

    try {

        const [rows] = await db.execute(`

            SELECT
                calificacion,
                COUNT(*) AS total

            FROM encuestas

            GROUP BY calificacion

            ORDER BY calificacion DESC
        `);

        const distribucion = [5, 4, 3, 2, 1]
            .map(numero => ({

                calificacion: numero,

                total: Number(
                    rows.find(r =>
                        Number(r.calificacion) === numero
                    )?.total || 0
                )
            }));

        const total = distribucion.reduce(

            (suma, r) => suma + r.total,

            0
        );

        const puntos = distribucion.reduce(

            (suma, r) =>
                suma + r.calificacion * r.total,

            0
        );

        const satisfechos = distribucion

            .filter(r => r.calificacion >= 4)

            .reduce(
                (suma, r) => suma + r.total, 0
            );

        res.json({

            total,

            promedio: total
                ? puntos / total
                : null,

            satisfaccion: total
                ? satisfechos / total * 100
                : null,

            distribucion
        });

    } catch (error) {

        console.error(error.message);

        res.status(500).json({

            error: 'Error consultando encuestas'
        });
    }
});

module.exports = router;
