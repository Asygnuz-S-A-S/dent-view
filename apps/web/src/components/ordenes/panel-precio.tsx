import { Receipt } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { desglosarPrecios } from "@/lib/precio-orden";
import { cop, type Entrega } from "@/lib/precios";
import type { ConvenioOpcion, TarifasDoctor } from "@/lib/precios-datos";

type Servicio = { id: string; precioImpreso: number | null; precioDigital: number | null; descuento: number };
type Item = { id: string; servicioId: string | null; nombre: string; opciones: string | null; precio: number };

/** La "ventanita" de precio. Todo se calcula en el servidor; los precios de la orden son los congelados al crearla. */
export function PanelPrecio({
  items, servicios, entrega, convenio, tarifasDoctor, doctorId, fecha, ordenId, facturada, puedeFacturar,
}: {
  items: Item[]; servicios: Servicio[]; entrega: Entrega; convenio: ConvenioOpcion | null; tarifasDoctor: TarifasDoctor; doctorId: string | null;
  fecha: string; ordenId: string; facturada: boolean; puedeFacturar: boolean;
}) {
  const { filas, total, descuentoTotal } = desglosarPrecios({ items, servicios, entrega, convenio, tarifasDoctor, doctorId, fecha });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          Entrega {entrega === "IMPRESA" ? "impresa" : "digital"} · {convenio ? `Convenio ${convenio.nombre}` : "Sin convenio"}
          {facturada && <Badge variant="success" className="ml-2">Facturada: solo lectura</Badge>}
        </p>
        {puedeFacturar && !facturada && <Button asChild variant="outline"><Link href={`/facturacion/nueva?orden=${ordenId}`}><Receipt /> Crear cuenta de cobro</Link></Button>}
      </div>
      <Card className="py-0">
        <CardContent className="px-0">
          <Table aria-label="Servicios y precio" className="max-md:table-fixed">
            <TableHeader className="max-md:sr-only">
              <TableRow>
                <TableHead className="pl-4 md:pl-6">Servicio</TableHead>
                <TableHead className="hidden text-right md:table-cell">Catálogo</TableHead>
                <TableHead className="hidden md:table-cell">Origen del precio</TableHead>
                <TableHead className="hidden text-right md:table-cell">Descuento</TableHead>
                <TableHead className="pr-4 text-right max-md:w-28 md:pr-6">Cobrado</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filas.map((f) => (
                <TableRow key={f.id}>
                  <TableCell className="whitespace-normal pl-4 font-medium md:pl-6">
                    <span className="break-words">{f.nombre}</span>
                    {f.opciones && <div className="break-words text-xs font-normal text-muted-foreground">{f.opciones}</div>}
                    <div className="mt-1 space-y-0.5 text-xs font-normal text-muted-foreground md:hidden">
                      <div>Catálogo {f.catalogo === null ? "—" : cop(f.catalogo)}</div>
                      <div className="break-words">Origen: {f.origen}</div>
                      <div>Descuento {f.descuento ? cop(f.descuento) : "—"}</div>
                    </div>
                  </TableCell>
                  <TableCell className="hidden text-right md:table-cell">{f.catalogo === null ? "—" : cop(f.catalogo)}</TableCell>
                  <TableCell className="hidden text-muted-foreground md:table-cell">{f.origen}</TableCell>
                  <TableCell className="hidden text-right md:table-cell">{f.descuento ? cop(f.descuento) : "—"}</TableCell>
                  <TableCell className="pr-4 text-right font-medium max-md:w-28 md:pr-6">{cop(f.precio)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell className="pl-4 font-semibold md:hidden">Total a cobrar</TableCell>
                <TableCell colSpan={3} className="hidden pl-6 font-semibold md:table-cell">Total a cobrar</TableCell>
                <TableCell className="hidden text-right text-muted-foreground md:table-cell">{descuentoTotal ? cop(descuentoTotal) : "—"}</TableCell>
                <TableCell className="pr-4 text-right font-semibold max-md:w-28 md:pr-6" data-testid="total-orden">{cop(total)}</TableCell>
              </TableRow>
            </TableFooter>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
