import type { Metadata } from "next";
import { VERSION_AVISO } from "@/lib/solicitud-demo";

// PENDIENTE REVISIÓN LEGAL: texto informativo redactado por el equipo; no publicar en producción sin aprobación.
// Faltan por definir: razón social, NIT y correo del responsable del tratamiento. Mientras falten: noindex y fuera del sitemap (RUTAS_PUBLICAS);
// al completar los datos, cambia robots a index y añade "/privacidad" a RUTAS_PUBLICAS.
export const metadata: Metadata = {
  title: "Aviso de privacidad",
  description: "Cómo trata Mesial Hub los datos personales y cómo ejercer tus derechos según la Ley 1581 de 2012.",
  alternates: { canonical: "/privacidad" },
  robots: { index: false, follow: true },
};

const secciones: [string, string[]][] = [
  ["Responsable del tratamiento", ["Mesial Hub es operado por [razón social y NIT por definir]. Cada centro que usa la plataforma es responsable de los datos de sus pacientes; Mesial Hub los trata por encargo de ese centro."]],
  ["Finalidades", [
    "Gestionar pedidos, citas, estudios, informes e historia clínica de los centros que usan la plataforma.",
    "Atender solicitudes de demostración y responder a quien nos escribe. Con la solicitud de demo guardamos la dirección IP truncada (sin el último bloque) como evidencia de tu consentimiento y para limitar abusos.",
    "Mantener la seguridad, la auditoría y la continuidad del servicio.",
  ]],
  ["Tus derechos (Ley 1581 de 2012)", ["Puedes conocer, actualizar y rectificar tus datos, pedir prueba de la autorización, ser informado del uso que se les da, presentar quejas ante la Superintendencia de Industria y Comercio, revocar la autorización y solicitar la supresión cuando no exista un deber legal de conservarlos."]],
  ["Datos sensibles", ["Los datos de salud son sensibles: no estás obligado a autorizar su tratamiento fuera de lo necesario para tu atención, y se conservan según la normativa de historia clínica."]],
  ["Canal de contacto", ["Para ejercer tus derechos escribe a [correo de contacto por definir]. Responderemos dentro de los plazos de la ley."]],
];

export default function Privacidad() {
  return (
    <div className="mx-auto max-w-3xl px-4 pb-12 pt-28 md:pb-16 md:pt-32">
      <h1 className="text-4xl font-semibold leading-[1.05] tracking-[-0.03em] md:text-5xl">Aviso de privacidad</h1>
      <p className="mt-4 text-muted-foreground">Cómo tratamos los datos personales en Mesial Hub.</p>
      <p className="mt-1 text-sm text-muted-foreground">Versión del aviso: {VERSION_AVISO}</p>
      {secciones.map(([t, ps]) => (
        <section key={t} className="mt-10">
          <h2 className="text-xl font-semibold">{t}</h2>
          {ps.map((p) => <p key={p} className="mt-3 leading-relaxed">{p}</p>)}
        </section>
      ))}
    </div>
  );
}
