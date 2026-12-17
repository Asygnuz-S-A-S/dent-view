# dent-view: guía funcional de la app y sus módulos

SaaS multitenant para centros odontológicos y radiológicos, con visor DICOM integrado (OHIF). Este documento describe qué hace cada parte, dónde vive en el código y cómo se opera. Es una guía para quien usa, mantiene o despliega la app.

> Fuentes: `README.md`, `docs/producto/*`, `docs/integraciones/*`, `docs/seguridad/*`, `infra/*` y la estructura de `apps/` y `packages/`. Los módulos se listan por sus rutas y archivos reales; el detalle de reglas de negocio de cada uno está en los documentos de `docs/producto/`.

---

## 1. Qué es y para quién

| Quién | Qué hace en la app |
|---|---|
| **Centro** (clínica, centro odontológico, centro radiológico, odontólogo particular) | Agenda, atiende pacientes, registra evoluciones, factura, controla cartera e inventario, y consulta estudios de imagen |
| **Doctor remitente** (externo al centro) | Ve solo los estudios que le asignaron |
| **Paciente / titular** | Portal de consentimientos, solicitudes de titular y resultados por enlace |
| **Plataforma (superadmin)** | Gestiona centros, auditoría, solicitudes de demo y superadministradores |
| **Sistemas externos** | Entran por API v1, webhooks, conectores, pasarelas de pago y el servidor MCP (solo lectura) |

Cada dato lleva `organizationId` (el centro). Los módulos se habilitan según el **tipo de centro**: el módulo `planes` no existe en el centro radiológico, por ejemplo.

---

## 2. Arquitectura

```
Navegador ──► Caddy (HTTPS, un solo origen)
               ├─ /visor/*        ──► visor (OHIF compilado, estático)
               ├─ /dicom-web/*    ──► forward_auth ──► web /api/visor/autorizar ──► orthanc
               └─ todo lo demás   ──► web (Next.js, App Router)

web ─────► postgres (Prisma; rol de app sin DDL)
web ─────► minio (S3: imágenes, superficies, archivos subidos)
worker ──► orthanc (sondea /changes → ingesta de estudios)
worker ──► integraciones externas (sincronización, webhooks, tareas programadas)
orthanc ─► postgres (índice, BD "orthanc") y minio (almacenamiento DICOM)
migrador ► postgres (migraciones con el dueño; corre una vez y termina)
mailpit  ► buzón de pruebas (en producción recibe el SMTP interno)
```

### Piezas del repo

| Carpeta | Qué es |
|---|---|
| `apps/web` | Aplicación principal: Next.js 16 (App Router), React 19, Better Auth, Prisma |
| `apps/worker` | Proceso de fondo: ingesta desde Orthanc, webhooks, sincronización de integraciones, tareas programadas, carga de muestras |
| `apps/agente-ingesta` | Agente que corre en la PC del centro: vigila carpetas de equipos (CS 9600, panorámico…) y sube los estudios |
| `packages/db` | Esquema Prisma multiarchivo (`prisma/schema/*.prisma`) y migraciones; exporta `@dent-view/db` |
| `viewer/` | Visor OHIF (submódulo) con parches y configuración del visor |
| `infra/` | `compose.yaml` (base), `compose.produccion.yaml` (overrides de producción), Caddyfiles, scripts de Postgres y de operaciones |
| `docs/` | Documentación de producto, integraciones, seguridad, QA y marca |

### Stack

- **Web:** Next.js 16, React 19, TypeScript, Better Auth (sesión, 2FA TOTP), Prisma sobre PostgreSQL 17.
- **Imágenes:** Orthanc (DICOM/DICOMweb) con MinIO como almacenamiento S3; visor OHIF v3.13.
- **Proxy y TLS:** Caddy 2 (`tls internal` en local; certificados reales en producción).
- **Pruebas:** Vitest (unitarias), Playwright (E2E).
- **Cifrado:** AES-256-GCM para llaves de pasarelas y conectores (`lib/cifrado.ts`).

---

## 3. Puesta en marcha local

```sh
git submodule update --init --depth 1 viewer/ohif      # OHIF v3.13.14
cp infra/.env.example infra/.env                       # ajustar secretos
docker compose -f infra/compose.yaml --env-file infra/.env up -d --build
```

