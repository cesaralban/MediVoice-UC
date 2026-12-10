
# MediVoice UC

## Sistema de comunicaciones unificadas para la atención médica

Proyecto académico desarrollado en la Universidad del Cauca,
Programa de Tecnología en Telemática.

## Autores

- César Daniel Albán Dorado
- Mabel Sofia Ausecha Romo

## Descripción

MediVoice UC es una plataforma de comunicaciones unificadas
orientada a la atención y gestión de servicios médicos.

El sistema integra telefonía IP, respuesta de voz interactiva,
atención mediante asesores, gestión de citas médicas,
telefonía WebRTC, almacenamiento de información y supervisión
en tiempo real.

Asterisk se utiliza como motor de comunicaciones, mientras
que la lógica de negocio se implementa mediante una aplicación
propia desarrollada en Node.js.

## Funcionalidades

- Telefonía IP mediante SIP y PJSIP.
- Menú telefónico interactivo IVR.
- Procesamiento de tonos DTMF.
- Consulta, confirmación y cancelación telefónica de citas.
- Call Center con distribución automática de llamadas.
- Música en espera.
- Buzón y grabación de mensajes de voz.
- Teléfono WebRTC desde el navegador.
- Registro y edición de pacientes.
- Administración de médicos y especialidades.
- Agendamiento de citas médicas.
- Validación de conflictos de horarios.
- Autenticación y roles de usuario.
- Historial de llamadas y operaciones.
- Actualización de información mediante Socket.IO.
- Estadísticas y gráficas.
- Modo claro y oscuro.
- Encuestas de satisfacción mediante DTMF.
- Síntesis de voz neuronal mediante Piper TTS.

## Tecnologías utilizadas

| Tecnología | Función |
|---|---|
| Ubuntu Server 22.04 | Sistema operativo |
| VirtualBox | Virtualización |
| Vagrant | Administración del entorno virtual |
| Asterisk | Motor de comunicaciones |
| PJSIP | Telefonía IP |
| ARI | Control programático de Asterisk |
| Node.js | Lógica de negocio |
| Express | API REST |
| MySQL | Base de datos relacional |
| Socket.IO | Actualizaciones en tiempo real |
| JsSIP | Señalización SIP mediante WebSocket |
| WebRTC | Telefonía desde el navegador |
| Piper TTS | Síntesis de voz neuronal |
| eSpeak NG | Motor de voz de respaldo |
| SoX | Procesamiento de audio |
| HTML, CSS y JavaScript | Interfaz web |
| Jira | Organización mediante Scrum |

## Arquitectura del sistema

```mermaid
flowchart TD
    A[MicroSIP - Paciente] --> D[Asterisk]
    B[Zoiper - Asesor] --> D
    C[WebPhone - WebRTC] --> D

    D <-->|ARI REST y WebSocket| E[Backend Node.js]

    E --> F[IVR]
    E --> G[Call Center]
    E --> H[Encuestas DTMF]
    E --> I[Piper TTS]

    E <-->|SQL| J[(MySQL)]
    E <-->|API REST y Socket.IO| K[Plataforma web]

    I -->|Archivos de audio| D
```

Asterisk administra las comunicaciones telefónicas y entrega
el control de los canales a Node.js mediante Stasis y ARI.

Node.js interpreta los eventos telefónicos, ejecuta la lógica
de negocio y consulta la base de datos MySQL.

La plataforma administrativa utiliza API REST y Socket.IO
para consultar y actualizar la información del sistema.

## Estructura del repositorio

```text
MediVoice-UC/
├── asterisk/
│   ├── pjsip.conf.example
│   ├── ari.conf.example
│   ├── extensions.conf
│   ├── http.conf
│   ├── rtp.conf
│   ├── modules.conf
│   └── musiconhold.conf
├── backend/
│   ├── .env.example
│   ├── package.json
│   ├── package-lock.json
│   └── src/
│       ├── config/
│       ├── controllers/
│       ├── routes/
│       ├── services/
│       ├── telephony/
│       └── server.js
├── frontend/
│   ├── css/
│   ├── js/
│   ├── vendor/
│   ├── index.html
│   ├── login.html
│   └── webphone.html
├── database/
│   ├── estructura.sql
│   └── datos_prueba.sql
├── audios/
├── tts/
├── systemd/
├── Vagrantfile
├── diagnostico.sh
├── .gitignore
└── README.md
```

