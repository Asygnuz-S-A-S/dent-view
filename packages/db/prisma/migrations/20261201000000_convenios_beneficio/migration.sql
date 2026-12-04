-- Convenios por volumen (beneficio comercial al cliente que compra). Aditiva: tablas nuevas y un valor de enum.
-- CreateEnum
CREATE TYPE "TipoBeneficio" AS ENUM ('PORCENTAJE', 'VALOR_FIJO');

-- CreateEnum
CREATE TYPE "EntregaBeneficio" AS ENUM ('DESCUENTO_EN_FACTURA', 'SALDO_A_FAVOR');

-- CreateEnum
CREATE TYPE "EstadoLiquidacionBeneficio" AS ENUM ('ABIERTA', 'CERRADA');

-- CreateEnum
CREATE TYPE "EstadoMovimientoBeneficio" AS ENUM ('GENERADO', 'LIQUIDADO', 'APLICADO', 'REVERSADO');

-- CreateEnum
CREATE TYPE "TipoMovimientoBeneficio" AS ENUM ('BENEFICIO', 'REVERSA');

-- CreateEnum
CREATE TYPE "FormaAplicacionBeneficio" AS ENUM ('PAGO', 'DESCUENTO');

-- AlterEnum
ALTER TYPE "MedioPago" ADD VALUE 'SALDO_CONVENIO';

-- CreateTable
CREATE TABLE "ConvenioBeneficio" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "convenioId" TEXT NOT NULL,
    "doctorId" TEXT,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "version" INTEGER NOT NULL DEFAULT 1,
    "tipo" "TipoBeneficio" NOT NULL,
    "valor" DECIMAL(12,2) NOT NULL,
    "entrega" "EntregaBeneficio" NOT NULL,
    "vigenteDesde" DATE,
    "vigenteHasta" DATE,
    "topeMensual" INTEGER,
    "tramos" JSONB,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ConvenioBeneficio_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReglaBeneficioServicio" (
    "id" TEXT NOT NULL,
    "beneficioId" TEXT NOT NULL,
    "servicioId" TEXT NOT NULL,
    "tipo" "TipoBeneficio" NOT NULL,
    "valor" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "ReglaBeneficioServicio_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LiquidacionBeneficio" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "convenioId" TEXT NOT NULL,
    "mes" TEXT NOT NULL,
    "estado" "EstadoLiquidacionBeneficio" NOT NULL DEFAULT 'ABIERTA',
    "total" INTEGER,
    "responsableId" TEXT,
    "notas" TEXT,
    "cerradaEn" TIMESTAMP(3),
    "cerradaPorId" TEXT,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LiquidacionBeneficio_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MovimientoBeneficio" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "convenioId" TEXT NOT NULL,
    "liquidacionId" TEXT NOT NULL,
    "mes" TEXT NOT NULL,
    "tipo" "TipoMovimientoBeneficio" NOT NULL DEFAULT 'BENEFICIO',
    "estado" "EstadoMovimientoBeneficio" NOT NULL DEFAULT 'GENERADO',
    "facturaId" TEXT NOT NULL,
    "facturaItemId" TEXT,
    "pacienteId" TEXT,
    "ordenId" TEXT,
    "servicioId" TEXT,
    "servicioNombre" TEXT NOT NULL,
    "cantidad" INTEGER NOT NULL DEFAULT 1,
    "valorServicio" INTEGER NOT NULL,
    "beneficio" INTEGER NOT NULL,
    "regla" JSONB NOT NULL,
    "reversaDeId" TEXT,
    "fechaPago" TIMESTAMP(3) NOT NULL,
    "creadoPorId" TEXT,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MovimientoBeneficio_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AplicacionBeneficio" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "convenioId" TEXT NOT NULL,
    "facturaId" TEXT NOT NULL,
    "forma" "FormaAplicacionBeneficio" NOT NULL,
    "pagoId" TEXT,
    "valor" INTEGER NOT NULL,
    "revertidaEn" TIMESTAMP(3),
    "creadoPorId" TEXT,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AplicacionBeneficio_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ConvenioBeneficio_convenioId_key" ON "ConvenioBeneficio"("convenioId");

-- CreateIndex
CREATE INDEX "ConvenioBeneficio_organizationId_idx" ON "ConvenioBeneficio"("organizationId");

-- CreateIndex
CREATE INDEX "ConvenioBeneficio_organizationId_doctorId_idx" ON "ConvenioBeneficio"("organizationId", "doctorId");

-- CreateIndex
CREATE UNIQUE INDEX "ReglaBeneficioServicio_beneficioId_servicioId_key" ON "ReglaBeneficioServicio"("beneficioId", "servicioId");

-- CreateIndex
CREATE INDEX "LiquidacionBeneficio_organizationId_mes_idx" ON "LiquidacionBeneficio"("organizationId", "mes");

-- CreateIndex
CREATE UNIQUE INDEX "LiquidacionBeneficio_convenioId_mes_key" ON "LiquidacionBeneficio"("convenioId", "mes");

-- CreateIndex
CREATE INDEX "MovimientoBeneficio_organizationId_convenioId_mes_idx" ON "MovimientoBeneficio"("organizationId", "convenioId", "mes");

-- CreateIndex
CREATE INDEX "MovimientoBeneficio_organizationId_facturaId_idx" ON "MovimientoBeneficio"("organizationId", "facturaId");

-- CreateIndex
CREATE INDEX "MovimientoBeneficio_liquidacionId_idx" ON "MovimientoBeneficio"("liquidacionId");

-- CreateIndex
CREATE UNIQUE INDEX "AplicacionBeneficio_pagoId_key" ON "AplicacionBeneficio"("pagoId");

-- CreateIndex
CREATE INDEX "AplicacionBeneficio_organizationId_convenioId_idx" ON "AplicacionBeneficio"("organizationId", "convenioId");

-- CreateIndex
CREATE INDEX "AplicacionBeneficio_facturaId_idx" ON "AplicacionBeneficio"("facturaId");

-- AddForeignKey
ALTER TABLE "ConvenioBeneficio" ADD CONSTRAINT "ConvenioBeneficio_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConvenioBeneficio" ADD CONSTRAINT "ConvenioBeneficio_convenioId_fkey" FOREIGN KEY ("convenioId") REFERENCES "Convenio"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReglaBeneficioServicio" ADD CONSTRAINT "ReglaBeneficioServicio_beneficioId_fkey" FOREIGN KEY ("beneficioId") REFERENCES "ConvenioBeneficio"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiquidacionBeneficio" ADD CONSTRAINT "LiquidacionBeneficio_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MovimientoBeneficio" ADD CONSTRAINT "MovimientoBeneficio_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MovimientoBeneficio" ADD CONSTRAINT "MovimientoBeneficio_liquidacionId_fkey" FOREIGN KEY ("liquidacionId") REFERENCES "LiquidacionBeneficio"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AplicacionBeneficio" ADD CONSTRAINT "AplicacionBeneficio_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Idempotencia: un beneficio vigente (no reversado) por ítem de factura; reprocesar el pago no duplica.
CREATE UNIQUE INDEX "MovimientoBeneficio_item_vigente_key" ON "MovimientoBeneficio"("facturaItemId") WHERE "tipo" = 'BENEFICIO' AND "estado" <> 'REVERSADO' AND "facturaItemId" IS NOT NULL;
-- Una reversa por movimiento original.
CREATE UNIQUE INDEX "MovimientoBeneficio_reversa_key" ON "MovimientoBeneficio"("reversaDeId") WHERE "reversaDeId" IS NOT NULL;
