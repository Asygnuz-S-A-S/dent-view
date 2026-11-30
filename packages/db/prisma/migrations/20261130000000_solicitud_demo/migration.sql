-- Solicitudes de demo de la landing (aditiva: tabla y enum nuevos de plataforma, sin FK).
CREATE TYPE "EstadoSolicitudDemo" AS ENUM ('NUEVA', 'CONTACTADA', 'DESCARTADA');

CREATE TABLE "SolicitudDemo" (
    "id" TEXT NOT NULL,
    "nombre" VARCHAR(80) NOT NULL,
    "centro" VARCHAR(120) NOT NULL,
    "tipoCentro" "TipoCentro" NOT NULL,
    "ciudad" VARCHAR(80) NOT NULL,
    "celular" VARCHAR(10) NOT NULL,
    "correo" VARCHAR(254) NOT NULL,
    "mensaje" VARCHAR(1000),
    "consentimientoEn" TIMESTAMP(3) NOT NULL,
    "versionAviso" VARCHAR(20) NOT NULL,
    "ipTruncada" VARCHAR(45),
    "estado" "EstadoSolicitudDemo" NOT NULL DEFAULT 'NUEVA',
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SolicitudDemo_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "SolicitudDemo_creadoEn_idx" ON "SolicitudDemo"("creadoEn");
CREATE INDEX "SolicitudDemo_ipTruncada_creadoEn_idx" ON "SolicitudDemo"("ipTruncada", "creadoEn");
