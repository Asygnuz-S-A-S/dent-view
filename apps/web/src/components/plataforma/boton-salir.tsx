"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

export function BotonSalir() {
  const router = useRouter();
  return (
    <Button variant="outline" className="h-11" onClick={async () => { await authClient.signOut(); router.push("/ingresar"); router.refresh(); }}>
      <LogOut /> Salir
    </Button>
  );
}