## Requisitos de instalación

- VirtualBox y Vagrant.
- Ubuntu Server 22.04 LTS.
- Node.js 22.
- MySQL 8.
- Asterisk 18.
- Python 3.
- Aproximadamente 4 GB de RAM para el entorno de pruebas.

## Instalación

### 1. Preparación de la máquina virtual

Desde el equipo anfitrión, clonar el repositorio e ingresar
a su carpeta.

Revisar el Vagrantfile y adaptar la interfaz de red puente
al equipo anfitrión cuando sea necesario.

```bash
vagrant up
vagrant ssh
```

### 2. Copiar el proyecto a Ubuntu

Suponiendo que el repositorio está disponible en /vagrant:

```bash
mkdir -p ~/medivoice

cp -r /vagrant/asterisk \
/vagrant/backend \
/vagrant/frontend \
/vagrant/database \
/vagrant/audios \
/vagrant/tts \
/vagrant/systemd \
~/medivoice/

cp /vagrant/diagnostico.sh ~/medivoice/
```

Los scripts originales utilizan la ruta
/home/vagrant/medivoice.

Si se utiliza otro usuario, deben ajustarse las rutas
absolutas correspondientes.

### 3. Instalar los servicios

```bash
sudo apt update

sudo apt install -y \
asterisk mysql-server \
espeak-ng sox \
python3-venv python3-pip \
git curl wget jq \
sngrep tcpdump
```

Instalar Node.js 22 mediante NVM siguiendo las instrucciones:

https://github.com/nvm-sh/nvm

Después de instalar NVM:

```bash
nvm install 22
nvm use 22

node -v
npm -v
```

### 4. Configurar MySQL

```bash
sudo mysql
```

Ejecutar las siguientes instrucciones SQL, sustituyendo
la contraseña de ejemplo por una contraseña propia:

```sql
CREATE DATABASE IF NOT EXISTS medivoice_db
CHARACTER SET utf8mb4;

CREATE USER 'medivoice'@'127.0.0.1'
IDENTIFIED BY 'CAMBIAR_POR_CLAVE_SEGURA';

GRANT SELECT, INSERT, UPDATE, DELETE
ON medivoice_db.*
TO 'medivoice'@'127.0.0.1';

FLUSH PRIVILEGES;

EXIT;
```

Importar la estructura:

```bash
sudo mysql medivoice_db \
< ~/medivoice/database/estructura.sql
```

Importar los datos ficticios:

```bash
sudo mysql medivoice_db \
< ~/medivoice/database/datos_prueba.sql
```

Las fechas de las citas iniciales corresponden al periodo
de desarrollo académico. Se pueden crear citas nuevas
desde la plataforma.

### 5. Configurar las variables de entorno

```bash
cd ~/medivoice/backend

cp .env.example .env

chmod 600 .env

nano .env
```

Completar las variables:

```dotenv
PORT=3000
ARI_URL=http://127.0.0.1:8088/ari
ARI_USER=medivoice
ARI_PASSWORD=f691578b02a02c0b932df36cc82375065fbf6fc29c0cbeec
ARI_APP=medivoice
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=medivoice
DB_PASSWORD=danmab
DB_NAME=medivoice_db
SESSION_SECRET=cbce0efb669fcca4eb5b525e0a13765ffa09c85a68a78de7e5081033f7b1d272
```

La contraseña de ARI debe coincidir con la configurada
en ari.conf.

La contraseña de MySQL debe coincidir con la asignada
al usuario medivoice.

Para generar un secreto de sesión:

```bash
openssl rand -hex 32
```

La clave pública de MySQL se obtiene del servidor local:

```bash
sudo cp /var/lib/mysql/public_key.pem \
~/medivoice/backend/src/config/mysql-public-key.pem

sudo chown vagrant:vagrant \
~/medivoice/backend/src/config/mysql-public-key.pem

chmod 644 \
~/medivoice/backend/src/config/mysql-public-key.pem
```