Abrir **http://localhost:8080**. Cargar las muestras DICOM (no entran al repo ni a las imágenes):

```sh
docker compose -f infra/compose.yaml --env-file infra/.env run --rm \
  -v $MUESTRAS_DIR:/muestras:ro -e MUESTRAS_DIR=/muestras \
  worker node src/cargar-muestras.ts
```

Usuarios de demo (contraseña `dentview-demo-2026`):

| Usuario | Centro y rol | Qué ve |
|---|---|---|
| `admin@radex.demo` | Radex (demo), admin | Todos los estudios de Radex |
| `admin@radex2.demo` | Radex 2 (demo), admin | Solo lo de Radex 2 |
| `doctor@pepito.demo` | Ambos, doctor remitente | Solo los estudios que le asignaron |

Pruebas: `npm test` (unitarias), `npm test -w @dent-view/worker` (worker, con `MUESTRAS_DIR`).

### Variables de entorno (nombres; los valores van en `infra/.env`)

| Variable | Para qué |
|---|---|
| `POSTGRES_PASSWORD`, `APP_DB_PASSWORD` | Contraseñas del superusuario y del rol de app |
| `DATABASE_URL` | Conexión de la app (rol `dentview_app`, sin DDL) |
| `MIGRATE_DATABASE_URL` | Conexión del dueño, solo para el servicio `migrador` |
| `ORTHANC_DB`, `ORTHANC_URL` | Base y URL de Orthanc |
| `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `BETTER_AUTH_TRUSTED_ORIGINS` | Sesión y orígenes permitidos |
| `CIFRADO_SECRETO` | Clave para cifrar llaves de pasarelas y conectores |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_FROM` | Correo (invitaciones, recuperación de contraseña) |
| `INGESTA_TENANT_SLUG` | Centro al que se asignan los estudios que llegan de Orthanc |

---

## 4. Roles y acceso

Los roles son `Member.role` del centro activo. Los grupos están en `apps/web/src/lib/roles.ts`.

| Rol | Alcance |
|---|---|
| `admin_tenant` | Administra el centro: usuarios, configuración, facturación, integraciones. MFA obligatoria |
| `recepcion` | Gestión diaria: agenda, pacientes, cartera, facturación, órdenes |
| `especialista` | Clínico: valoraciones, evoluciones, historia clínica, estudios |
| `doctor_remitente` | Externo: ve solo los estudios donde `Estudio.doctorRemitenteId` es él |
| Superadmin | Plataforma: centros, auditoría, solicitudes de demo |

Grupos de permisos en código: `GESTION` (admin y recepción), `CLINICOS` (admin, recepción y especialista), `ADMIN` (solo admin), `MEDICOS` (admin y especialista; historia clínica con datos de salud).

**Acceso a estudios (`/api/visor/autorizar`):** la autorización del visor la decide `web`. Lee la sesión, extrae el `StudyInstanceUID` del path o la query, y responde 200 solo si el usuario puede ver ese estudio. Sin sesión, 401; en cualquier otro caso, 403. Solo permite GET y HEAD.

**Seguridad de la base:** la app se conecta como `dentview_app`, que solo tiene SELECT, INSERT, UPDATE y DELETE. La bitácora `Evento` es inmutable (sin UPDATE ni DELETE), y las tablas clínicas (`EvolucionClinica`, `NotaClinica`, `Autorizacion`, `OdontogramaHistorial`) son solo de inserción.

---

## 5. Catálogo de módulos

Cada módulo tiene su ruta en `apps/web/src/app/(app)/` (pantallas), sus endpoints en `apps/web/src/app/api/` y su lógica en `apps/web/src/lib/`. Los modelos Prisma están en `packages/db/prisma/schema/`.

### 5.1 Operación diaria

