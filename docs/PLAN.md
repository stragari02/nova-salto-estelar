# Plan del proyecto — NOVA: Salto Estelar

## Estructura
```
marioBross/
├─ docs/        GDD.md (diseño) y PLAN.md (este plan)
├─ shared/      worlds.json + levels/*.json   ← datos usados por ambas versiones
├─ web/         Phaser 3 + TypeScript + Vite
└─ native/      MonoGame + C# (.NET 8)
```

## Fases

### Fase 1 — Núcleo jugable web (HOY)
- [x] GDD y plan
- [ ] Proyecto Vite + TS + Phaser
- [ ] Texturas generadas por código con claves reemplazables (`web/public/assets/overrides.json`)
- [ ] Física propia de tiles: movimiento, salto variable, coyote, buffer, corrección de esquinas, medidor de impulso
- [ ] Bloques (caja, chatarra, multimoneda, sólido, plataforma), monedas, fragmentos
- [ ] Enemigos: Espora, Gremlin (+ coraza), Gremlin alado, Planta voraz
- [ ] Power-ups: Cristal, Flor de plasma, Chip vital
- [ ] Nivel 1-1 completo con baliza intermedia y portal con ruleta
- [ ] Pantalla de inicio (estadísticas + tutorial) y mapa de mundos con scroll lateral
- [ ] Guardado de progreso y estadísticas

### Fase 2 — Mundo 1 completo (web)
- Niveles 1-2 a 1-6, fortaleza 1 (Meteoro, lava), nave 1 con primer jefe Gremlin
- Estación de suministro de Kai + inventario de power-ups en el mapa
- Música procedural/chiptune, más efectos de partículas
- Nuevos enemigos: Púa, Dron bala + cañón

### Fase 3 — Versión nativa al día (MonoGame)
- Proyecto MonoGame DesktopGL, bucle fijo con interpolación
- Port de la física, entidades y escenas (misma lógica, mismos JSON de `shared/`)
- Texturas: exportar las generadas por la web a PNG (o arte nuevo) → pipeline de contenido
- Mando con vibración, opciones de vídeo, guardado en `%APPDATA%`
- Web: controles táctiles, pantalla completa

### Fase 4 — Mundos 2 a 4
- Mecánicas: arena/torbellinos, agua (nado), tamaño gigante
- Power-ups: Mochila cohete, Escudo de gravedad; compañero Lumo
- Enemigos: Medusa, Mecano, Espectro
- Editor de niveles (web, exporta JSON compatible)

### Fase 5 — Mundos 5 a 8 y final
- Hielo, cielo, jungla de tubos, núcleo Gremlin (flota de naves y castillo)
- Power-ups: Traje de basalto, Botas magnéticas; Rey Gremlin
- Cooperativo local (Astro-2)

### Fase 6 — Pulido y publicación
- Balance de dificultad, accesibilidad (remapeo de teclas, modo asistido)
- PWA (web), instalador (nativa), pruebas de rendimiento en equipos modestos

## Cómo continuar con un nivel nuevo
1. Copiar `shared/levels/1-1.json` → `shared/levels/1-2.json` y editar el mapa ASCII (leyenda en el GDD).
2. En `shared/worlds.json`, poner `"level": "1-2"` en el nodo correspondiente.
3. Registrar el archivo en `web/src/data/levels.ts`.
