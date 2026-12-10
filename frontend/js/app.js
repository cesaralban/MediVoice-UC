
const contenido = document.getElementById('contenido');
const titulo = document.getElementById('titulo');
const buscador = document.getElementById('buscador');
const mensaje = document.getElementById('mensaje');

let vistaActual = 'inicio';
let versionCarga = 0;

const titulos = {

    inicio: 'Panel principal',

    pacientes: 'Pacientes',

    citas: 'Citas medicas',

    catalogo: 'Medicos y especialidades',

    callcenter: 'Call Center',

    llamadas: 'Historial de llamadas',

    grabaciones: 'Mensajes de voz',

    operaciones: 'Historial de operaciones'

};

// consultar nuestra api
async function api(ruta, opciones = {}) {

    const respuesta = await fetch(
        '/api' + ruta, opciones
    );
    if (respuesta.status === 401) {

    window.location.replace('/login.html');

    throw new Error('Sesion expirada');
}     


    const datos = await respuesta.json();

    if (!respuesta.ok) {
        throw new Error(
            datos.error || 'Error de conexion'
        );
    }

    return datos;
}

// crear elementos de forma segura
function elemento(tipo, texto, clase) {

    const nodo = document.createElement(tipo);

    if (texto !== undefined && texto !== null) {
        nodo.textContent = texto;
    }

    if (clase) nodo.className = clase;

    return nodo;
}

// mostrar mensajes
function notificar(texto) {
    mensaje.textContent = texto;
}

// crear indicador de estado
function estado(valor) {

    const colores = {

        confirmada: 'success',
        disponible: 'success',
        atendida: 'success',
        mensaje_voz: 'success',
        activo: 'success',

        pendiente: 'warning',
        ocupado: 'warning',
        en_espera: 'warning',
        marcando: 'warning',
        en_atencion: 'warning',

        cancelada: 'danger',
        abandonada: 'danger',
        error_tecnico: 'danger',
        desconectado: 'danger',
        inactivo: 'danger'

    };

    return elemento(
        'span',
        valor || 'desconocido',
        'badge ' + (colores[valor] || '')
    );
}
// crear panel
function panel(nombre) {

    const caja = elemento('div', null, 'panel');

    caja.append(elemento('h2', nombre));

    contenido.append(caja);

    return caja;
}

// crear tabla reutilizable
function tabla(destino, columnas, filas) {

    const envoltura =
        elemento('div', null, 'table-wrap');

    const t = elemento('table');
    const cabecera = elemento('thead');
    const encabezado = elemento('tr');
    const cuerpo = elemento('tbody');

    columnas.forEach(c => {
        encabezado.append(elemento('th', c));
    });

    cabecera.append(encabezado);

    filas.forEach(fila => {

        const tr = elemento('tr');

        fila.forEach(valor => {

            const td = elemento('td');

            if (valor instanceof Node) {
                td.append(valor);
            } else {
                td.textContent = valor ?? '-';
            }

            tr.append(td);
        });

        cuerpo.append(tr);
    });

    if (!filas.length) {

        const tr = elemento('tr');

        const td = elemento(
            'td', 'No hay registros disponibles'
        );

        td.colSpan = columnas.length;

        tr.append(td);
        cuerpo.append(tr);
    }

    t.append(cabecera, cuerpo);
    envoltura.append(t);
    destino.append(envoltura);
}

// mostrar tarjetas estadisticas
function metricas(datos) {

    const contenedor =
        elemento('div', null, 'metrics');

    datos.forEach(([nombre, valor]) => {

        const caja =
            elemento('div', null, 'metric');

        caja.append(
            elemento('p', nombre),
            elemento('strong', valor)
        );

        contenedor.append(caja);
    });

    contenido.append(contenedor);
}

// verificar conexion
async function verificarConexion() {

    const indicador =
        document.getElementById('conexion');

    try {

        const datos = await api('/status');

        const conectado =
            datos.asterisk === 'connected';

        indicador.textContent = conectado
            ? 'Sistema en linea'
            : 'ARI desconectado';

        indicador.className = conectado
            ? 'status success'
            : 'status warning';

    } catch (error) {

        indicador.textContent = 'Sin conexion';
        indicador.className = 'status danger';
    }
}

// modificar una cita
async function cambiarCita(cita, nuevoEstado) {

    const pregunta =
        `¿Desea cambiar la cita ${cita.id_cita} ` +
        `a ${nuevoEstado}?`;

    if (!window.confirm(pregunta)) return;

    try {

        const resultado = await api(
            `/citas/${cita.id_cita}/estado`,
            {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    documento: cita.documento,
                    estado: nuevoEstado
                })
            }
        );

        await cargarVista();

        notificar(resultado.mensaje);

    } catch (error) {

        notificar(error.message);
    }
}

// crear botones de gestion
function accionesCita(cita) {

    const caja = elemento('div');

    const confirmar = elemento(
        'button', 'Confirmar', 'action'
    );

    const cancelar = elemento(
        'button', 'Cancelar', 'action cancelar'
    );

    confirmar.disabled =
        cita.estado !== 'pendiente';

    cancelar.disabled =
        ['cancelada', 'atendida'].includes(cita.estado);

    confirmar.onclick = () =>
        cambiarCita(cita, 'confirmada');

    cancelar.onclick = () =>
        cambiarCita(cita, 'cancelada');

    caja.append(confirmar, cancelar);

    return caja;
}

