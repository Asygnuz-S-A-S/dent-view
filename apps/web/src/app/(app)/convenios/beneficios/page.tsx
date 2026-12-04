import { Download } from "lucide-react";
import Link from "next/link";
import { EncabezadoPagina } from "@/components/comunes/encabezado-pagina";
import { EstadoVacio } from "@/components/comunes/estado-vacio";
import { FiltrosUrl } from "@/components/comunes/filtros-url";
import { Kpi } from "@/components/comunes/kpi";
import { TablaMovimientos } from "@/components/convenios/tabla-movimientos";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { movimientosBeneficio, opcionesFiltros, resumenBeneficios } from "@/lib/convenio-beneficio-datos";
import { AVISO_LEGAL_BENEFICIO, ESTADOS_MOVIMIENTO, ETIQUETA_ESTADO_MOVIMIENTO } from "@/lib/convenio-beneficio";
import { cop } from "@/lib/precios";
import { ADMIN } from "@/lib/roles";
import { exigirContexto } from "@/lib/sesion";
import { prisma } from "@dent-view/db";

export const dynamic = "force-dynamic";
// Decisión de acceso: solo admin_tenant (configura, liquida y ve saldos). Recepción no tiene acceso: el saldo es información comercial del convenio.
const LIMITE = 200;

export default async function Beneficios({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const ctx = await exigirContexto(ADMIN);
  const org = ctx.organizationId;
  const q = await searchParams;
  const filtros = { mes: q.mes, convenioId: q.cliente, estado: q.estado, servicioId: q.servicio };
  const [resumen, lista, opciones, clientes] = await Promise.all([
    resumenBeneficios(org),
    movimientosBeneficio(org, filtros, LIMITE),
    opcionesFiltros(org),
    prisma.convenio.findMany({ where: { organizationId: org, beneficio: { isNot: null } }, select: { id: true, nombre: true }, orderBy: { nombre: "asc" } }),
  ]);
  const t = resumen.total;
  const csv = new URLSearchParams(Object.entries({ mes: q.mes, cliente: q.cliente, estado: q.estado, servicio: q.servicio }).filter((e): e is [string, string] => !!e[1])).toString();

  return (
    <div className="space-y-6">
      <EncabezadoPagina
        titulo="Beneficios por volumen"
        descripcion="Beneficio comercial de los clientes (doctores o consultorios) que compran y pagan los estudios de sus pacientes."
        acciones={
          <>
            <Button variant="outline" asChild><a href={`/convenios/beneficios/exportar${csv ? `?${csv}` : ""}`}><Download /> Exportar CSV</a></Button>
            <Button variant="outline" asChild><Link href="/convenios">Configurar convenios</Link></Button>
          </>
        }
      />
      <p role="note" className="rounded-lg bg-warning-soft p-3 text-sm text-warning-ink">{AVISO_LEGAL_BENEFICIO}</p>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Kpi titulo="Generado (neto)" valor={cop(t.generado)} nota="Incluye reversas" />
        <Kpi titulo="Liquidado" valor={cop(t.liquidado)} nota="Meses cerrados" />
        <Kpi titulo="Por liquidar" valor={cop(t.porLiquidar)} nota="Meses abiertos" />
        <Kpi titulo="Aplicado" valor={cop(t.aplicado)} nota="Descuentos y saldo usado" />
        <Kpi titulo="Saldo disponible" valor={cop(t.disponible)} nota="Liquidado menos aplicado" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="py-0">
          <CardHeader className="pt-6"><CardTitle>Por mes</CardTitle></CardHeader>
          <CardContent className="px-0">
            {resumen.porMes.length === 0 ? <EstadoVacio titulo="Aún no hay beneficios generados" descripcion="Se generan cuando el pagador de un convenio con beneficio paga una cuenta." /> : (
              <Table>
                <TableHeader><TableRow>
                  <TableHead className="pl-6">Mes</TableHead><TableHead className="text-right">Generado</TableHead><TableHead className="hidden text-right md:table-cell">Liquidado</TableHead>
                  <TableHead className="hidden text-right md:table-cell">Aplicado</TableHead><TableHead className="pr-6 text-right">Saldo</TableHead>
                </TableRow></TableHeader>
                <TableBody>
                  {resumen.porMes.map((m) => (
                    <TableRow key={m.mes}>
                      <TableCell className="pl-6 font-medium"><Link className="underline-offset-4 hover:underline" href={`/convenios/beneficios?mes=${m.mes}`}>{m.mes}</Link></TableCell>
                      <TableCell className="text-right">{cop(m.generado)}</TableCell>
                      <TableCell className="hidden text-right md:table-cell">{cop(m.liquidado)}</TableCell>
                      <TableCell className="hidden text-right md:table-cell">{cop(m.aplicado)}</TableCell>
                      <TableCell className="pr-6 text-right">{cop(m.saldoAcumulado)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
        <Card className="py-0">
          <CardHeader className="pt-6"><CardTitle>Clientes con mayor beneficio</CardTitle></CardHeader>
          <CardContent className="px-0">
            {resumen.porConvenio.length === 0 ? <EstadoVacio titulo="Ningún convenio tiene beneficio activo" descripcion="Actívalo desde el detalle de un convenio." /> : (
              <Table>
                <TableHeader><TableRow>
                  <TableHead className="pl-6">Cliente</TableHead><TableHead className="text-right">Generado</TableHead><TableHead className="hidden text-right md:table-cell">Aplicado</TableHead><TableHead className="pr-6 text-right">Disponible</TableHead>
                </TableRow></TableHeader>
                <TableBody>
                  {resumen.porConvenio.slice(0, 10).map((c) => (
                    <TableRow key={c.convenioId}>
                      <TableCell className="pl-6 font-medium"><Link className="underline-offset-4 hover:underline" href={`/convenios/beneficios/${c.convenioId}`}>{c.nombre}</Link></TableCell>
                      <TableCell className="text-right">{cop(c.generado)}</TableCell>
                      <TableCell className="hidden text-right md:table-cell">{cop(c.aplicado)}</TableCell>
                      <TableCell className="pr-6 text-right">{cop(c.disponible)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      <section className="space-y-3" aria-labelledby="titulo-movimientos">
        <h2 id="titulo-movimientos" className="text-lg font-semibold">Movimientos</h2>
        <FiltrosUrl filtros={[
          { tipo: "select", clave: "mes", etiqueta: "Mes", todos: "Todos los meses", opciones: opciones.meses.map((m) => ({ valor: m, texto: m })), ancho: "w-40" },
          { tipo: "select", clave: "cliente", etiqueta: "Cliente", todos: "Todos los clientes", opciones: clientes.map((c) => ({ valor: c.id, texto: c.nombre })), ancho: "w-56" },
          { tipo: "select", clave: "estado", etiqueta: "Estado", todos: "Todos los estados", opciones: ESTADOS_MOVIMIENTO.map((e) => ({ valor: e, texto: ETIQUETA_ESTADO_MOVIMIENTO[e] })) },
          { tipo: "select", clave: "servicio", etiqueta: "Servicio", todos: "Todos los servicios", opciones: opciones.servicios, ancho: "w-56" },
        ]} />
        <TablaMovimientos filas={lista.filas} mostrarCliente />
        <p className="text-sm text-muted-foreground" data-testid="totales-movimientos">
          {lista.total} movimientos · valor pagado {cop(lista.sumaValor)} · beneficio {cop(lista.sumaBeneficio)}
          {lista.total > LIMITE && ` · se muestran los ${LIMITE} más recientes; el CSV trae todos`}
        </p>
      </section>
    </div>
  );
}
