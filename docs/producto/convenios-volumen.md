# Convenios por volumen (Mesial Hub)

> **Aviso (visible en la configuración y en el tablero):** Este beneficio es un descuento comercial al cliente que compra los servicios. No es un pago por remitir pacientes. Valida el texto del convenio con tu asesor legal.

## Qué es y qué no es
- Es un **convenio comercial por volumen con el cliente que compra**: un doctor o consultorio que paga al centro los estudios de sus pacientes recibe un descuento o un **saldo a favor** sobre lo que él compró y pagó.
- **No** es una comisión ni un pago por remitir pacientes (Ley 35 de 1989; Ley 23 de 1981). El vocabulario del producto es «convenio», «beneficio», «saldo a favor» y «liquidación».
- El beneficio solo se genera sobre servicios facturados al pagador del convenio y **efectivamente pagados por él en dinero**. Nunca sobre cuentas que paga el paciente u otro tercero, ni sobre lo que se pagó con el propio saldo de convenio.
- Los convenios de EPS, prepagadas y pólizas no admiten beneficio por volumen (el servidor lo rechaza).

## Configuración (solo `admin_tenant`)
`/convenios/[id]`, tarjeta «Beneficio por volumen»:
- **Tipo**: `PORCENTAJE` (sobre lo pagado, redondeo hacia abajo) o `VALOR_FIJO` por estudio (multiplicado por la cantidad y nunca más que lo pagado).
- **Excepciones por servicio**: reemplazan el valor base y los tramos.
- **Tramos por volumen mensual**: «desde el estudio N del mes» usa otro valor (p. ej. base 5 %, desde el 11 el 8 %). El tramo se decide por el número de orden del estudio dentro del mes (no es retroactivo).
- **Forma de entrega**: `DESCUENTO_EN_FACTURA` o `SALDO_A_FAVOR`.
- **Vigencia** desde/hasta (según la fecha del pago), **tope mensual** opcional y **doctor que paga** opcional (sus cuentas «a cargo del doctor» suman al mismo convenio; saldo y movimientos se ven también en su ficha).
- **Versionado**: cada guardado sube `version`. Cada movimiento guarda una copia de la regla usada (versión, tipo, valor, origen base/tramo/excepción, entrega, tope): cambiar la regla jamás altera lo ya generado.

## Generación
`sincronizarBeneficiosFactura` (`lib/convenio-beneficio-servidor.ts`) se llama tras cada pago manual, pago de pasarela, aplicación de anticipo, anulación de pago y aplicación de saldo. Es idempotente y deja el libro en el estado que corresponde:
- Cuenta `PAGADA` del pagador con convenio activo y sin movimientos vigentes: un movimiento por servicio pagado (paciente, orden, servicio, fecha de pago, valor pagado, regla, beneficio).
- Cuenta que deja de estar pagada (pago anulado) o convenio apagado: cada movimiento vigente pasa a `REVERSADO` y se inserta un **asiento contrario** (`REVERSA`, valor negativo). Nunca se borra.
- Idempotencia en dos capas: la sincronización no hace nada si ya hay movimientos vigentes, y un índice único parcial en la base (`facturaItemId` donde `tipo = BENEFICIO` y `estado <> REVERSADO`) impide duplicados aunque dos procesos corran a la vez. Los cambios de estado usan `updateMany` condicionado.
- Pago parcial con saldo de convenio: la base de cada servicio es proporcional a la parte pagada en dinero.

## Liquidación mensual y uso del saldo
- Una liquidación por convenio y mes (`ABIERTA` → `CERRADA`). Los movimientos nacen `GENERADO`; al cerrar pasan a `LIQUIDADO` y queda el total neto. Un mes cerrado no recibe movimientos tardíos: van al primer mes siguiente abierto. Cada liquidación tiene responsable y notas de seguimiento.
- **Saldo disponible** = liquidado (cerrado) + reversas aún abiertas (restan de inmediato) − aplicado, nunca negativo.
- `SALDO_A_FAVOR`: en una cuenta abierta del mismo pagador, el admin usa «Aplicar saldo de convenio»: crea un pago con medio `SALDO_CONVENIO` por lo que alcance sin pasar del saldo ni de lo que falta por pagar, y registra la aplicación. Si el pago se anula, la aplicación se **revierte** (no se borra) y el saldo vuelve.
- `DESCUENTO_EN_FACTURA`: al crear una cuenta del pagador, el saldo disponible se aplica automáticamente como descuento por ítem, hasta el **50 %** de la cuenta (el resto queda para las siguientes). Se ve en la columna «Descuento por volumen» de la cuenta y se registra la aplicación; si la cuenta se anula, vuelve al saldo. La factura electrónica ya soporta descuento por línea.
- Estado `APLICADO` de un movimiento: el saldo aplicado cubre por completo, en orden de llegada, los movimientos liquidados.

## Consultas (`/convenios/beneficios`)
- **Acceso: solo `admin_tenant`** (decisión: el saldo es información comercial del convenio; es lo más simple y seguro). Recepción no tiene acceso a la pantalla ni al CSV; sí ve el badge «Convenio con beneficio por volumen» en la orden y la cuenta, sin montos. Doctores remitentes y especialistas no ven nada.
- Tablero: generado (neto), liquidado, por liquidar, aplicado y saldo disponible; tabla por mes con saldo acumulado; clientes con mayor beneficio. Por construcción: generado = liquidado + por liquidar.
- Movimientos con filtros por mes, cliente, estado y servicio; **CSV** (`/convenios/beneficios/exportar`, mismos filtros, UTF-8 con BOM, neutraliza fórmulas). Detalle por cliente en `/convenios/beneficios/[id]` con liquidaciones, seguimiento, aplicaciones y pacientes atendidos.
- **Sin contenido clínico**: solo nombre del paciente, servicio y valores.

## Seguridad y auditoría
- Todo filtra por `organizationId` (sin RLS); acciones solo con `exigirContexto(ADMIN)`; ids sin FK a facturas/servicios/pacientes en el libro.
- Eventos (`registrarEvento`, solo ids y montos): `convenio.beneficio_configurado`, `_generado`, `_reversado`, `convenio.saldo_aplicado`, `convenio.descuento_aplicado`, `convenio.liquidacion_cerrada`, `convenio.liquidacion_seguimiento`, `convenio.beneficio_exportado`.
- Migración aditiva `20261201000000_convenios_beneficio` (tablas nuevas, un valor de enum `SALDO_CONVENIO` y dos índices únicos parciales).

## Límites conocidos
- Una nota crédito sobre una cuenta ya pagada no reduce el beneficio ya generado (la reversa ocurre al anular el pago, no al emitir la nota).
- Los tramos son por orden del estudio dentro del mes (no retroactivos) y el mes es el de la liquidación abierta que recibe el movimiento.
- Un doctor solo puede estar ligado a un convenio con beneficio.
- El descuento en factura solo se aplica al crear la cuenta; no se recalcula si el saldo cambia después.

## Pruebas
- `src/lib/convenio-beneficio.test.ts`: cálculo (porcentaje, fijo, tramos, excepción, tope, vigencia, regla congelada, base pagada, totales, saldo sin pasarse).
- `src/lib/convenio-beneficio-servidor.test.ts`: libro contra Postgres real (generación, idempotencia, reversión, re-pago, cierre, aplicación de saldo y su reversión, regla congelada, descuento en factura); corre con `TEST_DATABASE_URL`.
- E2E `tests/e2e/46-convenios-beneficio.spec.ts`.
- Demo: `apps/web/scripts/demo/convenios-beneficio.ts` y su verificación en `verificar.ts`.