| Módulo | Ruta | Qué hace | Lógica y datos clave |
|---|---|---|---|
| **Inicio** | `/inicio` | Resumen del día: citas, pendientes, indicadores | `lib/inicio`, `components/inicio` |
| **Agenda** | `/agenda` | Calendario de citas, salas y profesionales; agenda pública para autoagendamiento | `lib/agenda*`, modelos `Cita`, `Sala`, `HorarioAtencion`, `ReservaPublica`, `ServicioSala` |
| **Pacientes** | `/pacientes`, `/pacientes/[id]`, `/pacientes/[id]/hoja-de-vida` | Ficha del paciente, hoja de vida, antecedentes, contactos de emergencia, foto | `lib/pacientes*`, `Persona`, `PacienteTenant`, `AlergiaPaciente`, `MedicacionPaciente`, `EnfermedadPaciente`, `ContactoEmergencia`, `RepresentanteLegal` |
| **Órdenes** | `/ordenes`, `/ordenes/nueva`, `/ordenes/[id]` | Orden de servicio: el eje del flujo (agenda → estudio → informe → factura → RIPS) | `lib/ordenes*`, `lib/precio-orden`, `Orden`, `OrdenItem` |
| **Estudios** | `/estudios`, `/estudios/[id]/superficie` | Lista de estudios de imagen, visor, descarga y superficie 3D (escaneo facial) | `lib/estudios-*`, `lib/imagenes*`, `Estudio`, `ImagenEstudio`, `Malla3D` |
| **Ingesta** | `/ingesta` | Estaciones de ingesta (PC del centro) y estado de los envíos | `lib/ingesta*`, `EstacionIngesta`, `apps/agente-ingesta` |
| **Cargar** | `/cargar` | Carga manual de estudios (DICOM o ZIP) | `lib/estudios-carga`, `api/estudios/cargar` |
| **Informes** | `/informes`, `/informes/[id]` | Informe radiológico/imagenológico con capturas y PDF | `lib/informes*`, `Informe`, `InformeImagen`; PDF en `api/informes/[id]/pdf` |
| **Entrega** | (vía estudios) | Enlace de entrega de estudio y resultados por token | `lib/entrega*`, `EnlaceEntrega`; PDF en `api/resultados/[token]/pdf` |
| **Laboratorio** | `/laboratorio` | Casos de laboratorio protésico | `lib/laboratorio`, `CasoLaboratorio` |
| **Catálogo** | `/catalogo` | Servicios, precios y catálogos CUPS y CIE-10 | `lib/catalogos/*` (`cups.json`, `cie10.json`), `Servicio` |

### 5.2 Clínica

| Módulo | Ruta | Qué hace | Lógica y datos clave |
|---|---|---|---|
| **Valoraciones** | `/valoraciones`, `/valoraciones/nueva`, `/valoraciones/[id]` | Valoración virtual: el solicitante sube fotos o video por ángulo y hay chat con el profesional | `lib/valoraciones*`, `Valoracion`, `ValoracionMedia`, `ValoracionMensaje`; publicación por token en `api/valoraciones/publico/[token]` |
| **Evolución** | `/evolucion/plantillas` (y en la ficha del paciente) | Notas clínicas firmadas, borradores, adendas, plantillas y PDF | `lib/evolucion*`, `EvolucionClinica`, `BorradorEvolucion`, `AdendaEvolucion`, `PlantillaEvolucion`, `AdjuntoEvolucion`, `RegistroToma`; hash de integridad en `evolucion-hash` |
| **Odontograma y plan clínico** | (ficha del paciente) | Estado dental por diente, historial y plan de tratamiento clínico (sin dinero) | `lib/plan`, `CondicionDental`, `OdontogramaHistorial`, `PlanTratamientoItem` |
| **Historia clínica** | (ficha del paciente) | Antecedentes, alergias, medicación y enfermedades | `lib/historia-clinica`, rol `MEDICOS` |
| **Consentimientos** | (ficha del paciente) | Autorizaciones firmadas y solicitudes de titular | `lib/consentimientos*`, `Autorizacion`, `SolicitudTitular`; baja en `/baja/[token]` |
| **RDA (FHIR R4)** | `api/rda/[evolucionId]` | Exporta el Resumen Digital de Atención como Bundle FHIR. El envío a IHCE está desactivado hasta tener credenciales | `lib/rda`, `docs/integraciones/rda-fhir.md` |
| **Cumplimiento** | `/cumplimiento`, `/proteccion-datos` | Tablero de cumplimiento normativo y protección de datos | `lib/cumplimiento*`, `Cumplimiento`, `ConfigCentro` |
| **Remisiones** | `/remisiones`, `/remisiones/nueva`, `/remisiones/[id]`, `/remisiones/vinculos` | Un centro remite a un paciente a otro; el destino crea su orden, toma el estudio y devuelve el informe | `lib/remisiones*`, `Remision`, `RemisionEvento`, `VinculoCentro`; ver `docs/producto/remisiones-entre-centros.md` |

