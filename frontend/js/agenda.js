
// crear formularios reutilizables
function crearFormularioAgenda(caja, titulo, campos) {

    const form = elemento('form', null, 'medical-form');

    form.hidden = true;

    const encabezado = elemento('h3', titulo);

    const grid = elemento('div', null, 'form-grid');

    const entradas = {};

    campos.forEach(campo => {

        const grupo = elemento('div', null, 'form-field');

        const label = elemento('label', campo.label);

        const input = document.createElement(
            campo.tipo === 'select' ? 'select' : 'input'
        );

        input.id = titulo.replace(/\s/g, '-') + '-' + campo.id;

        label.htmlFor = input.id;

        if (campo.tipo !== 'select') {

            input.type = campo.tipo || 'text';

            if (campo.maximo) {
                input.maxLength = campo.maximo;
            }
        }

        input.required = campo.requerido !== false;

        if (campo.tipo === 'select') {

            llenarSelector(input, campo.opciones || []);
        }

        entradas[campo.id] = input;

        grupo.append(label, input);

        grid.append(grupo);
    });

    const aviso = elemento('p', '', 'form-error');

    const acciones = elemento('div', null, 'form-actions');

    const cancelar = elemento(
        'button', 'Cancelar', 'secondary-button'
    );

    cancelar.type = 'button';

    const guardar = elemento(
        'button', 'Guardar', 'primary'
    );

    guardar.type = 'submit';

    acciones.append(cancelar, guardar);

    form.append(encabezado, grid, aviso, acciones);

    caja.append(form);

    cancelar.onclick = () => {

        form.hidden = true;

        cargarVista();
    };

    return {
        form, encabezado, entradas,
        aviso, guardar, cancelar
    };
}

// cargar opciones en listas desplegables
function llenarSelector(select, opciones) {

    select.replaceChildren();

    const inicial = new Option('Seleccione...', '');

    select.append(inicial);

    opciones.forEach(opcion => {

        select.append(
            new Option(opcion.label, opcion.value)
        );
    });
}

// enviar formulario al backend
async function guardarAgenda(ui, ruta, metodo, datos) {

    ui.aviso.textContent = '';

    ui.guardar.disabled = true;

    ui.cancelar.disabled = true;

    try {

        const resultado = await api(ruta, {

            method: metodo,

            headers: {
                'Content-Type': 'application/json'
            },

            body: JSON.stringify(datos)
        });

        if (ui.form.isConnected) {

            ui.form.hidden = true;

            await cargarVista();

            notificar(resultado.mensaje);
        }

    } catch (error) {

        ui.aviso.textContent = error.message;

    } finally {

        ui.guardar.disabled = false;

        ui.cancelar.disabled = false;
    }
}

