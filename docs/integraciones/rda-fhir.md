# RDA en HL7 FHIR R4 (conector desactivado)

dent-view exporta el Resumen Digital de Atención (RDA) de una evolución firmada como un Bundle FHIR R4 de tipo `document` y lo valida de forma estructural y local. El envío a la plataforma IHCE está desactivado hasta que el prestador entregue credenciales. El tablero de cumplimiento dice "Exportable y validado localmente; envío desactivado por falta de credenciales", nunca "cumple".

## Alcance y límites

- Validación estructural sobre FHIR R4 base (sin librería FHIR). No se usan perfiles oficiales de MinSalud: `urn:dent-view:*` y `SISTEMA_CUPS` son URI no oficiales, a reemplazar cuando se publiquen.
- Fuera de alcance: envío real, tabla nueva, otros tipos de atención.

## Piezas (`apps/web/src/lib/rda/`)

| Archivo | Qué hace |
|---|---|
| `mapear.ts` | Puro. `mapearRda(entrada, ahora)` arma el Bundle: Composition (primero), Patient, Practitioner, Organization (con código REPS), Encounter, Condition (CIE-10), Procedure (CUPS). Ids `urn:uuid` deterministas. La narrativa se escapa para XHTML. Lanza `ErrorMapeoRda` con todo lo que falta |
| `validar.ts` | `validarRda(bundle)` con zod: bdl-9/10/11, cmp-1, `Encounter.class`, formatos de fecha, `fullUrl` únicos y referencias resueltas |
| `conector.ts` | Interfaz `ConectorRda`, `HOSTS_IHCE` (vacío) y `MENSAJE_DESACTIVADO` |
| `conectores/desactivado.ts` | Por defecto. Nunca llama a la red: responde "desactivado: faltan credenciales del prestador" |
| `conectores/simulado.ts` | Solo local: `RDA_SIMULADO=1` y `BETTER_AUTH_URL` en localhost. Sin red |
| `registro.ts` | `conectorRda()`, `registrar`/`quitar` (pruebas) |
| `servicio.ts` | `exportarRda` (todo filtrado por `organizationId`, verifica el hash de integridad) y `enviarRda` |

Ruta: `GET /api/rda/[evolucionId]` (solo admin_tenant y especialista, módulo evolución; 404 para los demás roles y otros centros; 422 con la lista `faltan` si es un borrador o falta el código del prestador, un diagnóstico CIE-10 o el documento del paciente). Cada exportación registra el Evento `rda.exportada` y el acceso `acceso.rda`, solo con ids y folio (nada clínico). El evento no se publica a webhooks.

## Agregar un conector real

1. Un archivo en `conectores/` que implemente `ConectorRda` con `activo: true`.
2. Declarar sus hosts en `HOSTS_IHCE` y llamar siempre por `llamarApi(HOSTS_IHCE, …)` de `lib/fe/proveedor.ts` (https, host fijo, sin redirecciones: anti-SSRF).
3. Sumarlo a la lista de `registro.ts` y decidir cuándo `conectorRda()` lo elige (credenciales del prestador).
4. Pasar el estado del conector a `EntradaCumplimiento` para que el tablero deje de usar el texto fijo.

`RDA_SIMULADO` no está en `infra/compose.yaml`; agrégalo allí solo para probar el envío simulado en el stack.
