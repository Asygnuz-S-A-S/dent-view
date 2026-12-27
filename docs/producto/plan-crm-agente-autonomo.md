# Plan CRM centralizado con agente de IA (reemplaza las fases del plan del 2026-11-24)

## 1. Qué cambia frente a noviembre

| Noviembre | Ahora | Por qué |
|---|---|---|
| CRM solo en odontología | También `CENTRO_RADIOLOGICO`; el lead es `PACIENTE` o `DOCTOR` | Decisión 1 |
| Etapa del lead manual | La etapa sigue a la `Cita` | Decisión 1. `Lead` no tiene vínculo con `Cita`, y solo `agenda/actions.ts:29` y `agenda-servicio.ts:70` escriben su estado |
| Modo APROBACION con borradores | Autónomo, con interruptor por conversación | Decisión 2. Las guardas ya no dejan borrador: apagan y escalan |
| Llave de plataforma; BYOK en F3 | BYOK desde v1, solo Anthropic | Decisión 4 |
| Haiku/Sonnet 5.5 con enrutamiento | Un modelo por centro: `claude-haiku-5-5` por defecto, `claude-sonnet-5-6` opcional | Menos piezas. Opus 5.6 y Fable exigen retención de 30 días |
| Worker con cola + SSE/LISTEN | `after()` de Next tras el webhook, barrido por cron, bandeja con sondeo cada 5 s | VM de 2 GB |
| Versiones de agente, evals, pgvector, memoria | Fuera. Skills = texto con plantillas + "Probar" | Decisión 5 |
| Tech Provider en F3 | El trámite arranca ya | Decisión 3: sin él no hay botón "Conectar" |
| Sin Ads | Leads de Meta y Google + devolución del resultado | Decisión 3 |
| Identidad por teléfono | Por `(canal, idExterno)` | WhatsApp puede omitir el teléfono y enviar solo BSUID |

## 2. Fases

Las fases 1 a 3 se prueban sin cuentas de Meta ni Google. Rutas relativas a `/Users/andres/Documents/Asygnuz/dent-view-r2/`.

**F1. CRM para radiología y lead↔cita (sin IA)**
- Datos: `Lead.tipo`, `Lead.doctorId?`, `Lead.tieneOrden?`, `Cita.leadId?` con índice; disparadores `CITA_NO_ASISTIDA` y `CITA_ATENDIDA`.
- Archivos: `apps/web/src/lib/tipo-centro.ts` (quitar `crm` de radiología), `lib/crm.ts` (etiquetas por tipo: "Cita agendada", "Atendido"), `lib/crm-motor-datos.ts` (nueva `sincronizarLeadConCita`, reutiliza `cambiarEtapaLead`), `lib/agenda-servicio.ts`, `app/(app)/agenda/actions.ts`, `app/api/cron/crm/route.ts`.
- Pantallas: botón "Agendar" en la ficha del lead (abre el formulario de cita existente); filtro Pacientes/Doctores; lista "¿Asistieron?" con Sí / No / Reagendó.
- Pruebas: cada transición de la sección 3, aislamiento por `organizationId`, 404 para `doctor_remitente`.
- Terminado: marcar una cita mueve el lead y crea la tarea sin tocar el CRM.

**F2. Bandeja, chat web y agente autónomo BYOK**
- Datos (nuevo `schema/chat.prisma`):
  - `CanalCentro`: tipo `WEB|SIMULADO|WHATSAPP|…`, credenciales cifradas.
  - `Conversacion`: `leadId`, `agente`, `motivoApagado`, contadores de mensajes y costo.
  - `MensajeChat`: `@@unique([canalId, idExterno])` de entrada y `claveEnvio` única de salida.
  - `CredencialIA`: una por centro, llave con `cifrar()`, `ultimos4`, `topeMensualUsd`.
  - `ConfigAgente` y `EjecucionAgente` (tokens y costo, sin texto).
