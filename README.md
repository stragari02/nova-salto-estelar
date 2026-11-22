# NOVA: Salto Estelar

Juego de plataformas 2D en dos versiones, con fines de aprendizaje. Toma como referencia de estructura y mecánicas
*Super Mario Bros. 3* (8 mundos con mapa, ~90 retos), con arte, personajes, nombres y niveles propios.

- `docs/GDD.md` — diseño: características comunes y por versión, personajes, enemigos, power-ups, mundos.
- `docs/PLAN.md` — plan por fases.
- `shared/` — datos compartidos: `worlds.json` (8 mundos, 90 retos) y `levels/*.json` (mapas ASCII).
- `web/` — versión web (Phaser 3 + TypeScript + Vite). **Nivel 1-1 jugable.**
- `native/` — versión nativa (MonoGame, C#) — pendiente (fase 3 del plan).
- `tools/gen-data.mjs` — generó los JSON iniciales.

## Jugar la versión web
```
cd web
npm install
npm run dev
```
Abrir http://localhost:5173

## Controles
← → mover · Z/Espacio saltar · X/Shift correr/disparar · ↓ agacharse · Esc pausa · Enter confirmar · Q/E cambiar de mundo en el mapa.

## Reemplazar el arte
Todo el arte se genera por código (`web/src/art/TextureFactory.ts`). Para usar un PNG propio, cópialo a
`web/public/assets/` y regístralo en `web/public/assets/overrides.json` con la misma clave (p.ej. `nova-s-idle`).
