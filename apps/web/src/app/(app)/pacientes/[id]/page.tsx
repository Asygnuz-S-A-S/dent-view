import { ETIQUETA_ESTADO_ORDEN, numeroOrden, VARIANTE_ESTADO_ORDEN } from "@/lib/ordenes";
import { prisma } from "@dent-view/db";
import { Box, ClipboardList, ClipboardPlus, Eye, History, PhoneCall, ScanLine, ShieldCheck, Upload, Wallet } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ViewTransition } from "react";
import { Miga } from "@/components/comunes/miga";
import { EncabezadoPagina } from "@/components/comunes/encabezado-pagina";
import { EstadoVacio } from "@/components/comunes/estado-vacio";
import { PanelEntrega } from "@/components/entrega/panel-entrega";
import { AccionesPaciente, type AccionPrincipal } from "@/components/pacientes/acciones-paciente";
import { Avisos, fuentesDeImagen, TableroPaciente } from "@/components/pacientes/tablero-paciente";
import { Consentimientos } from "@/components/pacientes/consentimientos";
import { Antecedentes, ContactoPersona } from "@/components/pacientes/historia-clinica";
import { EquipoTratante } from "@/components/pacientes/equipo-tratante";
import { GaleriaImagenes } from "@/components/estudios/galeria-imagenes";
import { ListaDocumentos } from "@/components/estudios/lista-documentos";
import { HojaDeVida } from "@/components/pacientes/hoja-de-vida";
import { CasoDialog } from "@/components/laboratorio/caso-dialog";
import { TablaCasos } from "@/components/laboratorio/tabla-casos";
import { EvolucionPaciente } from "@/components/evolucion/evolucion-paciente";
import { NotasClinicas } from "@/components/pacientes/notas-clinicas";
import { PlanTratamiento } from "@/components/pacientes/plan-tratamiento";
import { Odontograma } from "@/components/pacientes/odontograma";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PestanasOrden, type PestanaOrden } from "@/components/ordenes/pestanas-orden";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { registrarAcceso } from "@/lib/bitacora";
import { cargarArchivos } from "@/lib/imagenes-datos";
import { estadoVigente } from "@/lib/consentimientos";
import { calcularAlertas, esMenor } from "@/lib/historia-clinica";
import { calcularEdad } from "@/lib/pacientes";
import { derivarEquipo } from "@/lib/pacientes-equipo";
import { filtroVisibles } from "@/lib/pacientes-filtro";
import { cargarHojaDeVida } from "@/lib/pacientes-hoja-datos";
import { ETIQUETA_ESTADO_FACTURA, numeroFactura, saldo, VARIANTE_ESTADO_FACTURA } from "@/lib/facturacion";
import { ETIQUETA_ESTADO_SEG, ETIQUETA_MOTIVO, type EstadoSeg, type Motivo } from "@/lib/seguimiento";
import { cop, precioFinal } from "@/lib/precios";
import { listarEnlaces } from "@/lib/resultados";
import { CLINICOS, GESTION, MEDICOS } from "@/lib/roles";
import { exigirContexto } from "@/lib/sesion";
import { moduloHabilitado } from "@/lib/tipo-centro";
import { puedeAbrir } from "@/lib/menu-perfil";
import { tipoDeCentro } from "@/lib/tipo-centro-servidor";
import { fechaCorta, fechaDeEstudio, fechaHoraCompleta } from "@/lib/fechas";

export const dynamic = "force-dynamic";

const ESTUDIO = { POR_ASIGNAR: "Sin paciente", ASIGNADO: "Asignado", PUBLICADO: "Listo para entregar" } as const;
const fecha = (d: Date | null) => fechaCorta(d);
const editar = (p: { id: string; nombre: string; fechaNacimiento: Date | null; celular: string | null; correo: string | null; direccion: string | null; alertas: string | null; notas: string | null; persona: { tipoDocumento: string; numeroDocumento: string } }) => ({
  id: p.id,
  tipoDocumento: p.persona.tipoDocumento,
  numeroDocumento: p.persona.numeroDocumento,
  nombre: p.nombre,
  fechaNacimiento: p.fechaNacimiento?.toISOString().slice(0, 10) ?? "",
  celular: p.celular ?? "",
  correo: p.correo ?? "",
  direccion: p.direccion ?? "",
  alertas: p.alertas ?? "",
  notas: p.notas ?? "",
});