- Archivos: `lib/chat/{entrada,agente,reglas,herramientas,simulador}.ts`, `app/(app)/crm/bandeja/`, `app/(app)/crm/agente/`, `app/(publico)/chat/[canalId]/`, `app/api/chat/[canalId]/route.ts`, `lib/rutas-publicas.ts`, `infra/Caddyfile.rutas` (CSP del iframe). Dependencia nueva: `@anthropic-ai/sdk`, con bucle manual de Messages API.
- Herramientas del agente: `consultar_catalogo`, `consultar_horario`, `guardar_lead`, `escalar_a_humano`. No existe ninguna que lea historia, informes o estudios.
- Reglas en código (`reglas.ts`):
  - Urgencia por palabras clave antes de llamar al modelo.
  - Presentación fija como asistente virtual.
  - Todo monto de la respuesta debe existir en el catálogo; si no, no se envía y se escala.
  - Mensajes y skills entran delimitados como datos.
  - `stop_reason: "refusal"` o error escala.
- Pantallas: "Conectar IA" (pegar llave, "Probar", queda `••••1234`, tope mensual); bandeja de dos columnas con interruptor "Asistente: encendido/apagado" y su motivo; "Probar el asistente" (canal simulado).
- Pruebas: proveedor de guion determinista, duplicados, carrera equipo/agente, topes, inyección, llave inválida.
- Terminado: una conversación en el chat web crea el lead, responde sola y se apaga al pedir humano.

**F3. Skills y agendar desde el chat**
- Datos: `SkillAgente` (`nombre`, `audiencia PACIENTE|DOCTOR`, `instrucciones` ≤ 2.000 caracteres, `activa`).
- Archivos: `lib/agenda-huecos.ts` (primer cálculo de huecos con `HorarioAtencion`, `ExcepcionHorario`, `ServicioSala`), `app/(app)/ajustes/agenda-publica/` (horarios), herramientas `consultar_disponibilidad` y `agendar_cita`.
- `agendar_cita` crea la `Cita` con `leadId` y sin paciente (`pacienteId` ya es opcional). Recepción completa los datos al llegar. Si el `EXCLUDE` rechaza el hueco, ofrece otro.
- Pantallas: tarjetas de skill con plantillas ("Experto en ortodoncia", "Atención a doctores remitentes") y vista previa.
- Pruebas: huecos (festivos, cruces, anticipación) y una skill maliciosa que no logra saltar los límites.
- Terminado: el agente agenda y F1 mueve el lead.

**F4. WhatsApp Cloud API.** Webhook único `app/api/canales/meta/route.ts` con `X-Hub-Signature-256`, que resuelve el centro por `phone_number_id`; límite de 3 MB en Caddy (`MAX_CUERPO` actual es 256 KB); `IdentidadCanal`. Se prueba con el simulador firmado.

**F5. Leads de anuncios.** Meta `leadgen` (webhook → Graph con `leadgen_id`) y Google lead form en `app/api/canales/google/[canalId]/route.ts`: valida `google_key` del cuerpo, deduplica por `lead_id`, ignora `is_test`, responde `{}`. Campos nuevos en `Lead`: `campania`, `anuncio`, `gclid`, `metaLeadId`. Reporte por origen.

**F6. Messenger/Instagram y devolución de conversiones.** Meta Conversions API con `metaLeadId`; Google por Data Manager API. Se disparan al pasar a agendado o ganado.

## 3. Máquinas de estados

**Agente por conversación** (`ENCENDIDO` al crearse):
- Se apaga por: `escalar_a_humano` (lo pide o no sabe), urgencia, mensaje del equipo desde la bandeja (misma transacción), tope de mensajes o gasto, llave inválida o dos errores seguidos, `noContactar`.
- Solo lo enciende un usuario de gestión con "Reactivar". No hay temporizador.

Casos borde:
- El equipo escribe mientras el agente genera: se revalida el estado bajo advisory lock antes de enviar y se descarta la respuesta.
- Webhook repetido: lo frena el índice único.
- Al apagarse envía un único texto fijo y crea una `TareaCRM`.
- Fuera de horario: lo dice y deja la tarea.
- Conversación resuelta y mensaje nuevo: conversación nueva, agente encendido.