// mostrar agentes
function mostrarAgentes(datos) {

    tabla(
        panel('Agentes del Call Center'),
        ['Extension', 'Departamento', 'Estado'],
        datos.agentes.map(a => [
            a.extension,
            a.nombre,
            estado(a.estado)
        ])
    );
}

// cargar informacion de cada modulo
async function cargarVista() {

    const carga = ++versionCarga;
    const vista = vistaActual;

    titulo.textContent = titulos[vista];
    contenido.textContent = 'Cargando...';

    verificarConexion();

    try {

        let datos;

        if (vista === 'inicio') {

            datos = await Promise.all([
                api('/pacientes'),
                api('/citas'),
                api('/callcenter'),
                api('/llamadas')
            ]);

        } else if (vista === 'citas') {

    const [citas, pacientes, catalogo] =
        await Promise.all([
            api('/citas'),
            api('/pacientes'),
            api('/catalogo')
        ]);

    datos = {
        citas,
        pacientes,
        catalogo
    };

} else {

    datos = await api('/' + vista);
}

        // evitar resultados de una vista anterior
        if (carga !== versionCarga) return;

        contenido.replaceChildren();

        switch (vista) {

            case 'inicio': {

                const [
                    pacientes, citas, cc, llamadas
                ] = datos;

                metricas([
                    ['Pacientes', pacientes.length],
                    ['Citas medicas', citas.length],
                    ['Agentes disponibles',
                        cc.agentes.filter(
                            a => a.estado === 'disponible'
                        ).length],
                    ['Llamadas en espera', cc.esperando],
                    ['Llamadas registradas', llamadas.length]
                ]);

                tabla(
                    panel('Estado de las citas'),
                    ['Estado', 'Cantidad'],
                    ['pendiente', 'confirmada',
                     'cancelada', 'atendida'].map(e => [
                        estado(e),
                        citas.filter(c => c.estado === e).length
                    ])
                );

                mostrarAgentes(cc);

                break;
            }

            case 'pacientes':

    		mostrarPacientes(datos);

    		break;

            case 'citas':

    mostrarAgenda(datos);

    break;

case 'catalogo':

    mostrarCatalogo(datos);

    break;

            case 'callcenter':

                metricas([
                    ['En espera', datos.esperando],
                    ['Marcando', datos.marcando],
                    ['En atencion', datos.en_atencion],
                    ['En buzon', datos.en_buzon || 0]
                ]);

                mostrarAgentes(datos);

                break;

            case 'llamadas':

                tabla(
                    panel('Registro de comunicaciones'),
                    ['ID', 'Origen', 'Destino',
                     'Inicio', 'Fin', 'Segundos',
                     'Resultado'],
                    datos.map(l => [
                        l.id_llamada,
                        l.origen,
                        l.destino,
                        l.inicio,
                        l.fin,
                        l.duracion,
                        estado(l.resultado)
                    ])
                );

                break;

            case 'grabaciones':

                tabla(
                    panel('Buzon de voz'),
                    ['ID', 'Origen', 'Fecha', 'Mensaje'],
                    datos.map(g => {

                        const audio =
                            document.createElement('audio');

                        audio.controls = true;
                        audio.preload = 'none';

                        audio.src =
                            `/api/grabaciones/${g.id_llamada}/audio`;

                        audio.onerror = () => notificar(
                            'No se pudo cargar la grabacion'
                        );

                        return [
                            g.id_llamada,
                            g.origen,
                            g.inicio,
                            audio
                        ];
                    })
                );

                break;

            case 'operaciones':

                tabla(
                    panel('Auditoria del sistema'),
                    ['ID', 'Cita', 'Accion',
                     'Descripcion', 'Fecha'],
                    datos.map(o => [
                        o.id_operacion,
                        o.id_cita,
                        o.accion,
                        o.descripcion,
                        o.fecha_registro
                    ])
                );

                break;
        }
         if (vista === 'inicio') {

    mostrarEstadisticas(
        datos[1],
        datos[3]
    );

    mostrarEncuestas();
}
        filtrar();

    } catch (error) {

        if (carga !== versionCarga) return;

        contenido.textContent =
            'Error: ' + error.message;
    }
}

// filtrar registros de las tablas
function filtrar() {

    const texto =
        buscador.value.toLowerCase();

    document.querySelectorAll(
        '#contenido tbody tr'
    ).forEach(fila => {

        fila.hidden =
            !fila.textContent.toLowerCase()
                .includes(texto);
    });
}

// navegacion del panel
document.querySelectorAll('button.nav').forEach(boton => {

    boton.addEventListener('click', () => {

        document.querySelectorAll('.nav').forEach(b => {
            b.classList.remove('active');
        });

        boton.classList.add('active');

        vistaActual = boton.dataset.view;

        buscador.value = '';
        mensaje.textContent = '';

        cargarVista();
    });
});

buscador.addEventListener('input', filtrar);

document.getElementById('actualizar')
    .addEventListener('click', cargarVista);

// iniciar plataforma
cargarVista();
