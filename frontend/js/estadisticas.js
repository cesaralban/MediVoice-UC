
// calcular fecha local
function fechaEstadistica(fecha) {

    return [
        fecha.getFullYear(),
        String(fecha.getMonth() + 1).padStart(2, '0'),
        String(fecha.getDate()).padStart(2, '0')
    ].join('-');
}

// convertir segundos a minutos y segundos
function formatoDuracion(segundos) {

    const total = Math.round(segundos);

    const minutos = Math.floor(total / 60);

    const resto = total % 60;

    return `${minutos}m ${resto}s`;
}

// crear tarjetas de indicadores
function tarjetasEstadisticas(destino, datos) {

    const grid = elemento(
        'div', null, 'stats-grid'
    );

    datos.forEach(dato => {

        const tarjeta = elemento(
            'div', null, 'stats-card'
        );

        tarjeta.append(

            elemento(
                'span', dato.titulo, 'stats-label'
            ),

            elemento(
                'strong', dato.valor, 'stats-value'
            )
        );

        grid.append(tarjeta);
    });

    destino.append(grid);
}

// grafica circular de citas
function graficaCitas(destino, citas) {

    const estados = [

        {
            nombre: 'Confirmadas',
            estado: 'confirmada',
            color: '#14b8a6'
        },

        {
            nombre: 'Pendientes',
            estado: 'pendiente',
            color: '#eab308'
        },

        {
            nombre: 'Canceladas',
            estado: 'cancelada',
            color: '#ef4444'
        },

        {
            nombre: 'Atendidas',
            estado: 'atendida',
            color: '#3b82f6'
        }
    ];

    estados.forEach(e => {

        e.total = citas.filter(
            c => c.estado === e.estado
        ).length;
    });

    const total = citas.length;

    let acumulado = 0;

    const segmentos = [];

    estados.forEach(e => {

        if (!total || !e.total) return;

        const porcentaje = e.total / total * 100;

        segmentos.push(
            `${e.color} ${acumulado}% ${acumulado + porcentaje}%`
        );

        acumulado += porcentaje;
    });

    const contenedor = elemento(
        'div', null, 'donut-container'
    );

    const circulo = elemento(
        'div', null, 'donut-chart'
    );

    if (segmentos.length) {

        circulo.style.background =
            `conic-gradient(${segmentos.join(',')})`;
    }

    const centro = elemento(
        'div', null, 'donut-center'
    );

    centro.append(

        elemento('strong', total),

        elemento('span', 'Citas')
    );

    circulo.append(centro);

    const leyenda = elemento(
        'div', null, 'chart-legend'
    );

    estados.forEach(e => {

        const fila = elemento(
            'div', null, 'legend-row'
        );

        const color = elemento(
            'span', null, 'legend-color'
        );

        color.style.background = e.color;

        const porcentaje = total
            ? (e.total / total * 100).toFixed(1)
            : '0.0';

        fila.append(

            color,

            elemento('span', e.nombre),

            elemento(
                'strong',
                `${e.total} (${porcentaje}%)`
            )
        );

        leyenda.append(fila);
    });

    contenedor.append(circulo, leyenda);

    destino.append(contenedor);
}

// grafica de llamadas de los ultimos siete dias
function graficaLlamadas(destino, llamadas) {

    const dias = [];

    for (let i = 6; i >= 0; i--) {

        const fecha = new Date();

        fecha.setDate(fecha.getDate() - i);

        const clave = fechaEstadistica(fecha);

        const registros = llamadas.filter(l =>

            String(l.inicio || '').slice(0, 10) === clave
        );

        dias.push({

            nombre: fecha.toLocaleDateString(
                'es-CO',
                {
                    weekday: 'short',
                    day: 'numeric'
                }
            ),

            total: registros.length,

            atendidas: registros.filter(
                l => l.resultado === 'atendida'
            ).length
        });
    }

    const maximo = Math.max(
        1,
        ...dias.map(d => d.total)
    );

    const grafica = elemento(
        'div', null, 'weekly-chart'
    );

    dias.forEach(dia => {

        const columna = elemento(
            'div', null, 'chart-column'
        );

        const barras = elemento(
            'div', null, 'chart-bars'
        );

        const total = elemento(
            'div', null, 'chart-bar bar-total'
        );

        total.style.height =
            `${dia.total / maximo * 100}%`;

        total.title =
            `${dia.total} llamadas registradas`;

        if (dia.total > 0) {

            total.append(
                elemento('span', dia.total)
            );
        }

        const atendidas = elemento(
            'div', null, 'chart-bar bar-answered'
        );

        atendidas.style.height =
            `${dia.atendidas / maximo * 100}%`;

        atendidas.title =
            `${dia.atendidas} llamadas atendidas`;

        if (dia.atendidas > 0) {

            atendidas.append(
                elemento('span', dia.atendidas)
            );
        }

        barras.append(total, atendidas);

        columna.append(

            barras,

            elemento(
                'small', dia.nombre, 'chart-day'
            )
        );

        grafica.append(columna);
    });

    destino.append(grafica);

    const leyenda = elemento(
        'div', null, 'weekly-legend'
    );

    [
        {
            nombre: 'Registradas',
            color: '#0891b2'
        },
        {
            nombre: 'Atendidas',
            color: '#14b8a6'
        }
    ].forEach(dato => {

        const grupo = elemento('span');

        const color = elemento(
            'span', null, 'legend-color'
        );

        color.style.background = dato.color;

        grupo.append(
            color,
            document.createTextNode(dato.nombre)
        );

        leyenda.append(grupo);
    });

    destino.append(leyenda);
}