### 5.3 Finanzas

| Módulo | Ruta | Qué hace | Lógica y datos clave |
|---|---|---|---|
| **Presupuestos** | `/presupuestos`, `/presupuestos/nuevo`, `/presupuestos/[id]`, `/presupuestos/[id]/editar` | Presupuestos con ítems, versiones y aceptación | `lib/presupuestos*`, `Presupuesto`, `ItemPresupuesto` |
| **Planes de tratamiento con costo** | `/planes`, `/planes/nuevo`, `/planes/[id]` | Plan con precio que se ejecuta por órdenes. No existe en centro radiológico | `lib/planes*`, `lib/plan`; ver `docs/producto/plan-tratamiento.md` |
| **Facturación** | `/facturacion`, `/facturacion/nueva`, `/facturacion/[id]` | Facturas, cuotas, notas crédito, pagos y anticipos | `lib/facturacion*`, `Factura`, `FacturaItem`, `Pago`, `NotaCredito`, `CuotaFactura`, `Anticipo` |
| **Facturación electrónica (FEV DIAN)** | `/integraciones/facturacion`, `api/fe/*`, `api/fe/documentos/[id]/[que]` | Cada centro conecta su proveedor tecnológico. Genera la FEV, la envía y guarda el resultado | `lib/fe*`, `ConexionFE`, `DocumentoElectronico`, `ConfigFacturacion`; ver `docs/integraciones/facturacion-electronica.md` |
| **RIPS** | `api/rips/[ordenId]` | Archivo RIPS de la orden para el reporte al sistema de salud | `lib/rips`, `EnvioRips` |
| **Pagos en línea** | `/integraciones/pasarelas`, `api/pagos/[proveedor]/[pasarelaId]` | Cada centro conecta su pasarela. El dinero va a la cuenta del centro; dent-view no guarda datos de tarjeta | `lib/pagos`, `PasarelaPago`, `LinkPago`, `EventoPasarela`; ver `docs/integraciones/pasarelas.md` |
| **Cartera** | `/cartera` | Saldos por paciente, promesas de pago y seguimiento de cobro | `lib/cartera`, `PromesaPago` |
| **Convenios** | `/convenios`, `/convenios/[id]` | Convenios con EPS o empresas, tarifas especiales y obligaciones por centro | `lib/convenios*`, `Convenio`, `TarifaEspecial`, `ObligacionCentro` |
| **Beneficios por volumen** | `/convenios/beneficios`, `/convenios/beneficios/[id]` | Beneficio comercial (descuento o saldo a favor) al cliente que compra y paga; liquidación mensual, CSV. No es comisión por remitir. Ver `docs/producto/convenios-volumen.md` | `lib/convenio-beneficio*`, `ConvenioBeneficio`, `MovimientoBeneficio`, `LiquidacionBeneficio`, `AplicacionBeneficio` |
| **Finanzas internas** | (módulo de caja) | Sesiones de caja, egresos, contratos de profesionales, comisiones y liquidaciones | `lib/finanzas*`, `SesionCaja`, `Egreso`, `ContratoProfesional`, `ReglaComisionServicio`, `Liquidacion`, `LiquidacionItem` |
| **Bodega** | (módulo de inventario) | Insumos, existencias por lote, movimientos, recetas por servicio y órdenes de compra a proveedores | `lib/bodega*`, `Insumo`, `Bodega`, `LoteInsumo`, `Existencia`, `MovimientoInventario`, `RecetaServicio`, `OrdenCompra`, `CotizacionProveedor` |
| **Reportes** | `/reportes` | Reportes por rango de fechas (producción, ingresos, etc.) | `lib/reportes*` |

### 5.4 CRM y seguimiento