type EstudioFila = { id: string; studyInstanceUid: string; modalidad: string | null; descripcion: string | null; fechaEstudio: Date | null; creadoEn: Date; estado: keyof typeof ESTUDIO; superficieKey: string | null };
function TablaEstudios({ estudios }: { estudios: EstudioFila[] }) {
  return (
    <Card className="py-0"><CardContent className="px-0">
      {estudios.length === 0 ? (
        <EstadoVacio icono={ScanLine} titulo="Sin estudios" descripcion="Cuando el equipo envíe un estudio de este paciente y se le asigne, aparecerá aquí." />
      ) : (
        <Table>
          <TableHeader><TableRow>
            <TableHead className="pl-6">Fecha</TableHead><TableHead>Modalidad</TableHead><TableHead className="hidden md:table-cell">Descripción</TableHead><TableHead>Estado</TableHead>
            <TableHead className="pr-6 text-right">Acciones</TableHead>
          </TableRow></TableHeader>
          <TableBody>
            {estudios.map((e) => (
              <TableRow key={e.id}>
                <TableCell className="pl-6">{fechaDeEstudio(e)}</TableCell>
                <TableCell><Badge variant="outline">{e.modalidad ?? "—"}</Badge></TableCell>
                <TableCell className="hidden max-w-[16rem] truncate text-muted-foreground md:table-cell">{e.descripcion ?? "—"}</TableCell>
                <TableCell><Badge variant="secondary">{ESTUDIO[e.estado]}</Badge></TableCell>
                <TableCell className="pr-6">
                  <div className="flex flex-wrap justify-end gap-2">
                    {/* Enlace normal en pestaña nueva: /visor lo sirve Caddy, no Next */}
                    <Button asChild size="sm">
                      <a href={`/visor/viewer?StudyInstanceUIDs=${encodeURIComponent(e.studyInstanceUid)}`} target="_blank" rel="noopener noreferrer"><Eye /> Abrir visor<span className="sr-only"> (pestaña nueva)</span></a>
                    </Button>
                    {e.superficieKey && (
                      <Button asChild size="sm" variant="outline">
                        <Link href={`/estudios/${e.id}/superficie`}><Box /> Escaneo facial</Link>
                      </Button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </CardContent></Card>
  );
}

type OrdenFila = { id: string; numero: number; creadoEn: Date; estado: keyof typeof ETIQUETA_ESTADO_ORDEN; items: { precio: number; descuento: number }[] };
function TablaOrdenes({ ordenes, pacienteId, puedeGestionar }: { ordenes: OrdenFila[]; pacienteId: string; puedeGestionar: boolean }) {
  return (
    <Card className="py-0"><CardContent className="px-0">
      {ordenes.length === 0 ? (
        <EstadoVacio
          icono={ClipboardList}
          titulo="Sin órdenes"
          descripcion="Crea una orden para agendar y facturar sus estudios."
          accion={puedeGestionar && <Button asChild size="sm" variant="outline"><Link href={`/ordenes/nueva?paciente=${pacienteId}`}><ClipboardPlus /> Crear orden</Link></Button>}
        />
      ) : (
        <Table className="max-md:table-fixed">
          <TableHeader className="max-md:sr-only"><TableRow>
            <TableHead className="pl-4 md:pl-6">Orden</TableHead><TableHead className="hidden md:table-cell">Fecha</TableHead><TableHead>Estado</TableHead>
            <TableHead className="pr-4 text-right md:pr-6">Total</TableHead>
          </TableRow></TableHeader>
          <TableBody>
            {ordenes.map((o) => (
              <TableRow key={o.id}>
                <TableCell className="pl-4 font-medium md:pl-6"><Link className="underline-offset-4 hover:underline" href={`/ordenes/${o.id}`}>{numeroOrden(o.numero)}</Link><span className="block text-xs font-normal text-muted-foreground md:hidden">{fecha(o.creadoEn)}</span></TableCell>
                <TableCell className="hidden md:table-cell">{fecha(o.creadoEn)}</TableCell>
                <TableCell><Badge variant={VARIANTE_ESTADO_ORDEN[o.estado]}>{ETIQUETA_ESTADO_ORDEN[o.estado]}</Badge></TableCell>
                <TableCell className="pr-4 text-right md:pr-6">{cop(o.items.reduce((s, i) => s + i.precio - i.descuento, 0))}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </CardContent></Card>
  );
}

export default async function FichaPaciente({ params }: { params: Promise<{ id: string }> }) {
  // El doctor remitente entra solo a sus pacientes y ve únicamente su participación (órdenes y estudios propios).
  const ctx = await exigirContexto([...CLINICOS, "doctor_remitente"]);
  const esDoctor = ctx.rol === "doctor_remitente";
  const { id } = await params;
  const propios = esDoctor ? { doctorRemitenteId: ctx.usuario.id } : {};
  // M5: el contenido clínico (notas, odontograma, plan) ni se consulta para quien no es médico: viajaría en el RSC aunque la pestaña no se vea.
  const verClinica = (MEDICOS as readonly string[]).includes(ctx.rol);
  const p = await prisma.pacienteTenant.findFirst({
    where: { id, ...filtroVisibles(ctx.organizationId, ctx.usuario.id, ctx.rol) },
    include: {
      persona: true,
      estudios: { where: propios, orderBy: [{ fechaEstudio: "desc" }, { creadoEn: "desc" }] },
      ordenes: { where: propios, orderBy: { numero: "desc" }, include: { items: true } },
      condiciones: verClinica,
      planItems: verClinica ? { orderBy: [{ posicion: "asc" }, { creadoEn: "asc" }] } : false,
      notasClinicas: verClinica ? { orderBy: { fecha: "desc" } } : false,
      casosLab: { orderBy: { creadoEn: "desc" } },
    },
  });
  if (!p) notFound();
  const org = ctx.organizationId;
  const puedeGestionar = (GESTION as readonly string[]).includes(ctx.rol);
  const tipoCentro = await tipoDeCentro(org);
  const puedeRemitir = !esDoctor && moduloHabilitado(tipoCentro, "remisiones");
  const conPlanes = !esDoctor && moduloHabilitado(tipoCentro, "planes");
  // Imágenes y documentos no DICOM del paciente (el doctor remitente solo ve los de sus órdenes/estudios); suben las clínicas, no el doctor.
  const archivos = await cargarArchivos(ctx, { pacienteId: p.id });
  // La imagen protagonista es contenido clínico: médicos y el doctor remitente (de lo suyo). Recepción no recibe ni la URL.
  const imagenes = verClinica || esDoctor ? fuentesDeImagen(archivos.radiografias, p.estudios) : null;
  const estudioId = imagenes?.find((i) => i.estudioId)?.estudioId;
  await registrarAcceso(ctx, p.id, "ficha", estudioId ? { estudioId } : undefined);
  const superficie = imagenes && p.estudios.find((e) => e.superficieKey);
  const radiologico = tipoCentro === "CENTRO_RADIOLOGICO";
  const verEvolucion = verClinica && (radiologico || moduloHabilitado(tipoCentro, "evolucion"));
  const vista = (l: typeof archivos.todas) => l.map((d) => ({ id: d.id, titulo: d.titulo, nombreOriginal: d.nombreOriginal, mime: d.mime, bytes: d.bytes }));
  const estudiosTab = (
    <>
      {!esDoctor && <div className="flex justify-end"><Button asChild size="sm" variant="outline"><Link href={`/cargar?pacienteId=${p.id}`}><Upload /> Cargar archivos</Link></Button></div>}
      <GaleriaImagenes pacienteId={p.id} titulo="Fotografías" subida={false} imagenes={vista(archivos.fotos)} puedeEditar={!esDoctor} />
      <GaleriaImagenes pacienteId={p.id} titulo="Radiografías e imágenes" imagenes={vista(archivos.radiografias)} puedeEditar={!esDoctor} ordenes={p.ordenes.map((o) => ({ id: o.id, etiqueta: numeroOrden(o.numero) }))} estudios={p.estudios.map((e) => ({ id: e.id, etiqueta: `${e.modalidad ?? "Estudio"} · ${fechaDeEstudio(e)}` }))} />
      <section className="space-y-3" aria-label="Estudios DICOM"><h3 className="text-sm font-medium">Estudios DICOM ({p.estudios.length})</h3><TablaEstudios estudios={p.estudios} /></section>
      <section className="space-y-3" aria-label="Órdenes y documentos"><h3 className="text-sm font-medium">Órdenes y documentos ({archivos.documentos.length})</h3>
        <ListaDocumentos documentos={archivos.documentos} puedeEliminar={ctx.rol === "admin_tenant"} vacio="Sin órdenes médicas ni documentos adjuntos." /></section>
    </>
  );

  // Equipo tratante: derivado de órdenes y estudios (ya acotados al doctor si es doctor) + lo registrado a mano.
  const [relaciones, miembrosDoctor] = await Promise.all([
    prisma.doctorPaciente.findMany({ where: { pacienteId: p.id, organizationId: org, ...(esDoctor ? { doctorId: ctx.usuario.id } : {}) }, orderBy: { desde: "desc" } }),
    esDoctor ? [] : prisma.member.findMany({ where: { organizationId: org, role: "doctor_remitente" }, select: { user: { select: { id: true, name: true } } }, orderBy: { user: { name: "asc" } } }),
  ]);
  const participaciones = derivarEquipo(p.ordenes, p.estudios);
  const idsDoctores = [...new Set([...participaciones.map((d) => d.doctorId), ...relaciones.map((r) => r.doctorId)])];
  const usuariosDoctor = await prisma.user.findMany({ where: { id: { in: idsDoctores } }, select: { id: true, name: true, perfilDoctor: { select: { especialidad: true } } } });
  const infoDoctor = new Map(usuariosDoctor.map((u) => [u.id, u]));
  const nombreDoctor = (id: string) => infoDoctor.get(id)?.name ?? "Doctor";
  const derivados = participaciones.map((d) => ({
    doctorId: d.doctorId, nombre: nombreDoctor(d.doctorId), especialidad: infoDoctor.get(d.doctorId)?.perfilDoctor?.especialidad ?? null,
    ordenes: d.ordenes, estudios: d.estudios, primera: fecha(d.primera), ultima: fecha(d.ultima), servicios: d.servicios,
  }));
  const manuales = relaciones.map((r) => ({ id: r.id, nombre: nombreDoctor(r.doctorId), especialidad: r.especialidad, desde: fechaCorta(r.desde, true), nota: r.nota }));
  const equipo = (
    <EquipoTratante pacienteId={p.id} derivados={derivados} manuales={manuales} gestionar={puedeGestionar} doctores={miembrosDoctor.map((m) => ({ id: m.user.id, nombre: m.user.name }))} />
  );
  const { persona } = p;
  const edad = p.fechaNacimiento ? calcularEdad(p.fechaNacimiento) : null;
  const doctores = idsDoctores.map(nombreDoctor);

  const visorUltimo = p.estudios[0] && `/visor/viewer?StudyInstanceUIDs=${encodeURIComponent(p.estudios[0].studyInstanceUid)}`;
  // Una sola acción principal según el rol.
  const principal: AccionPrincipal | undefined = puedeGestionar
    ? { tipo: "orden", href: `/ordenes/nueva?paciente=${p.id}` }
    : esDoctor
      ? (puedeAbrir(ctx.rol, tipoCentro, "/ordenes") ? { tipo: "nueva-orden", href: `/ordenes/nueva?paciente=${p.id}` } : undefined)
      : verEvolucion && !radiologico
        ? { tipo: "evolucion" }
        : radiologico && visorUltimo ? { tipo: "visor", href: visorUltimo } : undefined;

  const cabecera = (
    <>
      <Miga><span className="capitalize">{p.nombre.toLowerCase()}</span></Miga>
      <EncabezadoPagina
        titulo={<ViewTransition name={`paciente-${p.id}`} default="none" share="vt-viaje"><span className="block w-fit capitalize">{p.nombre.toLowerCase()}</span></ViewTransition>}
        acciones={
          <AccionesPaciente
            principal={principal}
            editar={puedeGestionar ? editar(p) : undefined}
            planHref={conPlanes ? `/planes/nuevo?paciente=${p.id}` : undefined}
            remitirHref={puedeRemitir ? `/remisiones/nueva?paciente=${p.id}` : undefined}
            foto={puedeGestionar ? { pacienteId: p.id, nombre: p.nombre, tieneFoto: !!p.fotoKey } : undefined}
          />
        }
      />
    </>
  );
  const tablero = (extra: { condiciones: { diente: number; condicion: string }[] | null; hoja: Parameters<typeof TableroPaciente>[0]["hoja"]; saldo?: number }) => (
    <TableroPaciente
      organizationId={org} edad={edad}
      // El doctor remitente no ve dirección ni fecha de nacimiento: ni siquiera se pasan.
      paciente={{ id: p.id, nombre: p.nombre, fotoKey: p.fotoKey, celular: p.celular, correo: p.correo, persona: { tipoDocumento: p.persona.tipoDocumento, numeroDocumento: p.persona.numeroDocumento }, fechaNacimiento: esDoctor ? null : p.fechaNacimiento, direccion: esDoctor ? null : p.direccion }} doctores={doctores} imagenes={imagenes}
      editar={puedeGestionar ? editar(p) : undefined}
      superficie={superficie ? `/estudios/${superficie.id}/superficie` : undefined}
      ultima={verEvolucion && !radiologico ? "evolucion" : verClinica && radiologico ? "informe" : null}
      radiologico={radiologico} ordenes={p.ordenes} esDoctor={esDoctor} {...extra}
    />
  );
  const secciones = (pestanas: PestanaOrden[]) => (
    <div id="secciones" tabIndex={-1} role="region" aria-label="Secciones del paciente" className="scroll-mt-20 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <PestanasOrden etiqueta="Secciones del paciente" pestanas={pestanas} visibles={5} />
    </div>
  );

  if (esDoctor) {
    // Vista acotada del doctor remitente: sus datos de contacto, su equipo y lo que él remitió. Sin historia clínica ni cartera.
    return (
      <div className="space-y-6">
        {cabecera}
        <Avisos alertas={[]} texto={p.alertas} />
        {tablero({ condiciones: null, hoja: [] })}
        {secciones([
          { valor: "resumen", etiqueta: "Resumen", contenido: <Card><CardHeader><CardTitle>Tu participación</CardTitle></CardHeader><CardContent>{equipo}</CardContent></Card> },
          { valor: "estudios", etiqueta: `Estudios (${p.estudios.length})`, contenido: estudiosTab },
          { valor: "ordenes", etiqueta: `Órdenes (${p.ordenes.length})`, contenido: <TablaOrdenes ordenes={p.ordenes} pacienteId={p.id} puedeGestionar={false} /> },
        ])}
      </div>
    );
  }

  const enlacesEntrega = await listarEnlaces(ctx.organizationId, { pacienteId: p.id });
  const [contexto, alergias, medicaciones, enfermedades, contacto, representante, autorizaciones, preferencia] = await Promise.all([
    verClinica ? prisma.contextoMedico.findUnique({ where: { pacienteId: p.id } }) : null,
    verClinica ? prisma.alergiaPaciente.findMany({ where: { pacienteId: p.id, organizationId: org, activo: true }, orderBy: { creadoEn: "asc" } }) : [],
    verClinica ? prisma.medicacionPaciente.findMany({ where: { pacienteId: p.id, organizationId: org, activo: true }, orderBy: { creadoEn: "asc" } }) : [],
    verClinica ? prisma.enfermedadPaciente.findMany({ where: { pacienteId: p.id, organizationId: org, activo: true }, orderBy: { creadoEn: "asc" } }) : [],
    prisma.contactoEmergencia.findFirst({ where: { pacienteId: p.id, organizationId: org, activo: true } }),
    prisma.representanteLegal.findFirst({ where: { pacienteId: p.id, organizationId: org, activo: true } }),
    prisma.autorizacion.findMany({ where: { pacienteId: p.id, organizationId: org }, orderBy: [{ creadoEn: "desc" }, { id: "desc" }] }),
    prisma.preferenciaContacto.findUnique({ where: { pacienteId: p.id } }),
  ]);
  const alertasClinicas = calcularAlertas(contexto, alergias, enfermedades);
  const vigentes = Object.fromEntries([...estadoVigente(autorizaciones).entries()].map(([f, r]) => [f, r.otorgada]));
  const servicios = await prisma.servicio.findMany({ where: { organizationId: ctx.organizationId, activo: true }, orderBy: { nombre: "asc" } });

  const notasClinicas = p.notasClinicas ?? [];
  const condiciones = p.condiciones ?? [];
  const planItems = p.planItems ?? [];
  const idsActores = notasClinicas.flatMap((n) => (n.autorId ? [n.autorId] : []));
  const actores = await prisma.user.findMany({
    where: { id: { in: [...new Set(idsActores)] } },
    select: { id: true, name: true },
  });
  const nombreActor = new Map(actores.map((a) => [a.id, a.name]));
  const ordenesLab = p.ordenes.map((o) => ({ id: o.id, pacienteId: p.id, numero: o.numero }));
  const [facturas, seguimientos, hoja, solicitudesAbiertas] = await Promise.all([
    puedeGestionar ? prisma.factura.findMany({ where: { organizationId: org, pacienteId: p.id }, include: { pagos: { where: { anuladoEn: null } } }, orderBy: { fecha: "desc" }, take: 100 }) : [],
    prisma.seguimiento.findMany({ where: { organizationId: org, pacienteId: p.id }, orderBy: { creadoEn: "desc" }, take: 50 }),
    cargarHojaDeVida(org, p.id),
    puedeGestionar ? prisma.solicitudTitular.count({ where: { organizationId: org, pacienteId: p.id, estado: { in: ["RECIBIDA", "EN_TRAMITE"] } } }) : 0,
  ]);
  const abiertas = facturas.filter((f) => f.estado === "ABIERTA");
  const deuda = abiertas.reduce((t, f) => t + saldo(f.total, f.pagos), 0);
  const nOtorgadas = Object.values(vigentes).filter(Boolean).length;

  const resumen = (
    <>
      <dl className="grid gap-x-8 gap-y-4 text-sm sm:grid-cols-2">
        {[["Registrado en el centro", fecha(p.creadoEn)], ["Notas", p.notas]].filter(([, v]) => v).map(([k, v]) => (
          <div key={k} className="min-w-0 space-y-0.5"><dt className="text-xs text-muted-foreground">{k}</dt><dd className="font-medium break-words">{v}</dd></div>
        ))}
      </dl>
      <Card>
        <CardHeader><CardTitle>Equipo tratante / Doctores</CardTitle></CardHeader>
        <CardContent>{equipo}</CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><ShieldCheck className="size-4" aria-hidden /> Consentimientos y protección de datos</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p className="text-muted-foreground">
            {autorizaciones.length === 0 ? "Sin autorizaciones registradas." : `${nOtorgadas} ${nOtorgadas === 1 ? "autorización vigente" : "autorizaciones vigentes"} de ${Object.keys(vigentes).length} finalidades registradas.`}
            {solicitudesAbiertas > 0 && ` ${solicitudesAbiertas} solicitud(es) del titular en trámite.`}
          </p>
          <ul className="flex flex-wrap gap-1.5">
            {Object.entries(vigentes).map(([finalidad, otorgada]) => <li key={finalidad}><Badge variant={otorgada ? "secondary" : "outline"}>{otorgada ? "Vigente" : "Revocada"}: {finalidad}</Badge></li>)}
          </ul>
          <p className="flex flex-wrap gap-x-4">
            <span className="text-muted-foreground">Registro y revocación en la pestaña «Consentimientos».</span>
            {puedeGestionar && <Link href="/proteccion-datos" className="underline underline-offset-4">Ir a protección de datos</Link>}
          </p>
        </CardContent>
      </Card>
      <div className="grid gap-4 lg:grid-cols-2">
        <ContactoPersona
          pacienteId={p.id} tipo="contacto"
          inicial={contacto && { nombre: contacto.nombre, parentesco: contacto.parentesco ?? "", telefono: contacto.telefono, correo: contacto.correo ?? "", tipoDocumento: "CC", numeroDocumento: "", direccion: "" }}
        />
        <ContactoPersona
          pacienteId={p.id} tipo="representante" avisoMenor={esMenor(p.fechaNacimiento)}
          inicial={representante && { nombre: representante.nombre, parentesco: representante.parentesco, telefono: representante.telefono, correo: representante.correo ?? "", tipoDocumento: representante.tipoDocumento, numeroDocumento: representante.numeroDocumento ?? "", direccion: representante.direccion ?? "" }}
        />
      </div>
    </>
  );

  const cartera = puedeGestionar && (
    <Card className="py-0"><CardContent className="px-0">
      {facturas.length === 0 ? (
        <EstadoVacio icono={Wallet} titulo="Sin cuentas de cobro" descripcion="Las cuentas de cobro de este paciente aparecerán aquí." />
      ) : (
        <Table className="max-md:table-fixed">
          <TableHeader className="max-md:sr-only"><TableRow>
            <TableHead className="pl-4 md:pl-6">Cuenta</TableHead><TableHead className="hidden md:table-cell">Fecha</TableHead><TableHead className="max-md:w-24">Estado</TableHead>
            <TableHead className="hidden text-right md:table-cell">Total</TableHead><TableHead className="hidden text-right md:table-cell">Pagado</TableHead><TableHead className="pr-4 text-right max-md:w-28 md:pr-6">Saldo</TableHead>
          </TableRow></TableHeader>
          <TableBody>
            {facturas.map((f) => (
              <TableRow key={f.id}>
                <TableCell className="whitespace-normal pl-4 font-medium md:pl-6"><Link className="underline-offset-4 hover:underline" href={`/facturacion/${f.id}`}>{numeroFactura(f.numero)}</Link><span className="block break-words text-xs font-normal text-muted-foreground md:hidden">{fecha(f.fecha)}</span><span className="block break-words text-xs font-normal text-muted-foreground md:hidden">Total {cop(f.total)}</span><span className="block break-words text-xs font-normal text-muted-foreground md:hidden">Pagado {cop(f.pagos.reduce((t, x) => t + x.valor, 0))}</span></TableCell>
                <TableCell className="hidden md:table-cell">{fecha(f.fecha)}</TableCell>
                <TableCell className="max-md:w-24"><Badge variant={VARIANTE_ESTADO_FACTURA[f.estado]}>{ETIQUETA_ESTADO_FACTURA[f.estado]}</Badge></TableCell>
                <TableCell className="hidden text-right md:table-cell">{cop(f.total)}</TableCell>
                <TableCell className="hidden text-right md:table-cell">{cop(f.pagos.reduce((t, x) => t + x.valor, 0))}</TableCell>
                <TableCell className="pr-4 text-right font-medium max-md:w-28 md:pr-6">{f.estado === "ANULADA" ? "—" : cop(saldo(f.total, f.pagos))}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </CardContent></Card>
  );

  const seguimiento = (
    <Card className="py-0"><CardContent className="px-0">
      {seguimientos.length === 0 ? (
        <EstadoVacio icono={PhoneCall} titulo="Sin seguimientos" descripcion="Los controles, entregas pendientes y repeticiones de este paciente se gestionan en el módulo de seguimiento." accion={<Button asChild size="sm" variant="outline"><Link href="/seguimiento">Ir a seguimiento</Link></Button>} />
      ) : (
        <Table className="max-md:table-fixed">
          <TableHeader className="max-md:sr-only"><TableRow>
            <TableHead className="pl-4 md:pl-6">Motivo</TableHead><TableHead className="pr-4 md:pr-6">Estado</TableHead><TableHead className="hidden md:table-cell">Mes objetivo</TableHead><TableHead className="hidden pr-6 md:table-cell">Nota</TableHead>
          </TableRow></TableHeader>
          <TableBody>
            {seguimientos.map((s) => (
              <TableRow key={s.id}>
                <TableCell className="pl-4 font-medium whitespace-normal md:pl-6">{ETIQUETA_MOTIVO[s.motivo as Motivo] ?? s.motivo}<span className="block break-words text-xs font-normal text-muted-foreground md:hidden">{fechaCorta(s.mesObjetivo, true)}{s.nota ? ` · ${s.nota}` : ""}</span></TableCell>
                <TableCell className="pr-4 md:pr-6"><Badge variant="secondary">{ETIQUETA_ESTADO_SEG[s.estado as EstadoSeg] ?? s.estado}</Badge></TableCell>
                <TableCell className="hidden md:table-cell">{fechaCorta(s.mesObjetivo, true)}</TableCell>
                <TableCell className="hidden max-w-[22rem] whitespace-normal pr-6 text-muted-foreground md:table-cell">{s.nota ?? "—"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </CardContent></Card>
  );

  const historia = verClinica && (
    <Antecedentes
      pacienteId={p.id}
      inicial={{
        contexto: {
          embarazo: contexto?.embarazo ?? false, semanasEmbarazo: contexto?.semanasEmbarazo?.toString() ?? "", lactancia: contexto?.lactancia ?? false,
          anticoagulantes: contexto?.anticoagulantes ?? false, anticoagulanteNombre: contexto?.anticoagulanteNombre ?? "", inr: contexto?.inr?.toString() ?? "",
          inrFecha: contexto?.inrFecha?.toISOString().slice(0, 10) ?? "", reaccionAnestesia: contexto?.reaccionAnestesia ?? false, detalleAnestesia: contexto?.detalleAnestesia ?? "",
          implantesMetalicos: contexto?.implantesMetalicos ?? false, marcapasos: contexto?.marcapasos ?? false, claustrofobia: contexto?.claustrofobia ?? false,
          estudiosRecientes: contexto?.estudiosRecientes ?? "",
        },
        alergias: alergias.map((a) => ({ nombre: a.nombre, gravedad: a.gravedad, reaccion: a.reaccion ?? "" })),
        medicaciones: medicaciones.map((m) => ({ nombre: m.nombre, notas: m.notas ?? "" })),
        enfermedades: enfermedades.map((e) => ({ nombre: e.nombre, critica: e.critica, notas: e.notas ?? "" })),
      }}
    />
  );

  const evolucion = verEvolucion && (
    <>
      <EvolucionPaciente pacienteId={p.id} />
      {!radiologico && notasClinicas.length > 0 && (
        <section className="space-y-3" aria-label="Notas anteriores">
          <h3 className="text-sm font-medium">Notas anteriores ({notasClinicas.length})</h3>
          <p className="text-xs text-muted-foreground">Notas clínicas previas a las evoluciones firmadas. Solo lectura.</p>
          <NotasClinicas
            pacienteId={p.id} soloLectura
            notas={notasClinicas.map((n) => ({ id: n.id, texto: n.texto, autor: (n.autorId && nombreActor.get(n.autorId)) || "Sin autor", fecha: fechaHoraCompleta(n.fecha) }))}
          />
        </section>
      )}
      {ctx.rol === "admin_tenant" && !radiologico && <p className="text-sm"><Link href="/evolucion/plantillas" className="underline underline-offset-4">Administrar plantillas de evolución</Link></p>}
    </>
  );

  const clinico = verClinica && (
    <>
      <p className="text-sm text-muted-foreground">
        Módulo secundario y opcional. Este centro toma estudios de imagen por orden de los doctores remitentes: el odontograma,
        el plan de tratamiento y las notas clínicas son apoyo interno y no reemplazan la historia clínica del doctor tratante.
      </p>
      <Tabs defaultValue="odontograma" className="gap-4">
        <TabsList variant="line" className="w-max justify-start">
          <TabsTrigger value="odontograma">Odontograma</TabsTrigger>
          <TabsTrigger value="plan">Plan de tratamiento ({planItems.length})</TabsTrigger>
          <TabsTrigger value="notas">Notas clínicas ({notasClinicas.length})</TabsTrigger>
        </TabsList>
        <TabsContent value="odontograma">
          <Odontograma pacienteId={p.id} condiciones={condiciones.map((c) => ({ diente: c.diente, condicion: c.condicion }))} editable />
        </TabsContent>
        <TabsContent value="plan">
          <PlanTratamiento
            pacienteId={p.id}
            items={planItems}
            servicios={servicios.map((s) => ({ id: s.id, nombre: s.nombre, valor: precioFinal(s, "DIGITAL") ?? 0 }))}
            soloLectura={false}
          />
        </TabsContent>
        <TabsContent value="notas">
          <NotasClinicas
            pacienteId={p.id}
            soloLectura={false}
            notas={notasClinicas.map((n) => ({
              id: n.id, texto: n.texto, autor: (n.autorId && nombreActor.get(n.autorId)) || "Sin autor",
              fecha: fechaHoraCompleta(n.fecha),
            }))}
          />
        </TabsContent>
      </Tabs>
    </>
  );

  // Pestañas en orden por perfil; las que no aplican (false) se omiten. Admin conserva el orden base.
  const todas: (PestanaOrden | false)[] = [
    { valor: "resumen", etiqueta: "Contactos y equipo", contenido: resumen },
    { valor: "estudios", etiqueta: `Estudios (${p.estudios.length})`, contenido: estudiosTab },
    { valor: "ordenes", etiqueta: `Órdenes (${p.ordenes.length})`, contenido: <TablaOrdenes ordenes={p.ordenes} pacienteId={p.id} puedeGestionar={puedeGestionar} /> },
    puedeGestionar && { valor: "cartera", etiqueta: `Cartera${deuda > 0 ? ` (${cop(deuda)})` : ""}`, contenido: cartera },
    {
      valor: "consentimientos", etiqueta: "Consentimientos", contenido: (
        <Consentimientos
          pacienteId={p.id} vigentes={vigentes} ordenes={p.ordenes.map((o) => ({ id: o.id, numero: o.numero }))}
          registros={autorizaciones.map((a) => ({ id: a.id, tipo: a.tipo, finalidad: a.finalidad, otorgada: a.otorgada, fecha: fechaHoraCompleta(a.creadoEn), texto: a.textoMostrado, version: a.version }))}
        />
      ),
    },
    { valor: "seguimiento", etiqueta: `Seguimiento (${seguimientos.length})`, contenido: seguimiento },
    {
      valor: "hoja", etiqueta: "Hoja de vida", contenido: (
        <Card><CardContent className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted-foreground">Últimos movimientos. La hoja completa se puede filtrar por tipo, imprimir o guardar como PDF.</p>
            <Button asChild size="sm" variant="outline"><Link href={`/pacientes/${p.id}/hoja-de-vida`}><History /> Ver hoja de vida completa</Link></Button>
          </div>
          <HojaDeVida entradas={hoja.slice(0, 10)} />
        </CardContent></Card>
      ),
    },
    { valor: "entrega", etiqueta: `Entrega de resultados (${enlacesEntrega.length})`, contenido: <Card><CardContent><PanelEntrega enlaces={enlacesEntrega} /></CardContent></Card> },
    verClinica && { valor: "historia", etiqueta: "Historia clínica", contenido: historia },
    verEvolucion && { valor: "evolucion", etiqueta: radiologico ? "Línea de tiempo de imágenes" : "Evolución", contenido: evolucion },
    {
      valor: "laboratorio", etiqueta: `Laboratorio (${p.casosLab.length})`, contenido: (
        <>
          {puedeGestionar && <div className="flex justify-end"><CasoDialog pacientes={[]} ordenes={ordenesLab} pacienteFijo={p.id} /></div>}
          <TablaCasos
            mostrarPaciente={false} gestionar={puedeGestionar} pacientes={[]} ordenes={ordenesLab}
            casos={p.casosLab.map((c) => ({ ...c, paciente: p.nombre }))}
          />
        </>
      ),
    },
    verClinica && { valor: "clinico", etiqueta: "Módulo clínico (opcional)", contenido: clinico },
  ];
  // Las 5 primeras de cada rol quedan a la vista; el resto va en «Más secciones».
  const ORDEN: Record<string, string[]> = {
    admin_tenant: ["resumen", "estudios", "ordenes", "cartera", "evolucion", "historia", "consentimientos", "seguimiento", "hoja", "entrega", "laboratorio", "clinico"],
    especialista: ["historia", "evolucion", "resumen", "estudios", "ordenes", "consentimientos", "seguimiento", "hoja", "entrega", "laboratorio", "clinico"],
    recepcion: ["resumen", "ordenes", "cartera", "estudios", "consentimientos", "seguimiento", "hoja", "entrega", "laboratorio"],
  };
  const orden = ORDEN[ctx.rol];
  const pestanas = todas.filter((x): x is PestanaOrden => !!x);
  if (orden) {
    // Pestañas fuera de ORDEN van al final, no al principio (indexOf = -1).
    const pos = (v: string) => { const i = orden.indexOf(v); return i < 0 ? orden.length : i; };
    pestanas.sort((a, b) => pos(a.valor) - pos(b.valor));
  }

  return (
    <div className="space-y-6">
      {cabecera}
      <Avisos alertas={alertasClinicas} texto={p.alertas} noContactar={preferencia?.noContactar} />
      {tablero({ condiciones: verClinica ? condiciones.map((c) => ({ diente: c.diente, condicion: c.condicion })) : null, hoja, saldo: puedeGestionar ? deuda : undefined })}
      {secciones(pestanas)}
    </div>
  );
}
