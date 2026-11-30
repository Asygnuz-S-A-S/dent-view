// Páginas públicas (landing, demo, privacidad). Estáticas: sin headers() ni base de datos; el rótulo "Ir a mi centro" lo resuelve el cliente (AccionesSesion).
// Cookie vencida: el botón dice "Ir a mi centro" y /inicio -> /ingresar, que tras iniciar sesión vuelve a /inicio (solo se mira presencia, por diseño).
import type { Metadata } from "next";
import { BarraPublica } from "@/components/publico/barra-publica";
import { PiePublico } from "@/components/publico/pie-publico";

// Dinámico para resolver metadataBase (canonical, og:image) con BETTER_AUTH_URL en ejecución, como robots.ts y sitemap.ts; en el build no existe.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  robots: { index: true, follow: true },
  openGraph: { type: "website", siteName: "Mesial Hub", locale: "es_CO", images: [{ url: "/marca/og.png", width: 1200, height: 630, alt: "Mesial Hub" }] },
  twitter: { card: "summary_large_image", images: ["/marca/og.png"] },
};

export default function LayoutPublico({ children }: { children: React.ReactNode }) {
  return (
    <>
      <BarraPublica />
      <main>{children}</main>
      <PiePublico />
    </>
  );
}
