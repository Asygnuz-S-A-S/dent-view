import { PieVersion } from "./pie-version";

export const metadata = { title: "Ingresar" };
export const dynamic = "force-dynamic";

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <PieVersion />
    </>
  );
}
