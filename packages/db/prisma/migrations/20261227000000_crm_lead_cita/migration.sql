-- CRM fase 1: tipo de lead y enlace cita → lead. Aditiva.
-- CreateEnum
CREATE TYPE "TipoLead" AS ENUM ('PACIENTE', 'DOCTOR');

-- AlterTable
ALTER TABLE "Lead" ADD COLUMN "tipo" "TipoLead" NOT NULL DEFAULT 'PACIENTE';

-- AlterTable
ALTER TABLE "Cita" ADD COLUMN "leadId" TEXT;

-- CreateIndex
CREATE INDEX "Cita_leadId_idx" ON "Cita"("leadId");

-- AddForeignKey
ALTER TABLE "Cita" ADD CONSTRAINT "Cita_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE SET NULL ON UPDATE CASCADE;
