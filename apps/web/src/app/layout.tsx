import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ThemeProvider } from "next-themes";
import { Toaster } from "@/components/ui/sonner";
import { urlSitio } from "@/lib/rutas-publicas";

export const metadata: Metadata = { title: { default: "Mesial Hub", template: "%s · Mesial Hub" },
  applicationName: "Mesial Hub",
  manifest: "/site.webmanifest",
  icons: { icon: [{ url: "/favicon.ico", sizes: "16x16 32x32 48x48" }, { url: "/favicon.svg", type: "image/svg+xml" }], apple: "/apple-touch-icon.png" },
  description: "Estudios odontológicos con visor incluido",
  metadataBase: new URL(urlSitio()),
  robots: { index: false, follow: false } }; // privado por defecto; las páginas de (publico) lo reabren
// El teclado virtual reduce el viewport: el pie fijo de los paneles (Guardar) queda visible (Chrome Android; iOS lo ignora).
export const viewport: Viewport = { interactiveWidget: "resizes-content", viewportFit: "cover", themeColor: "#0D1B26" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" suppressHydrationWarning>
      <body>
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          {children}
          <Toaster richColors position="top-right" />
        </ThemeProvider>
      </body>
    </html>
  );
}
