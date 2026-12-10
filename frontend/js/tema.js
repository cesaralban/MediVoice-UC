
(() => {

    const CLAVE = 'medivoice-tema';

    // recuperar preferencia guardada
    function obtenerTema() {

        try {

            return localStorage.getItem(CLAVE) === 'oscuro'
                ? 'oscuro'
                : 'claro';

        } catch {

            return 'claro';
        }
    }

    // actualizar la apariencia
    function aplicarTema(tema) {

        document.documentElement.dataset.tema = tema;

        const boton = document.getElementById(
            'tema-toggle'
        );

        if (boton) {

            boton.textContent = tema === 'oscuro'

                ? '☀ Modo claro'

                : '☾ Modo oscuro';

            boton.setAttribute(
                'aria-pressed',
                String(tema === 'oscuro')
            );
        }
    }

    // aplicar tema antes de cargar la interfaz
    aplicarTema(obtenerTema());

    document.addEventListener('DOMContentLoaded', () => {

        const boton = document.getElementById(
            'tema-toggle'
        );

        aplicarTema(obtenerTema());

        if (!boton) return;

        boton.addEventListener('click', () => {

            const actual =
                document.documentElement.dataset.tema;

            const nuevo = actual === 'oscuro'

                ? 'claro'

                : 'oscuro';

            try {

                localStorage.setItem(
                    CLAVE,
                    nuevo
                );

            } catch (error) {

                console.warn(error.message);
            }

            aplicarTema(nuevo);
        });
    });

    // sincronizar el tema entre pestanas
    window.addEventListener('storage', evento => {

        if (evento.key === CLAVE) {

            aplicarTema(
                evento.newValue === 'oscuro'

                    ? 'oscuro'

                    : 'claro'
            );
        }
    });

})();
