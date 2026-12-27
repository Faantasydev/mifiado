# 03 — Arquitectura técnica

| Pieza | Elección | Nota |
|---|---|---|
| Frontend | Preact + TypeScript + Vite | liviano para celulares antiguos; TS compila, no pesa |
| PWA | Service Worker + manifest instalable | offline real, sin tiendas en v1 |
| BD local | IndexedDB + Dexie | `src/data/db.ts` |
| Backend (Fase 2) | Cloudflare Workers + D1 SQL | $0 inicial |
| Hosting (Fase 2) | Cloudflare Pages, URL gratuita | sin dominio en v1 |
| Futuro | Capacitor → Play Store | mismo código |

**Implementado hoy:** app Vite/Preact en raíz con `src/{domain,data,ui,app,styles}` (en Fase 2 esto se separa en monorepo `apps/` + `packages/` conservando capas). Capas: `UI → servicios/dominio → repositorio → IndexedDB | API`.

**Checklist antes de desplegar la Fase 2:** límites/precios vigentes del plan gratuito de Workers/D1/Pages; PWA instalable y offline en Android e iPhone reales; capacidad local soportable.

**Rendimiento:** JS inicial ≤150 KB gzip, táctil ≥44×44 px, mínimo 320 px sin overflow, búsqueda local instantánea con 10.000 movimientos.

## Responsive por arquitectura (obligatorio para toda página)

La app es **mobile-first y responsive desde la arquitectura**, no un diseño de
celular estirado ni uno de escritorio recortado. Toda entrada nueva
(landing, app del tendero, panel admin y futuras) debe cumplir:

- **Breakpoints canónicos:** `<768px` móvil (1 columna) · `768–1023px` tablet
  (2 columnas) · `≥1024px` escritorio (grillas de 3 columnas / layouts a dos
  columnas según la página). Nada de breakpoints inventados por página.
- **Contenedor por entrada:** landing y admin = 1100px centrado (padding
  lateral 24px); app del tendero = `.merchant-shell` fluida 560px → 980px →
  1100px (`src/app/app.css`). `#app` nunca define ancho global (ver `06`).
- **Componentes fluidos:** `src/ui` no usa anchos fijos en px para contenedores;
  las páginas componen grillas envolventes (`display:grid` + `repeat(n, 1fr)`)
  alrededor de los componentes compartidos, sin bifurcarlos.
- **Sin overflow:** a 320px nada se sale horizontalmente; áreas táctiles
  ≥44×44px y texto secundario con contraste AA (≈`#555` sobre claro).
- **Verificación obligatoria al cerrar cada funcionalidad** (criterio de
  terminada, `07`): revisar 375px y 1280px —columnas correctas según breakpoint
  y cero scroll horizontal— además de las pruebas funcionales/de seguridad.
