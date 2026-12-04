import { prisma } from "@dent-view/db";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EncabezadoPagina } from "@/components/comunes/encabezado-pagina";
import { Kpi } from "@/components/comunes/kpi";
import { CerrarLiquidacionBoton, SeguimientoLiquidacion } from "@/components/convenios/liquidacion-acciones";
import { TablaMovimientos } from "@/components/convenios/tabla-movimientos";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { totalesConvenio } from "@/lib/convenio-beneficio-servidor";
import { movimientosBeneficio } from "@/lib/convenio-beneficio-datos";
import { AVISO_LEGAL_BENEFICIO, ETIQUETA_ENTREGA } from "@/lib/convenio-beneficio";
import { numeroFactura } from "@/lib/facturacion";
import { fechaCorta } from "@/lib/fechas";
import { cop } from "@/lib/precios";
import { ADMIN } from "@/lib/roles";
import { exigirContexto } from "@/lib/sesion";

export const dynamic = "force-dynamic";

/** Vista por cliente (doctor o consultorio): saldo, liquidaciones mensuales con seguimiento, aplicaciones y movimientos. */
export default async function BeneficioCliente({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await exigirContexto(ADMIN);
  const org = ctx.organizationId;
  const { id } = await params;
  const convenio = await prisma.convenio.findFirst({ where: { id, organizationId: org, beneficio: { isNot: null } }, include: { beneficio: true } });
  if (!convenio?.beneficio) notFound();
  const [totales, liquidaciones, apls, lista, responsables] = await Promise.all([
    totalesConvenio(prisma, org, id),
    prisma.liquidacionBeneficio.findMany({ where: { organizationId: org, convenioId: id }, orderBy: { mes: "desc" }, include: { _count: { select: { movimientos: true } } } }),
    prisma.aplicacionBeneficio.findMany({ where: { organizationId: org, convenioId: id }, orderBy: { creadoEn: "desc" } }),
    movimientosBeneficio(org, { convenioId: id }, 300),
    prisma.member.findMany({ where: { organizationId: org, role: { in: ["admin_tenant", "recepcion"] } }, include: { user: { select: { name: true } } } }),
  ]);
  const facturas = await prisma.factura.findMany({ where: { organizationId: org, id: { in: apls.map((a) => a.facturaId) } }, select: { id: true, numero: true } });
  const num = new Map(facturas.map((f) => [f.id, f.numero]));
  const quien = responsables.map((m) => ({ id: m.userId, nombre: m.user.name }));
  const b = convenio.beneficio;

  return (
    <div className="space-y-6">
      <Link href="/convenios/beneficios" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:underline"><ArrowLeft className="size-4" /> Beneficios por volumen</Link>
      <EncabezadoPagina
        titulo={convenio.nombre}
        insignia={<Badge variant={b.activo ? "default" : "secondary"}>{b.activo ? "Beneficio activo" : "Beneficio inactivo"}</Badge>}
        descripcion={`${ETIQUETA_ENTREGA[b.entrega]} · versión ${b.version}`}
        acciones={<Link className="text-sm underline-offset-4 hover:underline" href={`/convenios/${id}`}>Editar configuración</Link>}
      />
      <p role="note" className="rounded-lg bg-warning-soft p-3 text-sm text-warning-ink">{AVISO_LEGAL_BENEFICIO}</p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Kpi titulo="Generado (neto)" valor={cop(totales.generado)} />
        <Kpi titulo="Liquidado" valor={cop(totales.liquidado)} />
        <Kpi titulo="Por liquidar" valor={cop(totales.porLiquidar)} />
        <Kpi titulo="Aplicado" valor={cop(totales.aplicado)} />
        <Kpi titulo="Saldo disponible" valor={cop(totales.disponible)} />
      </div>

      <Card className="py-0">
        <CardHeader className="pt-6"><CardTitle>Liquidaciones mensuales</CardTitle></CardHeader>
        <CardContent className="space-y-4 px-6 pb-6">
          {liquidaciones.length === 0 && <p className="text-sm text-muted-foreground">Aún no hay movimientos: la liquidación del mes se crea con el primer beneficio.</p>}
          {liquidaciones.map((l) => (
            <div key={l.id} className="space-y-3 rounded-xl bg-muted/40 p-4" data-testid="liquidacion">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-medium">{l.mes} <Badge variant={l.estado === "CERRADA" ? "secondary" : "outline"}>{l.estado === "CERRADA" ? "Cerrada" : "Abierta"}</Badge></p>
                  <p className="text-xs text-muted-foreground">{l._count.movimientos} movimientos{l.total !== null ? ` · total ${cop(l.total)}` : ""}{l.cerradaEn ? ` · cerrada el ${fechaCorta(l.cerradaEn)}` : ""}</p>
                </div>
                {l.estado === "ABIERTA" && <CerrarLiquidacionBoton id={l.id} mes={l.mes} />}
              </div>
              <SeguimientoLiquidacion id={l.id} mes={l.mes} responsableId={l.responsableId} notas={l.notas} responsables={quien} />
            </div>
          ))}
        </CardContent>
      </Card>

      <Card className="py-0">
        <CardHeader className="pt-6"><CardTitle>Saldo aplicado</CardTitle></CardHeader>
        <CardContent className="px-6 pb-6">
          {apls.length === 0 ? <p className="text-sm text-muted-foreground">Aún no se ha usado saldo.</p> : (
            <ul className="space-y-1 text-sm">
              {apls.map((a) => (
                <li key={a.id} className={`flex flex-wrap justify-between gap-x-4 ${a.revertidaEn ? "text-muted-foreground line-through" : ""}`}>
                  <span>{fechaCorta(a.creadoEn)} · {a.forma === "PAGO" ? "Pago" : "Descuento"} en <Link className="underline-offset-4 hover:underline" href={`/facturacion/${a.facturaId}`}>{num.has(a.facturaId) ? numeroFactura(num.get(a.facturaId)!) : "cuenta"}</Link>{a.revertidaEn ? " · revertido" : ""}</span>
                  <span>{cop(a.valor)}</span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <section className="space-y-3" aria-labelledby="titulo-mov-cliente">
        <h2 id="titulo-mov-cliente" className="text-lg font-semibold">Pacientes atendidos y beneficio</h2>
        <TablaMovimientos filas={lista.filas} />
        <p className="text-sm text-muted-foreground">{lista.total} movimientos · valor pagado {cop(lista.sumaValor)} · beneficio {cop(lista.sumaBeneficio)}</p>
      </section>
    </div>
  );
}
