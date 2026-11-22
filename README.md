# NOVA: Salto Estelar

Juego de plataformas 2D en dos versiones, con fines de aprendizaje. Toma como referencia de estructura y mecánicas
*Super Mario Bros. 3* (8 mundos con mapa, ~90 retos), con arte, personajes, nombres y niveles propios.

- `docs/GDD.md` — diseño: características comunes y por versión, personajes, enemigos, power-ups, mundos.
- `docs/PLAN.md` — plan por fases.
- `shared/` — datos compartidos: `worlds.json` (8 mundos, 90 retos) y `levels/*.json` (mapas ASCII).
- `web/` — versión web (Phaser 3 + TypeScript + Vite). **Nivel 1-1 jugable.**
- `native/` — versión nativa (MonoGame, C#) — pendiente (fase 4 del plan).
- `arte/` — plantillas de diseño de Nova y los enemigos (abrir `index.html` de cada carpeta).
- `tools/gen-data.mjs` — generó los JSON iniciales.

## Jugar la versión web
Desde la **raíz del proyecto** (los comandos se redirigen a `web/`):
```
npm run setup     # solo la primera vez: instala dependencias
npm run dev
```
Abrir http://localhost:5173

Otros comandos: `npm run build` (versión final), `npm run typecheck`, `npm run arte` (regenera las hojas de diseño).
También funcionan entrando antes a `web/` (`cd web` y `npm run dev`).

## Controles
← → mover · Z/Espacio saltar · X/Shift correr/disparar · ↓ agacharse · Esc pausa · Enter confirmar · Q/E cambiar de mundo en el mapa.

## Reemplazar el arte
Todo el arte se genera por código: Nova y los enemigos desde `arte/` (`NovaSprites.ts`, `EnemySprites.ts`),
el resto en `web/src/art/TextureFactory.ts`. Para usar un PNG propio, cópialo a
`web/public/assets/` y regístralo en `web/public/assets/overrides.json` con la misma clave (p.ej. `nova-s-idle`).
