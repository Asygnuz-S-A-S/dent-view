-- Consola de superadmin: suspensión de centros y eventos de plataforma sin centro (aditiva/compatible: columnas nuevas nulas y se relaja un NOT NULL).
ALTER TABLE "Organization" ADD COLUMN "suspendidoEn" TIMESTAMP(3),
ADD COLUMN "suspendidoMotivo" TEXT;

ALTER TABLE "Evento" ALTER COLUMN "organizationId" DROP NOT NULL;

-- Auditoría de plataforma: filtro por tipo y fecha.
CREATE INDEX "Evento_tipo_creadoEn_idx" ON "Evento"("tipo", "creadoEn");