Esta clave se genera localmente y no se distribuye
en el repositorio.

### 6. Instalar las dependencias del backend

```bash
cd ~/medivoice/backend

npm ci
```

### 7. Configurar Asterisk

Realizar este procedimiento en una instalación dedicada
a MediVoice, respaldando primero las configuraciones existentes.

```bash
sudo cp -a /etc/asterisk \
/etc/asterisk-respaldo-medivoice
```

Copiar las configuraciones:

```bash
cd ~/medivoice/asterisk

sudo cp extensions.conf http.conf rtp.conf \
modules.conf musiconhold.conf /etc/asterisk/

sudo cp pjsip.conf.example /etc/asterisk/pjsip.conf

sudo cp ari.conf.example /etc/asterisk/ari.conf
```

Editar las credenciales y sustituir los valores CAMBIAR_CLAVE:

```bash
sudo nano /etc/asterisk/pjsip.conf

sudo nano /etc/asterisk/ari.conf
```

Las contraseñas SIP deben coincidir con las configuradas
en MicroSIP, Zoiper y WebPhone.

Verificar las rutas, transportes, interfaces y posibles
referencias a archivos adicionales según la instalación.

Reiniciar Asterisk:

```bash
sudo systemctl restart asterisk
```

### 8. Configurar las carpetas de audio

```bash
sudo mkdir -p /var/lib/asterisk/sounds/medivoice

sudo chown vagrant:asterisk \
/var/lib/asterisk/sounds/medivoice

sudo chmod 2755 \
/var/lib/asterisk/sounds/medivoice
```

En la instalación original, Asterisk utiliza
/usr/share/asterisk/sounds como directorio de sonidos.

Si corresponde a la configuración del servidor y no existe
previamente el enlace, ejecutar:

```bash
sudo ln -s \
/var/lib/asterisk/sounds/medivoice \
/usr/share/asterisk/sounds/medivoice
```

### 9. Instalar Piper TTS

```bash
cd ~/medivoice/tts

mkdir -p modelos

python3 -m venv entorno

./entorno/bin/pip install piper-tts==1.3.0
```

Descargar el modelo neuronal en español:

```bash
cd modelos

BASE=https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0/es/es_MX/ald/medium

wget "$BASE/es_MX-ald-medium.onnx"

wget "$BASE/es_MX-ald-medium.onnx.json"
```

Corregir la incompatibilidad identificada durante
el desarrollo:

```bash
sed -i 's/PhonemeType\.ESPEAK/espeak/g' \
es_MX-ald-medium.onnx.json
```

Generar los mensajes telefónicos:

```bash
chmod +x ~/medivoice/tts/voz.sh

chmod +x ~/medivoice/audios/*.sh

~/medivoice/audios/generar-piper.sh
```

Piper funciona localmente después de descargar el modelo.
eSpeak NG se conserva como mecanismo de respaldo.

### 10. Crear usuarios administrativos

El backend incluye un script para crear usuarios:

```bash
cd ~/medivoice/backend

less src/crear-usuario.js
```

Consultar los argumentos requeridos por el script
y ejecutarlo para crear las cuentas de administrador
y asesor con contraseñas propias.

No se distribuyen usuarios reales ni hashes de contraseñas.

### 11. Iniciar MediVoice

Para realizar una prueba manual:

```bash
cd ~/medivoice/backend

node src/server.js
```

Para utilizar el servicio permanente:

```bash
sudo cp ~/medivoice/systemd/medivoice.service \
/etc/systemd/system/
```

Revisar la ruta del ejecutable de Node.js:

```bash
which node
```

Ajustar ExecStart en el servicio según la versión
instalada:

```bash
sudo nano /etc/systemd/system/medivoice.service
```

Detener cualquier ejecución manual del backend
antes de activar el servicio.

```bash
sudo systemctl daemon-reload

sudo systemctl enable --now medivoice
```

### 12. Acceder a la plataforma web

Desde PowerShell del equipo anfitrión, dentro de
la carpeta que contiene Vagrantfile:

```powershell
vagrant ssh -- -L 127.0.0.1:8080:127.0.0.1:3000 -L 127.0.0.1:8081:127.0.0.1:8088
```

