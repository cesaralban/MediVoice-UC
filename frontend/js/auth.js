
async function cargarUsuario() {

    try {

        const respuesta = await fetch('/api/auth/me');

        if (!respuesta.ok) {

            window.location.replace('/login.html');
            return;
        }

        const usuario = await respuesta.json();

        const nombre =
            document.getElementById('usuario-nombre');

        const rol =
            document.getElementById('usuario-rol');

        if (nombre) {

            nombre.textContent = usuario.nombre;
        }

        if (rol) {

            rol.textContent = usuario.rol.toUpperCase();
        }

        // ocultar auditoria para los asesores
        if (usuario.rol !== 'administrador') {

            const operaciones = document.querySelector(
                '[data-view="operaciones"]'
            );

            if (operaciones) {

                operaciones.hidden = true;
            }
        }

        // finalizar cuando expire la sesion
        setTimeout(() => {

            window.location.replace('/login.html');

        }, Math.max(0, usuario.expira - Date.now()));

    } catch (error) {

        console.error(error.message);
    }
}

const botonSalir =
    document.getElementById('cerrar-sesion');

if (botonSalir) {

    botonSalir.onclick = async () => {

        try {

            const respuesta = await fetch(
                '/api/auth/logout',
                { method: 'POST' }
            );

            if (!respuesta.ok) {

                throw new Error(
                    'No se pudo cerrar la sesion'
                );
            }

            localStorage.setItem(
                'medivoice-logout',
                String(Date.now())
            );

            window.location.replace('/login.html');

        } catch (error) {

            alert(error.message);
        }
    };
}

// cerrar otras pestañas del mismo navegador
window.addEventListener('storage', evento => {

    if (evento.key === 'medivoice-logout') {

        window.location.replace('/login.html');
    }
});

cargarUsuario();
