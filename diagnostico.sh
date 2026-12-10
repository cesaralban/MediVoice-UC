
#!/bin/bash

echo "======================================"
echo "     DIAGNOSTICO DE MEDIVOICE UC"
echo "======================================"

date

echo ""
echo "=== SERVICIOS ==="

for servicio in mysql asterisk medivoice
do
    echo "$servicio: $(systemctl is-active "$servicio")"
done

echo ""
echo "=== RECURSOS DEL SERVIDOR ==="

free -h
df -h /

echo ""
echo "=== RED ==="

ip -br addr

echo ""
echo "=== PUERTOS ==="

sudo ss -lntup | grep -E '3000|3306|5060|8088'

echo ""
echo "=== ESTADO DEL BACKEND ==="

curl -fsS http://127.0.0.1:3000/api/status | jq

echo ""
echo "=== EXTENSIONES SIP ==="

sudo asterisk -rx "pjsip show endpoints"

echo ""
echo "=== CONTACTOS REGISTRADOS ==="

sudo asterisk -rx "pjsip show contacts"

echo ""
echo "=== APLICACIONES ARI ==="

sudo asterisk -rx "ari show apps"

echo ""
echo "=== CALL CENTER ==="

curl -fsS http://127.0.0.1:3000/api/callcenter | jq

echo ""
echo "=== ESTADO DE LA BASE DE DATOS ==="

sudo mysql medivoice_db -e "
SELECT 'Pacientes' AS modulo, COUNT(*) AS total
FROM pacientes
UNION ALL
SELECT 'Citas', COUNT(*) FROM citas
UNION ALL
SELECT 'Llamadas', COUNT(*) FROM llamadas
UNION ALL
SELECT 'Operaciones', COUNT(*) FROM operaciones;
"

echo ""
echo "=== VERIFICACION DE API REST ==="

for ruta in status pacientes citas callcenter llamadas grabaciones operaciones
do
    codigo=$(curl -s -o /dev/null -w "%{http_code}" \
        "http://127.0.0.1:3000/api/$ruta")

    echo "/api/$ruta : HTTP $codigo"
done

echo ""
echo "======================================"
echo "       DIAGNOSTICO FINALIZADO"
echo "======================================"
