
#!/bin/bash

set -e

DESTINO=/var/lib/asterisk/sounds/medivoice

TEMPORAL=$(mktemp -d)

trap 'rm -rf "$TEMPORAL"' EXIT

generar() {

    NOMBRE="$1"
    MENSAJE="$2"

    espeak-ng -v es -s 145 \
        -w "$TEMPORAL/original.wav" \
        "$MENSAJE"

    sox "$TEMPORAL/original.wav" \
        -r 8000 -c 1 -b 16 \
        -e signed-integer \
        "$TEMPORAL/$NOMBRE.wav"

    sudo install -m 644 \
        "$TEMPORAL/$NOMBRE.wav" \
        "$DESTINO/$NOMBRE.wav"

    echo "Audio generado: $NOMBRE"
}

generar "encuesta-pregunta" \
"Bienvenido a la encuesta de satisfaccion de MediVoice. Califique nuestra atencion del uno al cinco. Marque uno, muy insatisfecho. Dos, insatisfecho. Tres, regular. Cuatro, satisfecho. Cinco, muy satisfecho."

generar "encuesta-gracias" \
"Gracias por participar. Su respuesta ha sido registrada correctamente. Gracias por utilizar MediVoice."

generar "encuesta-error" \
"No ha sido posible registrar su respuesta. Gracias por utilizar MediVoice."

echo "Audios de encuesta generados correctamente."