| Módulo | Ruta | Qué hace | Lógica y datos clave |
|---|---|---|---|
| **CRM: leads** | `/crm/leads`, `/crm/leads/[id]` | Prospectos, actividades y origen | `lib/crm*`, `Lead`, `ActividadLead` |
| **CRM: secuencias** | `/crm/secuencias`, `/crm/secuencias/[id]` | Secuencias automáticas de contacto (correo, recordatorios) con pasos y ejecuciones | `lib/crm-motor*`, `SecuenciaCRM`, `PasoSecuencia`, `InscripcionSecuencia`, `EjecucionPaso` |
| **CRM: tareas y fidelización** | `/crm/tareas`, `/crm/fidelizacion` | Tareas del equipo y configuración de fidelización | `TareaCRM`, `ConfigFidelizacion` |
| **Seguimiento de pacientes** | `/seguimiento` | Recordatorios y seguimientos post-atención, intentos de contacto | `lib/seguimiento*`, `Seguimiento`, `IntentoContacto`, `Mensaje`, `PlantillaMensaje` |
| **Seguimiento de doctores** | `/seguimiento-doctores`, `/seguimiento-doctores/[doctorId]` | Relación con doctores remitentes: contactos, frecuencia de remisión y producción | `lib/seguimiento-doctores*`, `SeguimientoDoctor`, `ContactoDoctor`, `ConfigSeguimientoDoctor` |
| **Doctores** | `/doctores`, `/doctores/[id]` | Directorio de doctores remitentes, perfil y tarifas | `PerfilDoctor`, `DoctorPaciente` |
| **Notificaciones** | `/notificaciones` | Bandeja interna de avisos | `lib/notificaciones`, `lib/notificar` |

### 5.5 Administración del centro

| Módulo | Ruta | Qué hace | Lógica y datos clave |
|---|---|---|---|
| **Usuarios y roles** | `/usuarios`, `/perfil` | Invitaciones, roles, MFA (TOTP) y códigos de respaldo | `lib/usuarios*`, `lib/invitaciones`, `lib/permisos`, `lib/roles`; `User`, `Member`, `Invitation`, `TwoFactor` |
| **Ajustes** | `/ajustes` | Datos del centro, marca, tipo de centro y preferencias | `lib/marca`, `lib/tipo-centro`, `ConfigCentro` |
| **Integraciones** | `/integraciones`, `/integraciones/api`, `/integraciones/webhooks`, `/integraciones/conectores`, `/integraciones/pasarelas`, `/integraciones/facturacion` | Panel central de integraciones del centro | `lib/integraciones/*` |
| **API v1** | `/integraciones/api`, `api/v1/*` | API REST con tokens `dvk_…`: pacientes, órdenes, estudios, informes, citas, doctores, salas, catálogo. Trae OpenAPI en `api/v1/openapi.json` | `lib/api-*`, `TokenApi`, `ClaveIdempotencia`; límite de uso en `api-limite` |
| **Webhooks** | `/integraciones/webhooks` | Envía eventos del centro a sistemas externos, con reintentos | `lib/webhooks*`, `worker/src/webhooks.ts`, `Webhook`, `WebhookEntrega` |
| **Conectores de gestión de pacientes** | `/integraciones/conectores` | Sincroniza pacientes y citas desde un sistema externo hacia dent-view | `lib/conectores.ts`, `worker/src/sync-integraciones.ts`, `Integracion`, `VinculoExterno`; ver `docs/integraciones/conectores.md` |
| **Servidor MCP** | `api/mcp` | Permite que un asistente de IA consulte datos del centro. **Solo lectura**; usa los mismos tokens de la API | `docs/integraciones/mcp.md` |
| **Agenda pública** | (página pública de reservas) | Autoagendamiento de pacientes por enlace público | `ReservaPublica`, `ConfigAgendaPublica`, `ServicioProfesional` |
| **Solicitud de demo** | `/demo` | Formulario público de solicitud de demo | `lib/solicitud-demo*`, `SolicitudDemo` |

### 5.6 Plataforma (superadmin)

| Módulo | Ruta | Qué hace |
|---|---|---|
| **Centros** | `/plataforma/centros`, `/plataforma/centros/[id]` | Alta, suspensión y configuración de centros (`lib/plataforma*`, `lib/suspension`) |
| **Solicitudes de demo** | `/plataforma/solicitudes` | Gestión de solicitudes de demo |
| **Auditoría** | `/plataforma/auditoria` | Bitácora de eventos (`Evento`, inmutable) |
| **Superadministradores** | `/plataforma/superadmins` | Alta y baja de superadmins (exigen MFA) |

