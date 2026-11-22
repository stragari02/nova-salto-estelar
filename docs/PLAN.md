# Plan de desarrollo — NOVA: Salto Estelar

> Documento vivo. Estado al **21-11-2026**. Marca `[x]` lo terminado y actualiza la sección *Estado actual*.

---

## 1. Objetivo general
Construir, con fines de aprendizaje, un juego de plataformas 2D completo inspirado en los clásicos
(8 mundos, 90 retos) con **arte, personajes y niveles propios**, en **dos versiones** que comparten datos y
sensación de juego: **web** (Phaser 3 + TypeScript) y **nativa** (MonoGame + C#).

## 2. Objetivos

### 2.1 Objetivos principales
| # | Objetivo | Cómo se mide |
|---|---|---|
| **O1** | **Jugabilidad fluida y precisa** en ambas versiones | Cumple el *Estándar de movimiento* (GDD §1.2.1): salto ≈ 135 px igual a 30/60/144 FPS, 60 FPS estables |
| **O2** | **Contenido completo**: 8 mundos, 90 retos, jefes y final | Los 90 nodos de `shared/worlds.json` tienen nivel jugable |
| **O3** | **Identidad visual propia y coherente** | Todo el arte sale de plantillas aprobadas en `arte/`; nada copiado de referencias |
| **O4** | **Dos versiones con paridad** | La nativa lee los mismos `shared/*.json` y pasa los mismos criterios de aceptación |
| **O5** | **Progreso y retos** | Inicio con estadísticas, mapa con scroll lateral, 2 retos obligatorios + contrarreloj opcional, guardado |
| **O6** | **Aprendizaje documentado** | GDD, plan y código comentados; cada sistema explicado en su archivo |

### 2.2 Objetivos secundarios
| # | Objetivo |
|---|---|
| S1 | Controles táctiles y soporte de mando (web) · vibración del mando (nativa) |
| S2 | Música y efectos de sonido propios (sintetizados o compuestos) |
| S3 | Editor de niveles que exporte el formato ASCII de `shared/levels` |
| S4 | Accesibilidad: remapeo de teclas, modo asistido (más vidas / sin tiempo), opciones de vídeo |
| S5 | Publicación: web como PWA (jugable sin conexión) e instalador de escritorio |
| S6 | Cooperativo local con Astro-2 |
| S7 | Pruebas automatizadas (física y partidas simuladas) para evitar regresiones |
| S8 | Gráficos más nítidos en pantallas grandes (renderizar a mayor resolución) |

---

## 3. Fases

Tamaño estimado: **S** = 1 sesión · **M** = 2–3 sesiones · **L** = 4+ sesiones.

### Fase 0 — Fundamentos · ✅ completada · S
**Objetivo:** definir el juego y la base técnica común.
- [x] GDD (características comunes y por versión) y plan
- [x] Datos compartidos: `worlds.json` (8 mundos / 90 nodos), formato ASCII de niveles
- [x] Estándar de física en `shared/fisica.json`
- [x] Repositorio Git con primer commit

### Fase 1 — Prototipo jugable web (nivel 1-1) · ✅ completada · M
**Objetivo principal:** un nivel completo y fluido de principio a fin (O1, O5).
- [x] Física propia de tiles: inercia, derrape, salto variable, coyote time, buffer, corrección de esquinas, medidor P
- [x] Sub-pasos de física ≤ 1/120 s (misma sensación a cualquier FPS)
- [x] Bloques, monedas, fragmentos estelares, baliza intermedia, portal con ruleta de cartas
- [x] Pantalla de inicio (estadísticas + tutorial), mapa de mundos con scroll lateral y vista previa
- [x] Retos: completar, 3 fragmentos, contrarreloj opcional · guardado en `localStorage`
- [x] Entrada robusta (pulsaciones cortas, teclas mantenidas al reiniciar)

**Objetivos secundarios:** [x] mando básico · [x] sonido sintetizado · [x] aviso de errores en desarrollo

### Fase 2 — Identidad visual · 🔶 en curso · M
**Objetivo principal:** que todo lo visible tenga el arte propio aprobado (O3).
- [x] Nova: hoja de modelo, 21 poses, 2 trajes, tamaños → aplicado al juego
- [x] Enemigos robot: Chatarrín, Blindo araña + Cápsula, Blindo Jet (provisional), Garfio, Bólido → aplicados
- [x] Tubos como silos alienígenas
- [x] Portal Estelar: 8 luces horarias, anillo interior giratorio y superficie de agua animada
- [ ] Bloques y suelo temáticos (caja de suministros, chatarra, metal) con el mismo estilo
- [ ] Power-ups y objetos: Cristal de energía, Flor Estelar, Chip vital, Astrocito, Fragmento
- [ ] Rediseñar Blindo Jet como araña con propulsores
- [ ] Fondo y paleta por mundo (al menos Mundo 1 definitivo)

**Objetivos secundarios:** iconos del HUD y del mapa con el nuevo estilo · pantalla de título con arte de Nova (S8: nitidez)

**Criterio de aceptación:** ningún gráfico provisional en el Mundo 1; todo generado desde `arte/`.

### Fase 3 — Mundo 1 completo (web) · ⏳ siguiente · L
**Objetivo principal:** los 8 nodos del Mundo 1 jugables (O2).
- [x] Nivel 1-2 *Colinas de Cristal*: colinas y **Cristal de rebote** (nueva mecánica)
- [ ] Niveles 1-3 a 1-6 (cada uno introduce una idea: plataformas móviles, cañones, ascenso vertical…)
- [ ] Cañones + Bólido (disparo, persecución) · escuadrones de 3 en el último nivel
- [ ] Fortaleza 1: Meteoro (prensa), lava, mini-jefe
- [ ] Nave Gremlin I: scroll automático y primer jefe (3 pisotones)
- [ ] Uso de las patas replegadas de Blindo y variante ámbar
- [ ] Estación de suministro de Kai + inventario de power-ups en el mapa
- [ ] Validador de niveles (detecta caracteres desconocidos, nivel sin inicio/meta)

**Objetivos secundarios:** música del Mundo 1 (S2) · controles táctiles (S1) · pruebas automáticas de partidas (S7)

**Criterio de aceptación:** se puede completar el Mundo 1 sin errores; los 3 retos de cada nivel son alcanzables.

### Fase 4 — Versión nativa con paridad (MonoGame) · L
**Objetivo principal:** la versión de escritorio iguala a la web hasta el Mundo 1 (O4).
- [ ] Proyecto MonoGame DesktopGL (.NET 8) en `native/`
- [ ] Bucle de juego, cámara y física portados leyendo `shared/fisica.json`
- [ ] Carga de `shared/worlds.json` y `shared/levels/*.json`
- [ ] Sprites: exportar a PNG desde `arte/` (script que rasteriza los SVG)
- [ ] Escenas: inicio, mapa, nivel, pausa, resultados · guardado en `%APPDATA%`
- [ ] Mando (XInput) con vibración

**Objetivos secundarios:** opciones de vídeo (pantalla completa, V-Sync) · S1 vibración

**Criterio de aceptación:** pasa los criterios del Estándar de movimiento (GDD §1.2.1) en los mismos niveles que la web.

### Fase 5 — Mundos 2 a 4 · L
**Objetivo principal:** nuevas mecánicas y contenido (O2).
- [ ] Mundo 2 Dunas de Marte: arena, torbellinos, pirámide
- [ ] Mundo 3 Océano de Europa: nado, corrientes, Medusa espacial, compañero Lumo
- [ ] Mundo 4 Planeta Titán: enemigos y bloques gigantes
- [ ] Power-ups: Mochila cohete, Escudo de gravedad · enemigos: Púa, Mecano, Espectro
- [ ] Jefes Gremlin II–IV

**Objetivos secundarios:** editor de niveles (S3) · Bip como guía en el mapa

### Fase 6 — Mundos 5 a 8 y final · L
**Objetivo principal:** completar los 90 retos (O2).
- [ ] Mundos 5–8: cielo, hielo, jungla de tubos, Núcleo Gremlin (flotas y tanques)
- [ ] Power-ups: Traje de basalto, Botas magnéticas
- [ ] Jefes V–VII y **Rey Gremlin** · final y créditos

**Objetivos secundarios:** cooperativo local Astro-2 (S6)

### Fase 7 — Pulido y publicación · M
**Objetivo principal:** versión 1.0 estable en ambas plataformas.
- [ ] Balance de dificultad y tiempos objetivo (contrarreloj)
- [ ] Rendimiento en equipos modestos y móviles
- [ ] Accesibilidad (S4) · PWA (S5) · instalador de escritorio (S5)

---

## 4. Método de trabajo (cada funcionalidad)
1. **Diseño** — describirlo en el GDD.
2. **Plantillas** — arte en `arte/<tema>/` (SVG paramétrico + `index.html` para revisar).
3. **Revisión** — aprobar o pedir cambios antes de tocar el juego.
4. **Implementación** — primero en la web; los datos y valores en `shared/`.
5. **Prueba** — en el navegador (partida real y simulada); el aviso de errores de desarrollo debe quedar limpio.
6. **Registro** — actualizar GDD/plan y hacer commit con un mensaje que explique el *porqué*.

**Definición de terminado:** compila sin errores (`npm run build`), probado en el navegador, documentado y en un commit.

## 5. Riesgos y mitigación
| Riesgo | Mitigación |
|---|---|
| Alcance muy grande (90 retos, 2 versiones) | Avanzar por mundos completos; la web va primero y la nativa porta lo ya probado |
| Arte incoherente entre fases | Todo sale de plantillas paramétricas aprobadas; paletas definidas en código |
| Diferencias de sensación web/nativa | Valores únicos en `shared/fisica.json` y criterios de aceptación medibles |
| Errores que congelan el juego | Destrucción diferida de sprites, aviso de errores en pantalla, partidas simuladas |
| Robots oscuros poco legibles sobre fondos oscuros | Probar cada diseño sobre el fondo real del mundo (franja de prueba en las hojas) |

## 6. Estado actual (21-11-2026)
- **Completado:** Fases 0 y 1; de la Fase 2, Nova, los enemigos robot y los tubos.
- **Fase 3 iniciada:** nivel 1-2 *Colinas de Cristal* jugable con el Cristal de rebote.
- **Siguiente:** nivel 1-3 *Puentes de Luz*; terminar la Fase 2 (bloques, objetos y Blindo Jet araña).
- **Pendientes conocidos:** cañones de Bólido, uso de las patas replegadas, variante ámbar, nitidez en pantallas grandes.

## 7. Estructura del proyecto
```
nova-salto-estelar/
├─ docs/        GDD.md (diseño) y PLAN.md (este plan)
├─ arte/        plantillas de diseño: personajePrincipal/, enemigos/
├─ shared/      worlds.json, fisica.json, levels/*.json  ← datos de ambas versiones
├─ tools/       scripts de generación de datos
├─ web/         Phaser 3 + TypeScript + Vite
└─ native/      MonoGame + C# (.NET 8) — Fase 4
```

## 8. Cómo añadir un nivel
1. Copiar `shared/levels/1-1.json` → `shared/levels/1-2.json` y editar el mapa ASCII (leyenda en el GDD §1.7).
2. En `shared/worlds.json`, poner `"level": "1-2"` en el nodo correspondiente.
3. Registrar el archivo en `web/src/data/levels.ts`.
