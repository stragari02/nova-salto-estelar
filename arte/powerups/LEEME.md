# Power-ups — plantillas de diseño

**Estado: aprobado y aplicado en el juego** (sprites en `web/src/art/PowerupSprites.ts`).

| Power-up | Sustituye a | Código interno | Efecto |
|---|---|---|---|
| Traje de combate | Cristal Estelar | `crystal` | Nova pequeña → Nova grande con armadura blanca (las piezas se arman sobre el cuerpo) |
| Robot compañero ECO | Flor Estelar | `flower` | ECO flota junto a Nova y dispara el plasma; el traje pasa a negro metálico reflejante |
| Campo de fuerza | (nuevo) | `shield` | Burbuja de paneles hexagonales azul eléctrico, 5 s; Nova no recibe daño y los enemigos que chocan quedan destruidos |

Los tres objetos salen de la caja **?** y se quedan **quietos** flotando sobre una peana (no caminan).

## Archivos
- `powerups-arte.mjs` — dibujo paramétrico (SVG): objetos, piezas de la armadura, ECO y campo de fuerza.
- `../personajePrincipal/nova-arte.mjs` — paletas `combate` (blanca) y `combateNegro` con detalles de armadura
  (peto con núcleo de energía, hombreras, guanteletes, rodilleras, placa de mandíbula y cresta).
- `generar.mjs` — genera las hojas `01`…`06` (`node arte/powerups/generar.mjs` o `npm run arte`).
- `index.html` — página para revisar todas las hojas.