Mantener la terminal abierta.

Panel principal:

http://localhost:8080

Inicio de sesión:

http://localhost:8080/login.html

Teléfono WebRTC:

http://localhost:8080/webphone.html

## Extensiones telefónicas

| Extensión | Función |
|---|---|
| 7001 | Paciente 1 |
| 7002 | Paciente 2 |
| 8001 | Asesor de recepción |
| 8002 | Asesor de admisiones |
| 8003 | Asesor de información |
| 8004 | Asesor WebRTC |
| 9000 | IVR principal |
| 9001 | Encuesta de satisfacción |

Las extensiones 9000 y 9001 son destinos de marcación,
no cuentas SIP.

Las contraseñas deben definirse en pjsip.conf
durante la instalación.

## Puertos de comunicación

| Puerto | Protocolo | Función |
|---|---|---|
| 5060 | UDP | Señalización SIP |
| 10000-20000 | UDP | RTP |
| 3000 | TCP | Backend Node.js |
| 3306 | TCP | MySQL |
| 8088 | TCP | ARI y WebSocket |
| 8080 | TCP | Acceso web mediante SSH |
| 8081 | TCP | WebSocket mediante SSH |

Consultar la dirección IP del servidor:

```bash
ip -br addr
```

Configurar MicroSIP y Zoiper con la dirección
del adaptador puente.

Si existe un firewall, autorizar SIP y RTP únicamente
desde los equipos o redes de laboratorio autorizados.

No exponer MySQL, ARI ni el backend directamente a Internet.

## Menú IVR

Marcar la extensión 9000:

| Opción | Función |
|---|---|
| 1 | Consultar, confirmar o cancelar citas |
| 2 | Consultar servicios médicos |
| 3 | Consultar horarios e información |
| 4 | Comunicarse con un asesor |
| 0 | Repetir el menú |

## Encuestas de satisfacción

Marcar la extensión 9001 y seleccionar una calificación:

- 1: Muy insatisfecho.
- 2: Insatisfecho.
- 3: Regular.
- 4: Satisfecho.
- 5: Muy satisfecho.

## Base de datos

Nombre: medivoice_db

Tablas principales:

- pacientes
- medicos
- especialidades
- citas
- llamadas
- operaciones
- usuarios
- encuestas

## Comandos de diagnóstico

Verificar servicios:

```bash
sudo systemctl is-active mysql asterisk medivoice
```

Verificar extensiones registradas:

```bash
sudo asterisk -rx "pjsip show contacts"
```

Verificar la aplicación ARI:

```bash
sudo asterisk -rx "ari show apps"
```

Consultar eventos en tiempo real:

```bash
sudo journalctl -u medivoice -f
```

Analizar señalización SIP:

```bash
sudo sngrep -d any port 5060
```

Acceder a MySQL:

```bash
sudo mysql medivoice_db
```

Ejecutar el diagnóstico general:

```bash
cd ~/medivoice

bash diagnostico.sh
```

Las API protegidas requieren una sesión autenticada.

## Metodología de desarrollo

El proyecto se organizó mediante Scrum utilizando Jira,
con veinte historias de usuario y sesenta subtareas
distribuidas en seis sprints.

La organización retrospectiva del tablero permitió
documentar los componentes desarrollados, las
responsabilidades y los criterios de aceptación.

## Seguridad y alcance

MediVoice UC es un prototipo académico que utiliza
datos ficticios.

El repositorio no incluye las contraseñas originales,
archivos privados de configuración, grabaciones,
respaldos de bases de datos ni modelos neuronales
descargados.

La instalación en un entorno diferente puede requerir
ajustes de direccionamiento, firewall, rutas y versiones.

Las instrucciones documentan la configuración utilizada
durante el desarrollo y deben validarse en una instalación
nueva antes de considerarla completamente reproducible.

No se recomienda utilizar el prototipo con información
médica real sin implementar controles adicionales de
seguridad, privacidad y disponibilidad.

## Institución

Universidad del Cauca

Tecnología en Telemática

Proyecto académico de Comunicaciones Unificadas - 2026.
