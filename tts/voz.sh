#!/bin/bash

BASE="/home/vagrant/medivoice/tts"

PYTHON="$BASE/entorno/bin/python"

MODELO="$BASE/modelos/es_MX-ald-medium.onnx"

ORIGINAL=("$@")

SALIDA=""

# interpretar argumentos de espeak
while [[ $# -gt 0 ]]; do

    case "$1" in

        -v|-s)
            shift 2
            ;;

        -w)
            SALIDA="$2"
            shift 2
            ;;

        --)
            shift
            break
            ;;

        *)
            break
            ;;

    esac

done

TEXTO="$*"

if [[ -z "$SALIDA" || -z "$TEXTO" ]]; then

    exec /usr/bin/espeak-ng "${ORIGINAL[@]}"

fi

# generar voz neuronal
if timeout 20s "$PYTHON" -m piper \
    -m "$MODELO" \
    -f "$SALIDA" \
    -- "$TEXTO"
then

    if [[ -s "$SALIDA" ]] && soxi "$SALIDA" >/dev/null 2>&1; then

        exit 0

    fi

fi

# utilizar espeak en caso de error
echo "Piper no disponible. Usando eSpeak." >&2

exec /usr/bin/espeak-ng "${ORIGINAL[@]}"