// grafica de citas por especialidad
function graficaEspecialidades(destino, citas) {

    const conteo = new Map();

    citas.forEach(cita => {

        const nombre =
            cita.especialidad || 'Sin especialidad';

        conteo.set(
            nombre,
            (conteo.get(nombre) || 0) + 1
        );
    });

    const registros = [...conteo.entries()]
        .sort((a, b) => b[1] - a[1]);

    if (!registros.length) {

        destino.append(
            elemento('p', 'No hay citas registradas')
        );

        return;
    }

    const maximo = Math.max(
        ...registros.map(r => r[1])
    );

    registros.forEach(([nombre, total]) => {

        const fila = elemento(
            'div', null, 'horizontal-chart-row'
        );

        const cabecera = elemento(
            'div', null, 'horizontal-chart-label'
        );

        cabecera.append(

            elemento('span', nombre),

            elemento('strong', total)
        );

        const fondo = elemento(
            'div', null, 'horizontal-chart-track'
        );

        const barra = elemento(
            'div', null, 'horizontal-chart-fill'
        );

        barra.style.width =
            `${total / maximo * 100}%`;

        fondo.append(barra);

        fila.append(cabecera, fondo);

        destino.append(fila);
    });
}

// modulo principal de estadisticas
function mostrarEstadisticas(citas, llamadas) {

    const atendidas = llamadas.filter(
        l => l.resultado === 'atendida'
    );

    const abandonadas = llamadas.filter(
        l => l.resultado === 'abandonada'
    );

    const finalizadas = llamadas.filter(
        l => Boolean(l.fin)
    );

    const atendidasFinalizadas =
        finalizadas.filter(
            l => l.resultado === 'atendida'
        );

    const porcentaje = finalizadas.length

        ? (
            atendidasFinalizadas.length /
            finalizadas.length * 100
        ).toFixed(1) + '%'

        : 'Sin datos';

    const duraciones = atendidasFinalizadas

        .filter(l => l.duracion != null)

        .map(l => Number(l.duracion))

        .filter(n => Number.isFinite(n) && n >= 0);

    const promedio = duraciones.length

        ? formatoDuracion(
            duraciones.reduce(
                (suma, n) => suma + n, 0
            ) / duraciones.length
        )

        : 'Sin datos';

    const caja = panel('Estadisticas de comunicaciones');

    tarjetasEstadisticas(caja, [

        {
            titulo: 'Llamadas registradas',
            valor: llamadas.length
        },

        {
            titulo: 'Llamadas atendidas',
            valor: atendidas.length
        },

        {
            titulo: 'Llamadas abandonadas',
            valor: abandonadas.length
        },

        {
            titulo: 'Tasa de atencion',
            valor: porcentaje
        },

        {
            titulo: 'Duracion promedio',
            valor: promedio
        }
    ]);

    caja.append(

        elemento(
            'p',
            'Estadisticas del historial de Call Center. ' +
            'La duracion incluye el tiempo de espera.',
            'stats-note'
        )
    );

    const semanal = panel(
        'Actividad telefonica - ultimos 7 dias'
    );

    graficaLlamadas(semanal, llamadas);

    const distribucion = panel(
        'Distribucion de citas medicas'
    );

    graficaCitas(distribucion, citas);

    const especialidades = panel(
        'Citas por especialidad'
    );

    graficaEspecialidades(
        especialidades,
        citas
    );
}
