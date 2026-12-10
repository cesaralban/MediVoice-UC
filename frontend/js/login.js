
const formulario =
    document.getElementById('login-form');

const mensaje =
    document.getElementById('login-error');

const boton =
    document.getElementById('entrar');

formulario.addEventListener('submit', async evento => {

    evento.preventDefault();

    mensaje.textContent = '';

    boton.disabled = true;

    boton.textContent = 'Verificando...';

    try {

        const respuesta = await fetch(
            '/api/auth/login',
            {

                method: 'POST',

                headers: {
                    'Content-Type': 'application/json'
                },

                body: JSON.stringify({

                    usuario: document
                        .getElementById('usuario').value,

                    password: document
                        .getElementById('password').value
                })
            }
        );

        const datos = await respuesta.json();

        if (!respuesta.ok) {

            throw new Error(datos.error);
        }

        window.location.replace('/');

    } catch (error) {

        mensaje.textContent = error.message;

    } finally {

        boton.disabled = false;

        boton.textContent = 'Iniciar sesion';
    }
});
