# Marca Mesial Hub: tokens, vidrio y capturas

Kit de logos en `docs/mesial-hub-logo-kit/`; los SVG que usa la app viven en `apps/web/public/marca` y se pintan con `components/marca/logo.tsx` (alterna claro/oscuro con `dark:`). No se redibujan.

## Tokens (`apps/web/src/app/globals.css`)
- `--marca-tinta` (#0D1B26): fondo del ícono, texto de marca, `--primary`, `theme-color`.
- `--marca-coral` (#FF6A4D): acento y campañas, `--chart-3`. Texto sobre coral: `--marca-coral-ink` (tinta).
- `--marca-coral-texto`: coral oscurecido para texto sobre fondo claro (AA). No uses `--marca-coral` como color de texto pequeño en claro.
- Foco: `focus-visible:ring-ring` (anillo sólido, contraste >= 3:1; no uses `ring-ring/50`).
- Pie de páginas públicas por token: `components/marca/con-tecnologia.tsx`, sin enlace (no filtra el token por Referer). La marca del centro (`cssMarca`) sigue siendo la protagonista.

## Vidrio
- `.vidrio` (menús, popovers, tarjetas flotantes) y `.vidrio-grueso` (hojas, paleta de comandos): tinte + brillo especular + `backdrop-filter`.
- Fallback sólido (`--popover`) sin soporte de `backdrop-filter`, con `prefers-reduced-transparency`, con alto contraste y cuando hay vidrio sobre otra hoja.
- Prohibido: vidrio sobre listas largas o tablas, y vidrio sobre vidrio.
- Con `prefers-reduced-motion` solo hay fundido, sin desplazamiento ni escala.

## Regenerar capturas (auditoría)
```
cd apps/web
npm run test:e2e:limpiar
UAT=1 FORCE_LOGIN=1 npx playwright test --project=uat
```
Salida en `apps/web/test-results/uat/` (no se versiona): rutas x {390, 768, 1280} x {claro, oscuro} por perfil y como visitante. Sube a `docs/qa/evidencias/mesial-hub-l6/` solo una selección.

## Decisiones de la ronda 2 de L6
- Colores demo de centros: Radex sin color propio (usa el predeterminado de Mesial Hub; un `#0d1b26` propio se aclaraba a gris en oscuro y el botón parecía deshabilitado) y Lumia `#b5391f` (coral oscuro); ya no se usa el teal anterior (`#0f766e`). `info`, `info-soft` e `info-ink` están en el tono de la tinta (243, croma baja): el tipo de centro no se ve como azul genérico.
- Paleta de salas (`COLORES_SALA` en `lib/agenda.ts`): `teal` y `sky` se conservan a propósito. Son colores que el centro elige para distinguir salas (dato guardado en `Sala.color`), no identidad de la marca ni estados.
- Objetivos táctiles: `Button` mide 44 px en móvil en todos sus tamaños (`max-md:h-11` / `max-md:size-11`). Exentos y marcados con `data-area-tactil`: las franjas de 15 min de la agenda y el botón «Llegó» (área táctil ampliada con `before:`); lo verifica `35-apariencia.spec.ts`.
- Safe-area: con `viewportFit: "cover"`, las barras fijas inferiores (`editor-informe`, `SheetFooter`) usan `pb-[max(...,env(safe-area-inset-bottom))]`.
- `/verificar/<código inexistente>` responde 404 con un `not-found.tsx` propio («Código no válido» y pie de marca).
- Anclas: `scroll-padding-top: 4.5rem` global en `globals.css` (barra pública de 56 px).
- Favicon del visor: `infra/compose.yaml` monta los favicon de Mesial Hub sobre los de OHIF (los `apple-touch-icon` del visor siguen siendo de OHIF).
- Rebuild completo (incluye el visor, necesario para el texto del parche): `docker compose -p dent-view -f infra/compose.yaml up -d --build web worker migrador caddy visor`.
- Lighthouse móvil: `npx lighthouse http://localhost:8080/ --form-factor=mobile --output=json` (y `/demo`); metas: rendimiento >= 90, accesibilidad >= 95, SEO >= 95.
