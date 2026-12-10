
// mostrar el modulo de pacientes
function mostrarPacientes(datos) {

    let pacienteEditando = null;

    const caja = panel('Gestion de pacientes');

    const cabecera = elemento(
        'div', null, 'module-header'
    );

    const descripcion = elemento(
        'p',
        'Registra y administra los pacientes de MediVoice.'
    );

    const nuevo = elemento(
        'button',
        '+ Nuevo paciente',
        'primary'
    );

    cabecera.append(descripcion, nuevo);

    caja.append(cabecera);

    // crear formulario
    const formulario = document.createElement('form');

    formulario.id = 'form-paciente';

    formulario.className = 'medical-form';

    formulario.hidden = true;

    const encabezado = elemento(
        'h3', 'Registrar paciente'
    );

    const campos = elemento(
        'div', null, 'form-grid'
    );

    const entradas = {};

    const configuracion = [

        {
            id: 'documento',
            texto: 'Documento',
            maximo: 20,
            obligatorio: true
        },

        {
            id: 'telefono',
            texto: 'Telefono o extension SIP',
            maximo: 20,
            obligatorio: false
        },

        {
            id: 'nombres',
            texto: 'Nombres',
            maximo: 80,
            obligatorio: true
        },

        {
            id: 'apellidos',
            texto: 'Apellidos',
            maximo: 80,
            obligatorio: true
        }
    ];

    configuracion.forEach(campo => {

        const grupo = elemento(
            'div', null, 'form-field'
        );

        const etiqueta = elemento(
            'label', campo.texto
        );

        const entrada =
            document.createElement('input');

        entrada.id = 'paciente-' + campo.id;

        entrada.type = 'text';

        entrada.maxLength = campo.maximo;

        entrada.required = campo.obligatorio;

        entrada.autocomplete = 'off';

        if (campo.id === 'documento') {

            entrada.inputMode = 'numeric';

            entrada.pattern = '[0-9]{1,20}';
        }

        if (campo.id === 'telefono') {

            entrada.type = 'tel';
        }

        etiqueta.htmlFor = entrada.id;

        entradas[campo.id] = entrada;

        grupo.append(etiqueta, entrada);

        campos.append(grupo);
    });

    // botones del formulario
    const acciones = elemento(
        'div', null, 'form-actions'
    );

    const guardar = elemento(
        'button', 'Guardar paciente', 'primary'
    );

    guardar.type = 'submit';

    const cancelar = elemento(
        'button', 'Cancelar', 'secondary-button'
    );

    cancelar.type = 'button';

    const errorFormulario = elemento(
        'p', '', 'form-error'
    );

    errorFormulario.setAttribute('role', 'alert');

    acciones.append(cancelar, guardar);

    formulario.append(
        encabezado,
        campos,
        errorFormulario,
        acciones
    );

    caja.append(formulario);

    // abrir formulario para registrar
    nuevo.onclick = () => {

        pacienteEditando = null;

        formulario.reset();

        errorFormulario.textContent = '';

        encabezado.textContent =
            'Registrar paciente';

        guardar.textContent =
            'Guardar paciente';

        formulario.hidden = false;

        entradas.documento.focus();
    };

    // cerrar formulario
    cancelar.onclick = () => {

        formulario.hidden = true;

        formulario.reset();

        pacienteEditando = null;

        cargarVista();
    };

    // abrir formulario para editar
    function editar(paciente) {

        pacienteEditando = paciente.id_paciente;

        encabezado.textContent =
            'Editar paciente #' + paciente.id_paciente;

        guardar.textContent =
            'Guardar cambios';

        errorFormulario.textContent = '';

        Object.keys(entradas).forEach(campo => {

            entradas[campo].value =
                paciente[campo] ?? '';
        });

        formulario.hidden = false;

        formulario.scrollIntoView({
            behavior: 'smooth',
            block: 'center'
        });

        entradas.nombres.focus();
    }

    // registrar o actualizar paciente
    formulario.addEventListener(
        'submit',
        async evento => {

            evento.preventDefault();

            errorFormulario.textContent = '';

            guardar.disabled = true;
            cancelar.disabled = true;
            nuevo.disabled = true;

            const paciente = {};

            Object.keys(entradas).forEach(campo => {

                paciente[campo] =
                    entradas[campo].value.trim();
            });

            const editando =
                pacienteEditando !== null;

            const ruta = editando
                ? `/pacientes/${pacienteEditando}`
                : '/pacientes';

            try {

                const resultado = await api(ruta, {

                    method: editando
                        ? 'PUT'
                        : 'POST',

                    headers: {
                        'Content-Type': 'application/json'
                    },

                    body: JSON.stringify(paciente)
                });

                formulario.hidden = true;

                if (vistaActual === 'pacientes') {

                    await cargarVista();

                    notificar(resultado.mensaje);
                }

            } catch (error) {

                errorFormulario.textContent =
                    error.message;

            } finally {

                guardar.disabled = false;
                cancelar.disabled = false;
                nuevo.disabled = false;
            }
        }
    );

    // crear tabla de pacientes
    tabla(

        panel(`Pacientes registrados (${datos.length})`),

        [
            'ID',
            'Documento',
            'Nombres',
            'Apellidos',
            'Telefono',
            'Acciones'
        ],

        datos.map(paciente => {

            const botonEditar = elemento(
                'button', 'Editar', 'action'
            );

            botonEditar.type = 'button';

            botonEditar.onclick = () => {

                if (!guardar.disabled) {
                    editar(paciente);
                }
            };

            return [

                paciente.id_paciente,

                paciente.documento,

                paciente.nombres,

                paciente.apellidos,

                paciente.telefono,

                botonEditar
            ];
        })
    );
}
