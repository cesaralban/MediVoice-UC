
// mostrar estadisticas de satisfaccion
async function mostrarEncuestas() {

    const caja = panel(
        'Satisfaccion de los pacientes'
    );

    try {

        const datos = await api('/encuestas');

        if (!caja.isConnected) return;

        tarjetasEstadisticas(caja, [

            {
                titulo: 'Encuestas realizadas',
                valor: datos.total
            },

            {
                titulo: 'Calificacion promedio',

                valor: datos.promedio === null
                    ? 'Sin datos'
                    : datos.promedio.toFixed(1) + '/5'
            },

            {
                titulo: 'Pacientes satisfechos',

                valor: datos.satisfaccion === null
                    ? 'Sin datos'
                    : datos.satisfaccion.toFixed(1) + '%'
            }
        ]);

        const nombres = {

            5: 'Muy satisfecho',

            4: 'Satisfecho',

            3: 'Regular',

            2: 'Insatisfecho',

            1: 'Muy insatisfecho'
        };

        const colores = {

            5: '#14b8a6',

            4: '#22c55e',

            3: '#eab308',

            2: '#f97316',

            1: '#ef4444'
        };

        datos.distribucion.forEach(registro => {

            const numero = registro.calificacion;

            const porcentaje = datos.total

                ? registro.total / datos.total * 100

                : 0;

            const fila = elemento(

                'div',
                null,
                'horizontal-chart-row'
            );

            const cabecera = elemento(

                'div',
                null,
                'horizontal-chart-label'
            );

            cabecera.append(

                elemento(
                    'span',
                    numero + ' ★ - ' + nombres[numero]
                ),

                elemento(
                    'strong',
                    registro.total +
                    ' (' + porcentaje.toFixed(1) + '%)'
                )
            );

            const fondo = elemento(

                'div',
                null,
                'horizontal-chart-track'
            );

            const barra = elemento(

                'div',
                null,
                'horizontal-chart-fill'
            );

            barra.style.width = porcentaje + '%';

            barra.style.background =
                colores[numero];

            fondo.append(barra);

            fila.append(cabecera, fondo);

            caja.append(fila);
        });

        caja.append(

            elemento(
                'p',
                'Califica la atencion llamando a la extension 9001.',
                'stats-note'
            )
        );

    } catch (error) {

        caja.append(

            elemento(
                'p',
                'Error: ' + error.message,
                'form-error'
            )
        );
    }
}
