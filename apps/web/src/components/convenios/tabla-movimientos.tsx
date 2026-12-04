import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EstadoVacio } from "@/components/comunes/estado-vacio";
import { ETIQUETA_ESTADO_MOVIMIENTO } from "@/lib/convenio-beneficio";
import type { FilaMovimiento } from "@/lib/convenio-beneficio-datos";
import { numeroFactura } from "@/lib/facturacion";
import { fechaCorta } from "@/lib/fechas";
import { cop } from "@/lib/precios";

const VARIANTE = { GENERADO: "outline", LIQUIDADO: "secondary", APLICADO: "default", REVERSADO: "destructive" } as const;

/** Movimientos del libro de beneficios: solo paciente, servicio y valores (sin contenido clínico). En móvil las columnas secundarias pasan a la segunda línea. */
export function TablaMovimientos({ filas, mostrarCliente = false }: { filas: FilaMovimiento[]; mostrarCliente?: boolean }) {
  return (
    <Card className="py-0">
      <CardContent className="px-0">
        {filas.length === 0 ? <EstadoVacio titulo="Sin movimientos con esos filtros" /> : (
          <Table aria-label="Movimientos de beneficio">
            <TableHeader><TableRow>
              <TableHead className="pl-6">Paciente y servicio</TableHead>
              {mostrarCliente && <TableHead className="hidden md:table-cell">Cliente</TableHead>}
              <TableHead className="hidden md:table-cell">Pago</TableHead>
              <TableHead className="hidden text-right md:table-cell">Valor pagado</TableHead>
              <TableHead className="text-right">Beneficio</TableHead>
              <TableHead className="pr-6">Estado</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {filas.map((m) => (
                <TableRow key={m.id} data-testid="fila-movimiento" className={m.reversa ? "text-muted-foreground" : undefined}>
                  <TableCell className="pl-6">
                    <div className="font-medium capitalize">{m.paciente.toLowerCase()}</div>
                    <div className="text-xs text-muted-foreground">{m.servicio}{m.reversa ? " · reversa" : ""}</div>
                    <div className="text-xs text-muted-foreground md:hidden">{m.mes}{mostrarCliente ? ` · ${m.convenio}` : ""} · {cop(m.valorServicio)}</div>
                  </TableCell>
                  {mostrarCliente && <TableCell className="hidden md:table-cell">{m.convenio}</TableCell>}
                  <TableCell className="hidden md:table-cell">{fechaCorta(m.fechaPago)} · {m.mes}{m.factura ? <span className="block text-xs text-muted-foreground">{numeroFactura(m.factura)} · {m.regla}</span> : null}</TableCell>
                  <TableCell className="hidden text-right md:table-cell">{cop(m.valorServicio)}</TableCell>
                  <TableCell className="text-right">{cop(m.beneficio)}</TableCell>
                  <TableCell className="pr-6"><Badge variant={VARIANTE[m.estado]}>{ETIQUETA_ESTADO_MOVIMIENTO[m.estado]}</Badge></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