**Lead↔Cita** (se recalcula desde el estado actual; idempotente):

| Cita | Lead |
|---|---|
| Creada, `PROGRAMADA` o `CONFIRMADA` | `VALORACION_AGENDADA` |
| `LLEGO`, `EN_ATENCION` | Solo actividad |
| `ATENDIDA` | Odontología `VALORACION_REALIZADA`; radiología `GANADO` |
| `NO_ASISTIO`, `CANCELADA` | `CONTACTADO` + tarea "Reagendar" + secuencia |

Casos borde:
- Lead ya `GANADO` o `PERDIDO`: solo actividad.
- Varias citas: manda la activa más reciente.
- Corrección `NO_ASISTIO` → `ATENDIDA`: se recalcula y cancela la secuencia.
- Reprogramar: sin cambio.
- Cita sin `leadId` pero con paciente que tiene lead abierto: se enlaza.
- Cita vencida sin marcar: el cron crea "¿Asistió?" y nunca marca sola.

## 4. Fuera del código, en orden

1. Publicar el rediseño.
2. Definir `CIFRADO_SECRETO` en producción. Hoy cae a `BETTER_AUTH_SECRET`; rotarlo borraría todas las llaves.
3. Iniciar ya la verificación del negocio en Meta y la solicitud de Tech Provider / App Review.
4. Cuenta Anthropic de pruebas y documentar al centro cómo crear su llave.
5. Aviso de privacidad y DPA (transmisión a Anthropic y Meta).
6. Centro piloto con WABA y número.
7. Proyecto de Google Cloud con Data Manager API.

## 5. Verificado

