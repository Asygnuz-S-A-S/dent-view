import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ThemeProvider } from "next-themes";
import { Toaster } from "@/components/ui/sonner";

export const metadata: Metadata = { title: { default: "dent-view", template: "%s · dent-view" }, description: "Estudios odontológicos con visor incluido" };
// El teclado virtual reduce el viewport: el pie fijo de los paneles (Guardar) queda visible (Chrome Android; iOS lo ignora).
export const viewport: Viewport = { interactiveWidget: "resizes-content" };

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