// mostrar catalogo medico
function mostrarCatalogo(datos) {

    // especialidades
    const especialidades = panel('Especialidades medicas');

    if (datos.puedeEditar) {

        const nuevo = elemento(
            'button', '+ Nueva especialidad', 'primary'
        );

        especialidades.append(nuevo);

        const ui = crearFormularioAgenda(
            especialidades,
            'Registrar especialidad',
            [
                {
                    id: 'nombre',
                    label: 'Nombre',
                    maximo: 100
                },
                {
                    id: 'descripcion',
                    label: 'Descripcion',
                    maximo: 255,
                    requerido: false
                }
            ]
        );

        let id = null;

        function abrir(especialidad = null) {

            if (ui.guardar.disabled) return;

            id = especialidad?.id_especialidad ?? null;

            ui.form.reset();

            ui.aviso.textContent = '';

            ui.encabezado.textContent = id
                ? 'Editar especialidad'
                : 'Registrar especialidad';

            ui.entradas.nombre.value =
                especialidad?.nombre ?? '';

            ui.entradas.descripcion.value =
                especialidad?.descripcion ?? '';

            ui.form.hidden = false;

            ui.entradas.nombre.focus();
        }

        nuevo.onclick = () => abrir();

        ui.form.onsubmit = evento => {

            evento.preventDefault();

            guardarAgenda(
                ui,
                id ? `/especialidades/${id}` : '/especialidades',
                id ? 'PUT' : 'POST',
                {
                    nombre: ui.entradas.nombre.value,
                    descripcion: ui.entradas.descripcion.value
                }
            );
        };

        tabla(
            especialidades,
            ['ID', 'Especialidad', 'Descripcion', 'Acciones'],
            datos.especialidades.map(e => {

                const editar = elemento(
                    'button', 'Editar', 'action'
                );

                editar.onclick = () => abrir(e);

                return [
                    e.id_especialidad,
                    e.nombre,
                    e.descripcion,
                    editar
                ];
            })
        );

    } else {

        tabla(
            especialidades,
            ['Especialidad', 'Descripcion'],
            datos.especialidades.map(e => [
                e.nombre,
                e.descripcion
            ])
        );
    }

    // medicos
    const medicos = panel('Profesionales medicos');

    if (datos.puedeEditar) {

        const nuevo = elemento(
            'button', '+ Nuevo medico', 'primary'
        );

        medicos.append(nuevo);

        const opciones = datos.especialidades.map(e => ({
            label: e.nombre,
            value: e.id_especialidad
        }));

        const ui = crearFormularioAgenda(
            medicos,
            'Registrar medico',
            [
                {
                    id: 'nombre',
                    label: 'Nombres',
                    maximo: 80
                },
                {
                    id: 'apellido',
                    label: 'Apellidos',
                    maximo: 80
                },
                {
                    id: 'especialidad',
                    label: 'Especialidad',
                    tipo: 'select',
                    opciones
                },
                {
                    id: 'activo',
                    label: 'Estado',
                    tipo: 'select',
                    opciones: [
                        { label: 'Activo', value: '1' },
                        { label: 'Inactivo', value: '0' }
                    ]
                }
            ]
        );

        let id = null;

        function abrir(medico = null) {

            if (ui.guardar.disabled) return;

            id = medico?.id_medico ?? null;

            ui.form.reset();

            ui.aviso.textContent = '';

            ui.encabezado.textContent = id
                ? 'Editar medico'
                : 'Registrar medico';

            ui.entradas.nombre.value =
                medico?.nombre ?? '';

            ui.entradas.apellido.value =
                medico?.apellido ?? '';

            ui.entradas.especialidad.value =
                medico?.id_especialidad ?? '';

            ui.entradas.activo.value =
                medico && !medico.activo ? '0' : '1';

            ui.form.hidden = false;

            ui.entradas.nombre.focus();
        }

        nuevo.onclick = () => abrir();

        ui.form.onsubmit = evento => {

            evento.preventDefault();

            guardarAgenda(
                ui,
                id ? `/medicos/${id}` : '/medicos',
                id ? 'PUT' : 'POST',
                {
                    nombre: ui.entradas.nombre.value,
                    apellido: ui.entradas.apellido.value,

                    id_especialidad:
                        Number(ui.entradas.especialidad.value),

                    activo: ui.entradas.activo.value === '1'
                }
            );
        };

        tabla(
            medicos,
            ['ID', 'Medico', 'Especialidad', 'Estado', 'Acciones'],
            datos.medicos.map(m => {

                const editar = elemento(
                    'button', 'Editar', 'action'
                );

                editar.onclick = () => abrir(m);

                return [
                    m.id_medico,
                    m.nombre + ' ' + m.apellido,
                    m.especialidad,
                    estado(m.activo ? 'activo' : 'inactivo'),
                    editar
                ];
            })
        );

    } else {

        tabla(
            medicos,
            ['Medico', 'Especialidad', 'Estado'],
            datos.medicos.map(m => [
                m.nombre + ' ' + m.apellido,
                m.especialidad,
                estado(m.activo ? 'activo' : 'inactivo')
            ])
        );
    }
}