---

## 6. Módulos de fondo

### 6.1 Worker (`apps/worker`)

| Archivo | Qué hace |
|---|---|
| `index.ts` | Arranque y bucle principal |
| `scheduler.ts` | Tareas programadas |
| `dicom.ts` | Ingesta desde Orthanc: sondea `GET /changes?since=N` buscando `StableStudy`, hace upsert de `Estudio` en el centro `INGESTA_TENANT_SLUG`, asocia `Persona` y `PacienteTenant` por `PatientID` (cédula). Si el estudio trae un escaneo facial Carestream, sube la malla PLY a MinIO y guarda la clave en `Estudio.superficieKey` |
| `webhooks.ts` | Entrega de webhooks con reintentos |
| `sync-integraciones.ts` | Sincronización de conectores de gestión de pacientes |
| `cargar-muestras.ts` | Carga de muestras DICOM para pruebas y demo |

### 6.2 Tareas programadas (`apps/web/src/app/api/cron/*`)

El planificador del worker (`apps/worker/src/scheduler.ts`) llama por HTTP interno a estas rutas con `Authorization: Bearer CRON_SECRET`. Sin `CRON_SECRET` no arranca nada, y las colas de correo, el CRM y el seguimiento de doctores no se disparan solos. Cada tarea espera a que termine la anterior, así que no se solapan.

| Endpoint | Frecuencia | Qué dispara |
|---|---|---|
| `/api/cron/notificaciones` | cada 5 min | Envío de notificaciones pendientes |
| `/api/cron/crm` | cada 5 min | Pasos de las secuencias CRM |
| `/api/cron/fe` | cada 5 min | Reintentos y estado de facturación electrónica |
| `/api/cron/seguimiento-doctores` | periódica (temporizador propio) | Recordatorios de seguimiento a doctores |

### 6.3 Agente de ingesta (`apps/agente-ingesta`)

Corre en la PC del centro (Node 24, sin dependencias). Vigila las carpetas donde los equipos exportan estudios y los sube a `POST /api/ingesta` con el token de la estación.

- Espera a que cada archivo deje de cambiar (10 s por defecto) antes de subirlo.
- Sube DICOM (`.dcm` o sin extensión, reconocido por `DICM` en el byte 128) y `.zip`. Ignora `DICOMDIR` y ejecutables.
- Reintenta con espera exponencial (2 s a 5 min) ante fallos de red, 429 o 5xx.
- Lo subido va a `enviados`; lo rechazado (409, 413, 415, 422) va a `errores`, conservando la ruta relativa.
- Si se cae a medio envío, guarda el SHA-256 de cada archivo para reanudar sin duplicar.

---

## 7. Infraestructura y despliegue

### 7.1 Servicios de Compose

| Servicio | Imagen o build | Rol |
|---|---|---|
| `caddy` | `caddy:2` | Proxy HTTPS, rutas y `forward_auth` del visor |
| `postgres` | `postgres:17` | Base de datos principal y base de Orthanc |
| `minio`, `minio-init` | `bitnamilegacy/minio` | Almacenamiento S3; `minio-init` crea los buckets `S3_BUCKET_ORTHANC` (DICOM) y `S3_BUCKET_ESTUDIOS` (superficies y archivos de estudio) |
| `orthanc` | `orthancteam/orthanc` | Servidor DICOM con DICOMweb |
| `visor` | build del visor OHIF | Visor de imágenes en `/visor/` |
| `migrador` | build de `web` | Aplica migraciones con el dueño de la base y termina |
| `web` | build de `apps/web` | Aplicación Next.js (espera a que `migrador` termine) |
| `worker` | build de `apps/worker` | Ingesta, webhooks, integraciones |
| `mailpit` | `axllent/mailpit` | Buzón SMTP (pruebas y respaldo) |

### 7.2 Producción