- **WhatsApp**: webhooks hasta 3 MB, reintentos hasta 7 días, permisos `whatsapp_business_messaging` y `whatsapp_business_management`, BSUID con teléfono omitible ([Meta](https://developers.facebook.com/docs/whatsapp/cloud-api/guides/set-up-webhooks)).
- **Términos de WhatsApp**: la cláusula 4.7 prohíbe la IA de propósito general como función principal; en 4.2 Meta no asume obligaciones sobre datos de salud; actualizados el 23-09-2026 ([Meta](https://www.facebook.com/legal/Meta-Terms-for-WhatsApp-Business-Platform)).
- **Meta Lead Ads**: `leads_retrieval` y `pages_manage_metadata`; el aviso trae `leadgen_id`, `page_id`, `form_id`, `ad_id` ([Meta](https://developers.facebook.com/docs/marketing-api/guides/lead-ads/retrieving)).
- **Conversion Leads**: pide unos 200 leads al mes, carga diaria y Lead ID de 15 a 17 dígitos ([Meta](https://developers.facebook.com/docs/marketing-api/conversions-api/conversion-leads-integration)). Pocos centros llegarán a ese volumen, por eso va en F6.
- **Google lead form**: campos, `google_key`, 200 con `{}`, solo reintenta 5XX ([Google](https://developers.google.com/google-ads/webhook/docs/implementation)).
- **Conversiones offline de Google**: la Google Ads API no acepta nuevos adoptantes desde el 15-06-2026; va por Data Manager API ([Google](https://developers.google.com/ads/blog/posts/2026/05/changes-to-offline-click-conversion)).
- **Anthropic**: `claude-haiku-5-5` a US$0,10/0,50 por MTok y `claude-sonnet-5-6` a US$2/10 ([Anthropic](https://platform.claude.com/docs/en/about-claude/pricing)).

## 6. Riesgos y no verificado

No verificado:
- Si `leads_retrieval` y mensajería exigen App Review o acceso avanzado. La página no lo dice; lo asumo.
- La carga exacta de la Conversions API (la página dio 404).
- Ventana de 24 h y plantillas de WhatsApp.
- La prohibición de pedir documento que citaba el plan anterior.
- La retención de 30 días de Opus 5.6 y Fable: viene de la referencia local, no de la página en vivo.
- `after()` en el despliegue actual.
- Si `integraciones/sincronizar.ts` escribe estados de cita por otra vía.
- No ejecuté nada ni leí `.env`.

Riesgos:
- Meta decide a discreción qué es "IA de propósito general".
- El paciente puede escribir síntomas aunque no se le pidan.
- El costo depende de la llave del centro.
- El cálculo de huecos es código nuevo sin precedentes en el repo.
- `ALTER TYPE … ADD VALUE` necesita migración aparte.

## 7. Decisiones para Andrés

1. **¿Una app de Meta de Asygnuz o una por centro?** Recomiendo la de Asygnuz e iniciar el trámite hoy; el piloto pega credenciales con ayuda.
2. **¿Solo Anthropic en v1, con Haiku 5.5 por defecto?** Recomiendo sí; OpenAI cuando un centro lo pida.
3. **¿En radiología `ATENDIDA` pasa a `GANADO` automáticamente?** Recomiendo sí.
4. **¿Recepción ve la bandeja con el texto libre del paciente?** Recomiendo sí, con los adjuntos del chat ocultos en v1 y el agente sin resumir nada clínico.

### Critical Files for Implementation
- /Users/andres/Documents/Asygnuz/dent-view-r2/apps/web/src/lib/crm-motor-datos.ts
- /Users/andres/Documents/Asygnuz/dent-view-r2/apps/web/src/lib/agenda-servicio.ts
- /Users/andres/Documents/Asygnuz/dent-view-r2/apps/web/src/lib/tipo-centro.ts
- /Users/andres/Documents/Asygnuz/dent-view-r2/packages/db/prisma/schema/crm.prisma
- /Users/andres/Documents/Asygnuz/dent-view-r2/apps/web/src/app/api/integraciones/entrada/[integracionId]/route.ts

---

# Revisión y diseño corregido (manda sobre lo anterior)

**Veredicto: la fase 1 no está lista como está escrita; sí con el diseño de la sección 2.** Solo leí código: no ejecuté pruebas ni toqué la BD.

## 1. Fallos del plan (comprobados en código, salvo aviso)

**Críticos**
1. **Agendar daría el lead por ganado.** La cita exige paciente (`agenda-servicio.ts:13`) y `convertirEnPaciente` pasa el lead a `GANADO` (`crm/actions.ts:204`). Como el plan ignora los leads ganados, la cita nunca lo movería.
2. **Hay una tercera escritura de citas.** `integraciones/sincronizar.ts:80` crea citas con estado.
   - También corre en el worker, cuya imagen solo copia algunos archivos (`apps/worker/Dockerfile`). Importar ahí `crm-motor-datos` lo rompería.
   - Una cita importada no se vuelve a actualizar (`:74`), así que su asistencia se marca a mano.

Mapa completo de escrituras:

| Origen | Qué hace |
|---|---|
| `agenda-servicio.ts:70-71` | Edita y crea (agenda y `api/v1/citas/route.ts:40`) |
| `agenda/actions.ts:29` | Marca "Llegó" |
| `sincronizar.ts:80` | Importa |
| `seed-demo-centro.ts:178`, `demo/remisiones.ts:117` | Semillas |
| MCP y cron | Solo leen citas |

**Altos**

3. **La tabla de estados retrocede leads.** Uno en `PROPUESTA` bajaría a "agendada". Además, "recalcular" contradice "ganado: solo actividad": un `ATENDIDA` marcado por error quedaría ganado.
4. **El cron no cubre todos los centros.** `centrosConCrm` solo devuelve los que tienen secuencias o fidelización activas.
5. **Reprogramar a otro día no existe.** El diálogo guarda con la fecha de la página (`agenda-dia.tsx`, `CitaDialog`).
6. **"Lead nuevo" seguiría escribiendo a quien ya agendó.** Solo se cancela al ganar o perder (`crm-motor.ts:125-130`), aunque `crm.ts:208` promete lo contrario.

**Medios**

7. **Fuga al especialista.** El filtro "Interés" lista los intereses de todo el centro (`crm/leads/page.tsx:36,69`).
8. **Conversión inflada.** El panel cuenta como convertido todo lead con `pacienteId` (`crm-datos.ts:65`).
9. **"Marcar perdido" desaparece** si el lead tiene paciente (`leads/[id]/page.tsx:96`).

**`cambiarEtapaLead`**
- No viola restricciones: no hay `CHECK` sobre `Lead`.
- No duplica secuencias: hay clave única e inserción con `skipDuplicates`.
- No bloquea la fila ni protege los leads cerrados.

**Roles**
- `doctor_remitente` recibe 404 en páginas y acciones.
- Recepción ve todos los leads y sus notas libres.
- El especialista ve solo sus leads, salvo el punto 7.

**Radiología**
- El único bloqueo funcional es `tipo-centro.ts:38`; el menú se deriva de ahí.
- Sobran los disparadores de valoración y de plan de tratamiento, cuyos módulos no existen en radiología.

**Pruebas que esperan el CRM bloqueado**
- Unitarias: `tipo-centro.test.ts:10`, `sesion.test.ts:18`, `menu-perfil.test.ts:43`.
- E2E: `23-qa-integraciones:101`, `36-inicio-perfil:85-90`.
- Producción: `humo-produccion:188,198,199,203`.
- No encontré semillas que lo exijan.

**`after()`**
- Sirve: la guía local de Next lo admite autoalojado con `next start`. Supongo lo mismo para `server.js` standalone, que es un proceso persistente.
- No es una cola durable: un corte pierde el trabajo. `infra` no define `stop_grace_period`.

## 2. Fase 1 corregida

**Se elimina:** `doctorId`, `tieneOrden`, los dos disparadores nuevos y la tarea "¿Asistió?" del cron. Nada pedido los necesita: basta una lista consultada y la tarea "Reagendar cita".

**Migración única, aditiva**
- `enum TipoLead { PACIENTE DOCTOR }` y `Lead.tipo` con defecto `PACIENTE`.
- `Cita.leadId String?`, FK `ON DELETE SET NULL`, `@@index([leadId])`.

**Lógica**
- `crm.ts`:
  - Etiquetas para todos los tipos: "Cita agendada" y "Cita atendida".
  - Función pura `etapaSegunCitas`, que mira todas las citas del lead:

| Citas del lead | Etapa | Solo desde |
|---|---|---|
| Alguna `ATENDIDA` | Radiología `GANADO` | Cualquier etapa abierta |
| Alguna `ATENDIDA` | Odontología `VALORACION_REALIZADA` | Nuevo, contactado, agendada |
| Alguna activa | `VALORACION_AGENDADA` | Nuevo, contactado* |
| Ninguna activa ni atendida | `CONTACTADO` | Agendada* |

  \* También desde atendida o ganado si esa etapa la puso una cita: último `CAMBIO_ETAPA` con `automatica` y `autorId`. `PERDIDO` nunca cambia.

- `crm-motor.ts`: pasar a agendada cancela `LEAD_NUEVO`.
- `crm-motor-datos.ts`:
  - `sincronizarLeadConCita(tx, …)` enlaza la cita con el lead abierto más reciente del paciente, de tipo `PACIENTE` y creado antes del inicio de la cita. Bloquea el lead con `FOR UPDATE` y recalcula.
  - Si cambió el paciente de la cita, recalcula también el lead anterior.
  - Crea una sola tarea "Reagendar cita" si faltó o canceló sin otra cita activa. La cierra al reagendar y la omite con `noContactar`.
  - `conciliarCitasDeLeads()` enlaza citas sin lead de los últimos 7 días o futuras.
- `agenda-servicio.ts`: llama a la sincronización dentro de la transacción. Nueva `cambiarEstadoCita`, condicionada al estado previo.
- `agenda/actions.ts`: `marcarLlegada` usa esa función. Nueva `marcarAsistencia` (`ATENDIDA`, `NO_ASISTIO`, `CANCELADA`). Revalida `/crm`.
- `api/cron/crm/route.ts`: concilia antes del bucle, con su propio `try`.
- `crm/actions.ts`:
  - `tipo` en el alta y la edición.
  - `convertirEnPaciente` acepta `paraAgendar`: crea o vincula el paciente sin ganar el lead ni cancelar secuencias.
  - Rechaza leads `DOCTOR`; `resolverOrigen` de presupuestos, también.
- `crm-datos.ts`: filtro por tipo; convertidos = `GANADO`.
- `leadId` nunca se acepta del cliente ni de la API.

**Pantallas**
- **Ficha:** "Agendar cita" pide documento si falta y abre `/agenda?paciente=<id>`, que ya existe. Añade tarjeta de citas. "Marcar perdido" sale en todo lead abierto.
- **Leads:** selector y filtro Pacientes/Doctores en radiología. Intereses limitados con `alcanceLeads`.
- **Tareas:** sección "¿Asistieron?" con citas vencidas sin cerrar, según `alcanceLeads`. Botones Sí, No y Reagendar (cancela y abre la agenda).
- **Secuencias:** ocultar disparadores y plantillas de módulos no habilitados.
- **Panel:** "ganados" en vez de "ya son pacientes".

**Bordes:** dos leads del mismo paciente, segunda cita tras una atendida, corrección en ambos sentidos, doble clic, cruce rechazado (el lead no cambia), cita de otro centro y lead cerrado.

**Pruebas**
- Unitarias: matriz completa de `etapaSegunCitas` y cancelación de `LEAD_NUEVO`. Actualizar las tres citadas.
- Con BD: enlace, cambio de paciente, tarea única, corrección, aislamiento por centro y conciliación de importadas.
- E2E en radiología:
  - Lead → agendar → "No" → contactado con tarea → reagendar → "Sí" → ganado.
  - Lead doctor sin "Agendar".
  - 404 para remitente y laboratorio.
  - Especialista sin intereses ajenos.
- Actualizar las E2E y las de producción citadas. Repetir `05-agenda`, `20-crm` y `31-presupuestos`.

**Terminado:** ese recorrido funciona en radiología. En odontología termina en "Cita atendida". Una cita creada por API o importada también se enlaza. Lint, tipos y pruebas en verde.

## 3. Seguridad para las fases 2 y 3

- **Citas sin paciente:** hoy no se pueden editar ni cerrar en la agenda (`esquemaCita`). Resolverlo antes de `agendar_cita`, con tope por conversación.
- **Identidad:** no fusionar con un lead o paciente por un teléfono escrito en el chat. El centro sale de la conversación, nunca del modelo.
- **Skills y llave:** solo administrador. La llave no se devuelve ni se registra en errores. `CIFRADO_SECRETO` es requisito previo.
- **Precios:** comparar montos no cubre cifras en palabras ni promesas; insertarlos desde el catálogo.
- **Urgencias:** las palabras clave no bastan; ante la duda, escalar.
- **Chat público:** token aleatorio con hash, límites por IP y centro, aviso y autorización antes de enviar datos a Anthropic, y plazo de retención.
- **Iframe:** excepción de CSP solo en `/chat/*`, con dominios autorizados por centro (`Caddyfile.rutas:68` hoy usa `'none'`).
- **Durabilidad y gasto:** guardar el mensaje antes de `after()`, reservar presupuesto antes de llamar y no retener el bloqueo durante la llamada.
- **Bandeja:** `exigirModulo` en cada página y acción. Mostrar texto libre a recepción choca con `b9dce12` (recepción sin contenido clínico).

## 4. Qué falta para implementar

Andrés debe confirmar dos cosas:
1. **¿En radiología, `ATENDIDA` pasa a `GANADO`?** Recomiendo sí.
2. **¿Se pide el documento al agendar?** Recomiendo sí: la agenda ya exige paciente.

Con eso, la fase 1 queda lista. Hay cambios sin commit en `agenda-dia.tsx`, `alta-lead.tsx`, `comun.tsx` y `editor-secuencia.tsx`; el implementador debe conservarlos.

**No revisé:** las fuentes externas de Meta, Google y Anthropic, ni el estado real de producción.
**Riesgo:** la conversión histórica del panel puede bajar al contar solo los ganados.
