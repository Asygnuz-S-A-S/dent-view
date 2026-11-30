const nodos = [
  { n: "Lumia", x: 70, y: 50 }, { n: "Radia", x: 330, y: 50 }, { n: "Alejandro", x: 70, y: 210 }, { n: "Orion", x: 330, y: 210 },
];

/** Diagrama de la red: el símbolo de la marca al centro (SVG del kit, sin redibujar) y centros de demostración alrededor. */
export function RedCentros() {
  return (
    <svg viewBox="0 0 400 260" role="img" aria-label="Diagrama: cuatro centros conectados entre sí a través de Mesial Hub" className="h-auto w-full max-w-xl text-foreground">
      {nodos.map((c) => (
        <line key={c.n} x1={c.x} y1={c.y} x2={200} y2={130} stroke="currentColor" strokeOpacity={0.3} strokeWidth={1.5} strokeDasharray="4 4" />
      ))}
      <image href="/marca/mesial-hub-simbolo.svg" x={165} y={95} width={70} height={70} className="dark:hidden" />
      <image href="/marca/mesial-hub-simbolo-blanco-coral.svg" x={165} y={95} width={70} height={70} className="hidden dark:inline" />
      {nodos.map((c) => (
        <g key={c.n}>
          <circle cx={c.x} cy={c.y} r={7} fill="var(--marca-coral)" />
          <text x={c.x} y={c.y + (c.y < 130 ? -16 : 28)} textAnchor="middle" fontSize={15} fontWeight={600} fill="currentColor">{c.n}</text>
        </g>
      ))}
    </svg>
  );
}
