
#!/bin/bash

set -e

BASE="/home/vagrant/medivoice"

PYTHON="$BASE/tts/entorno/bin/python"

MODELO="$BASE/tts/modelos/es_MX-ald-medium.onnx"

DESTINO="/var/lib/asterisk/sounds/medivoice"

TEMPORAL=$(mktemp -d)

trap 'rm -rf "$TEMPORAL"' EXIT

generar() {

    NOMBRE="$1"

    TEXTO="$2"

    echo "Generando audio: $NOMBRE"

    "$PYTHON" -m piper \
        -m "$MODELO" \
        -f "$TEMPORAL/original.wav" \
        -- "$TEXTO"

    sox "$TEMPORAL/original.wav" \
        -r 8000 -c 1 -b 16 \
        -e signed-integer \
        "$TEMPORAL/$NOMBRE.wav"

    sudo install -m 644 \
        "$TEMPORAL/$NOMBRE.wav" \
        "$DESTINO/$NOMBRE.wav"

    echo "Audio instalado correctamente: $NOMBRE"
}

generar "encuesta-pregunta" \
"Tu opinión es muy importante para nosotros. Por favor, califica la atención recibida. Marca uno, si estás muy insatisfecho. Dos, si estás insatisfecho. Tres, si la atención fue regular. Cuatro, si estás satisfecho. O cinco, si estás muy satisfecho."

generar "encuesta-gracias" \
"Muchas gracias por compartir tu opinión. Tu respuesta ha sido registrada correctamente. Gracias por confiar en MediVoice. Que tengas un excelente día."

generar "encuesta-error" \
"Lo sentimos. En este momento no ha sido posible registrar tu respuesta. Gracias por comunicarte con nosotros."

generar "buzon" \
"En este momento, todos nuestros asesores se encuentran ocupados. Por favor, deja tu mensaje después del tono. Dispones de treinta segundos. Para finalizar, presiona la tecla numeral. Gracias por tu paciencia."

echo "======================================"
echo "Todos los audios fueron actualizados"
echo "======================================"
