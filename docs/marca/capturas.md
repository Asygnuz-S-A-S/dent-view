# Capturas públicas del login (`/marca/capturas/*`)

Se sirven sin sesión: solo pueden mostrar nombres ficticios. Los centros de la demo llevan nombres de clientes reales, así que `anonimizar` los cambia antes de cada captura (lista `FICTICIOS` en `capturas.ts`; si agregas un centro a la demo, agrégalo ahí).

## Regenerar
```
cd apps/web
DEMO_CLAVE=… npx tsx scripts/marca/capturas.ts agenda visor   # sin CAPTURAS_ESTADO
```
- `agenda`: usuario de recepción de Lumia; busca un día con >= 4 citas en >= 2 salas y recorta solo la rejilla.
- `visor`: radiólogo de Lumia; avanza la serie con la rueda hasta la arcada y recorta el viewport (sin la barra de OHIF).
- El script falla si el texto de la página contiene "Qa " o "Radex". Revisa a ojo cada imagen antes de publicarla: debe decir Prisma, Brisa, Nogal o Marfil, nunca el nombre de un cliente ni "Qa Paciente".
- Estado actual: vigentes en `apps/web/public/marca/capturas/` (AVIF y WebP, 640 y 960 px): `agenda`, `visor`, `orden`, `plan`, `evolucion`, `informe`, `factura-rips`, `laboratorio` y `portada`, más `portada-movil` y `visor-movil` (240 y 480 px). `/ingresar` pide `agenda` y `visor` con `loading="lazy"`.

## Origen y licencia del CBCT del visor
El CBCT de la demo NO es una muestra pública: lo genera `apps/web/scripts/demo/generar_dicom.py` (función `cbct`) con numpy y pydicom a partir de figuras geométricas (elipsoides, arco dental sintético) y la marca "DEMO" estampada. No hay datos de ninguna persona; la licencia es la del repositorio. El corte con arcada corresponde a la primera mitad de la serie (`z < 0.55`).
