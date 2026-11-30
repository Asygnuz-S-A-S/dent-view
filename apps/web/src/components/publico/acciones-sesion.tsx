"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const boton = "inline-flex min-h-11 items-center whitespace-nowrap rounded-full px-4 text-sm font-semibold";
const coral = `${boton} bg-marca-coral text-marca-coral-ink hover:bg-marca-coral/85 motion-safe:active:scale-95`;

/** "Ingresar" + CTA de demo; si el servidor ve la cookie de sesión (solo presencia) el CTA pasa a "Ir a mi centro". */
export function AccionesSesion() {
  const [conSesion, setConSesion] = useState(false);
  useEffect(() => {
    fetch("/api/sesion-presente", { cache: "no-store" }).then((r) => r.json()).then((d) => setConSesion(!!d.conSesion)).catch(() => {});
  }, []);
  return conSesion ? (
    <Link href="/inicio" className={coral}>Ir a mi centro</Link>
  ) : (
    <>
      <Link href="/ingresar" className={`${boton} text-white/90 hover:bg-white/10 hover:text-white`}>Ingresar</Link>
      <Link href="/demo" className={coral}><span className="min-[400px]:hidden">Solicita demo</span><span className="hidden min-[400px]:inline">Solicita una demo</span></Link>
    </>
  );
}