// mostrar agenda de citas
function mostrarAgenda(datos) {

    const { citas, pacientes, catalogo } = datos;

    const caja = panel('Agendamiento de citas');

    const nuevo = elemento(
        'button', '+ Nueva cita', 'primary'
    );

    caja.append(nuevo);

    const horarios = [];

    // turnos de 30 minutos
    for (let h = 0; h < 24; h++) {

        for (const minuto of ['00', '30']) {

            const hora =
                String(h).padStart(2, '0') +
                ':' + minuto;

            horarios.push({
                label: hora,
                value: hora
            });
        }
    }

    const ui = crearFormularioAgenda(
        caja,
        'Agendar cita medica',
        [
            {
                id: 'paciente',
                label: 'Paciente',
                tipo: 'select',
                opciones: pacientes.map(p => ({
                    label:
                        p.documento + ' - ' +
                        p.nombres + ' ' + p.apellidos,

                    value: p.id_paciente
                }))
            },
            {
                id: 'especialidad',
                label: 'Especialidad',
                tipo: 'select',
                opciones: catalogo.especialidades.map(e => ({
                    label: e.nombre,
                    value: e.id_especialidad
                }))
            },
            {
                id: 'medico',
                label: 'Medico',
                tipo: 'select'
            },
            {
                id: 'fecha',
                label: 'Fecha',
                tipo: 'date'
            },
            {
                id: 'hora',
                label: 'Hora',
                tipo: 'select',
                opciones: horarios
            }
        ]
    );

    const informacion = elemento(
        'p',
        'Cada cita tiene una duracion de 30 minutos. ' +
        'La disponibilidad se verifica al guardar.',
        'agenda-info'
    );

    ui.form.insertBefore(
        informacion,
        ui.aviso
    );

    ui.guardar.textContent = 'Agendar cita';

    // filtrar medicos por especialidad
    ui.entradas.especialidad.onchange = () => {

        const id = Number(
            ui.entradas.especialidad.value
        );

        const opciones = catalogo.medicos
            .filter(m =>
                m.activo &&
                m.id_especialidad === id
            )
            .map(m => ({
                label: m.nombre + ' ' + m.apellido,
                value: m.id_medico
            }));

        llenarSelector(
            ui.entradas.medico,
            opciones
        );

        ui.aviso.textContent = opciones.length
            ? ''
            : 'No hay medicos activos en esta especialidad';
    };

    nuevo.onclick = () => {

        if (ui.guardar.disabled) return;

        ui.form.reset();

        llenarSelector(ui.entradas.medico, []);

        ui.aviso.textContent = '';

        const hoy = new Date();

        const fechaLocal = [
            hoy.getFullYear(),
            String(hoy.getMonth() + 1).padStart(2, '0'),
            String(hoy.getDate()).padStart(2, '0')
        ].join('-');

        ui.entradas.fecha.min = fechaLocal;

        ui.form.hidden = false;

        ui.entradas.paciente.focus();
    };

    ui.form.onsubmit = evento => {

        evento.preventDefault();

        guardarAgenda(
            ui,
            '/citas',
            'POST',
            {
                id_paciente:
                    Number(ui.entradas.paciente.value),

                id_medico:
                    Number(ui.entradas.medico.value),

                fecha: ui.entradas.fecha.value,

                hora: ui.entradas.hora.value
            }
        );
    };

    // conservar las citas y sus acciones anteriores
    tabla(
        panel(`Citas registradas (${citas.length})`),

        [
            'ID',
            'Paciente',
            'Documento',
            'Especialidad',
            'Medico',
            'Fecha',
            'Hora',
            'Estado',
            'Acciones'
        ],

        citas.map(c => [
            c.id_cita,
            c.nombres + ' ' + c.apellidos,
            c.documento,
            c.especialidad,
            c.medico,
            c.fecha,
            c.hora,
            estado(c.estado),
            accionesCita(c)
        ])
    );
}