- **Hosting:** una VM de GCP, proyecto `dent-view-asygnuz`, zona `us-east1-b`. Nombre de la VM: `dent-view`. Tipo `e2-small` (2 GB de RAM), disco de 30 GB, con swap de 2 GB.
- **Dominio:** `dentview.asygnuz.com`, apuntando a la IP estática reservada `dent-view-ip`.
- **Despliegue:** manual (Actions > Desplegar a GCP > Run workflow), con `.github/workflows/desplegar.yml`: pruebas, empaquetado, copia a la VM por `gcloud compute scp`, build y `docker compose up -d`, y verificación de que el sitio sirve el commit esperado. Las credenciales van por Workload Identity Federation; los secretos viven solo en `infra/.env` de la VM.
- **Operaciones:** `.github/workflows/operaciones.yml` ejecuta a mano pedidos de `infra/operaciones/pedido.json` (diagnóstico, respaldo, reiniciar demo, restablecer 2FA). Ver `infra/operaciones/README.md`.
- **Salud:** `.github/workflows/salud.yml` revisa producción cuando se lanza a mano. Si falla, el job falla y avisa por correo; tras dos chequeos seguidos fallidos abre (o actualiza) un issue "Caída de producción", que se cierra solo al recuperarse. Un fallo aislado durante un despliegue es esperado.
- **Respaldos:** `pg_dump` de `dentview` y `orthanc`, guardados en `/opt/backups` (modo 700) y verificados con `pg_restore --list`. Además, snapshots del disco de arranque.
- **Limpieza:** cron semanal `/etc/cron.d/dent-view-prune` (`docker builder prune -af`). Sin esta limpieza, el caché de build crece con cada despliegue.

Costos y decisiones de infraestructura del demo: ver las notas del proyecto. La VM actual no tiene calendario de snapshots propio: el respaldo depende de la operación `respaldo`.

---

## 8. Seguridad

Resumen de controles. Las auditorías completas están en `docs/seguridad/`.

- **Sesión:** Better Auth con cookies `__Secure-` en HTTPS. MFA TOTP obligatoria para `admin_tenant` y superadmin; códigos de respaldo que se muestran una vez.
- **Contraseñas:** las cuentas nuevas reciben un enlace de un solo uso (24 h) para fijar la contraseña. La recuperación responde igual exista o no el correo.
- **Datos sensibles:** llaves de pasarelas y conectores cifradas con AES-256-GCM. Las llaves nunca se devuelven a la interfaz.
- **Base:** la app no tiene superusuario; DDL solo lo aplica el `migrador`. La bitácora `Evento` y las tablas clínicas son de solo inserción.
- **Visor:** solo GET y HEAD; cada estudio pasa por autorización antes de servirse.
- **API y MCP:** tokens `dvk_…` con idempotencia en escrituras, límite de uso y respuesta 401 uniforme. El MCP es de solo lectura.
- **Pagos:** dent-view no toca datos de tarjeta; el pago ocurre en el checkout de la pasarela.
- **Orthanc:** nunca se publica; solo es accesible por la red interna a través de Caddy.

---

## 9. Pruebas y calidad

- **Unitarias:** Vitest, junto a los módulos de `apps/web/src/lib/*.test.ts` y `apps/worker/src/*.test.ts`. El CI corre tipos (`tsc --noEmit`) y pruebas unitarias antes de desplegar.
- **E2E:** Playwright en `apps/web/tests/e2e/`. Guarda el TOTP de los usuarios demo en `.auth/` (ignorado por git).
- **Reportes de QA:** `docs/qa/` (reporte E2E del 2026-11-20 y backlog de la oleada 2).
- **Auditorías:** `docs/seguridad/` (auditoría del 2026-11-20 y reauditorías de integraciones y oleada 3).

---

## 10. Dónde buscar cada cosa

| Pregunta | Dónde mirar |
|---|---|
| Qué modelo de datos hay | `packages/db/prisma/schema/*.prisma` y `docs/producto/*.md` |
| Qué pantalla existe | `apps/web/src/app/(app)/` |
| Qué endpoint existe | `apps/web/src/app/api/` y `api/v1/openapi.json` |
| Cómo se calcula algo | `apps/web/src/lib/<modulo>.ts` (con su `.test.ts`) |
| Qué puede hacer cada rol | `apps/web/src/lib/roles.ts` y `permisos.ts` |
| Cómo se despliega | `.github/workflows/desplegar.yml` e `infra/compose*.yaml` |
| Cómo se opera producción | `infra/operaciones/README.md` |
| Qué integraciones existen | `docs/integraciones/` |
