import { PieVersion } from "../ingresar/pie-version";

export const metadata = { title: "Recuperar contraseña" };
export const dynamic = "force-dynamic";

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <PieVersion />
    </>
  );
}
