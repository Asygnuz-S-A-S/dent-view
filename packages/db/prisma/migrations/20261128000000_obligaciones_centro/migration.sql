-- Obligaciones legales del centro con vencimiento (aditiva: solo tabla y enum nuevos).
CREATE TYPE "TipoObligacion" AS ENUM ('LICENCIA_RAYOS_X', 'HABILITACION_REPS', 'DOSIMETRIA', 'CONTROL_CALIDAD');

CREATE TABLE "ObligacionCentro" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "tipo" "TipoObligacion" NOT NULL,
    "numero" VARCHAR(60) NOT NULL,
    "entidad" VARCHAR(120),
    "categoria" VARCHAR(2),
    "fechaExpedicion" DATE,
    "fechaVencimiento" DATE NOT NULL,
    "notas" VARCHAR(500),
    "creadoPorId" TEXT NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ObligacionCentro_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ObligacionCentro_organizationId_tipo_numero_key" ON "ObligacionCentro"("organizationId", "tipo", "numero");

ALTER TABLE "ObligacionCentro" ADD CONSTRAINT "ObligacionCentro_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
