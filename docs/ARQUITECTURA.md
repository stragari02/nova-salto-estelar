# Arquitectura del código — versión web

Guía para entender cómo está hecho el juego: qué hace cada clase, cómo se relacionan y qué pasa en cada frame.
Los diagramas usan **Mermaid** (GitHub y VS Code los muestran como dibujos).

---

## 1. Vista general por capas

```mermaid
flowchart TB
  subgraph Datos["📁 Datos compartidos (shared/) — los usa también la versión nativa"]
    fisica[fisica.json<br/>física, cámara, animación]
    worlds[worlds.json<br/>8 mundos, 90 nodos]
    lvls[levels/*.json<br/>mapas ASCII]
  end
  subgraph Arte["🎨 Diseño (arte/)"]
    novaArte[nova-arte.mjs]
    enemArte[enemigos-arte.mjs]
  end
  subgraph Web["🌐 Juego web (web/src)"]
    main[main.ts<br/>crea Phaser.Game]
    scenes[Escenas<br/>Boot · Title · WorldMap · Game]
    ents[Entidades<br/>Player · Enemy · PowerUp · Plasma]
    phys[Física<br/>TileWorld + Body]
    input[Controls]
    data[Datos<br/>levels · save · run · config]
    art[Generadores de arte<br/>NovaSprites · EnemySprites · TextureFactory]
    sfx[Sfx]
  end
  main --> scenes
  scenes --> ents
  scenes --> input
  scenes --> data
  ents --> phys
  ents --> sfx
  scenes --> sfx
  scenes --> art
  data --> fisica
  data --> worlds
  data --> lvls
  art --> novaArte
  art --> enemArte
```

| Capa | Carpeta | Responsabilidad |
|---|---|---|
| Escenas | `scenes/` | Cada "pantalla" del juego. Phaser llama a sus métodos `create()` y `update()` |
| Entidades | `entities/` | Todo lo que se mueve: la jugadora, los enemigos, los power-ups y el plasma |
| Física | `physics/` | El mapa de tiles y la colisión de cajas (AABB) contra él |
| Entrada | `input/` | Teclado y mando traducidos a acciones (`left`, `jump`, `jumpPressed`…) |
| Datos | `data/`, `config.ts` | Niveles, mundos, partida en curso, guardado y constantes |
| Arte | `art/` | Convierte los diseños SVG en texturas al arrancar |
| Sonido | `audio/` | Efectos sintetizados con WebAudio |

---

## 2. Diagrama de clases

```mermaid
classDiagram
  direction LR

  class PhaserScene["Phaser.Scene"]
  <<library>> PhaserScene

  class BootScene {
    +preload() carga overrides.json
    +create() carga PNG de reemplazo
    -finish() genera texturas → Title
  }
  class TitleScene {
    -controls: Controls
    +create() logo, estadísticas, tutorial
    +update() Enter → WorldMap
  }
  class WorldMapScene {
    -nodes: MapNode[]
    -sel: number
    +create() dibuja 8 mundos
    -select(i) tarjeta + vista previa
    -play() → GameScene(levelId)
    +update() flechas, scroll lateral
  }
  class GameScene {
    +world: TileWorld
    +player: Player
    +state: play|paused|clear|over
    -enemies: Enemy[]
    -powerups: PowerUp[]
    -plasmas: Plasma[]
    -coins, fragments, beacon, portal
    +init(levelId) / create()
    +update(time, delta) bucle principal
    +bumpTile(tx, ty, strong)
    +spawnPlasma(player)
    +addScore() addCoin() addLife()
    +puff() dust() legBurst() crystalBounce()
    +isOnScreen(x)
    -updateEntities(dt) colisiones
    -updateCamera(dt)
    -startClear() / onDeath() / openPause()
  }
  PhaserScene <|-- BootScene
  PhaserScene <|-- TitleScene
  PhaserScene <|-- WorldMapScene
  PhaserScene <|-- GameScene

  class Controls {
    +left right up down jump run
    +jumpPressed runPressed confirmPressed...
    +update() lee teclado y mando
  }

  class TileWorld {
    +cols rows data
    +get(tx, ty) / set(tx, ty, t)
    +move(body, dt) colisiona y devuelve techo golpeado
    +tileUnderFeet(body, t)
    +overlapsSolid(x, y, w, h)
    +hasGroundAhead(body, dir)
  }
  class Body {
    <<interface>>
    x y w h vx vy
    onGround hitLeft hitRight hitCeil
  }
  class T {
    <<enum>>
    Empty, Ground, Brick, cajas, Used, Solid
    Platform, tubos, Bounce
  }

  class Player {
    +body: Body
    +sprite
    +power: 0|1|2
    +pMeter facing invuln dead grabbed
    +update(dt, controls)
    +setPower(p) hurt() die()
    +bounce(held)
    +grab() releaseFromGrab()
    -animate(dt)
  }

  class Enemy {
    <<abstract>>
    +body: Body
    +sprite
    +dir active removed dying harmless
    +stompable isMovingShell
    +update(dt)
    #tick(dt)*
    +onStomp(player)*
    +onTouch(player)
    +kill(fromX)
    +remove()
    #walk(dt, speed)
  }
  class Chatarrin {
    -state: patrol|alert|charge
    patrulla, oscila y carga
  }
  class Blindo {
    +state: walk|broken|shell|spin
    +jet: boolean
    +kick(fromX)
    araña → Cápsula
  }
  class Garfio {
    -phase: hidden|up|out|down|grab|dead
    +exposed
    atrapa a Nova
  }
  class Bolido {
    -angle
    vuela y persigue
  }
  Enemy <|-- Chatarrin
  Enemy <|-- Blindo
  Enemy <|-- Garfio
  Enemy <|-- Bolido

  class PowerUp {
    +kind: crystal|flower|oneup
    +update(dt) +hop() +remove()
  }
  class Plasma {
    +update(dt) +explode() +remove()
  }

  GameScene *-- TileWorld : crea
  GameScene *-- Player : crea
  GameScene *-- "0..*" Enemy : crea según el mapa
  GameScene *-- "0..*" PowerUp
  GameScene *-- "0..2" Plasma
  GameScene --> Controls
  TitleScene --> Controls
  WorldMapScene --> Controls
  Player --> Body
  Enemy --> Body
  PowerUp --> Body
  Plasma --> Body
  TileWorld ..> Body : mueve
  TileWorld ..> T
  Player ..> GameScene : bumpTile, spawnPlasma, dust
  Enemy ..> GameScene : world, player, puff, stats
  Garfio ..> Player : grab / release
```

**Cómo leerlo:** `<|--` es herencia ("es un"), `*--` es composición ("GameScene crea y es dueña de…"),
`-->` es "usa", `..>` es "llama a / depende de".

---

## 3. Qué hace cada clase

### Escenas (`scenes/`)
| Clase | Qué hace en el juego |
|---|---|
| **BootScene** | Pantalla de arranque invisible. Carga los PNG de reemplazo (si hay), **genera todas las texturas** (Nova y robots desde `arte/`, el resto con `TextureFactory`) y pasa a Title. |
| **TitleScene** | Pantalla de inicio: logo animado, **estadísticas** guardadas y **tutorial** rápido. Enter → mapa. |
| **WorldMapScene** | **Mapa de mundos**: 8 paneles con scroll lateral, nodos bloqueados/completados, tarjeta con vista previa del nivel y sus retos. Enter → nivel. |
| **GameScene** | **El nivel jugable.** Construye el mundo a partir del mapa ASCII, crea a Nova y a los enemigos, ejecuta la física por sub-pasos, resuelve todas las colisiones entre entidades, mueve la cámara, dibuja el HUD y gestiona pausa, muerte y fin de nivel. Es el "director" que coordina a todos los demás. |

### Entidades (`entities/`)
| Clase | Qué hace en el juego |
|---|---|
| **Player** | Nova. Convierte los controles en movimiento con inercia (aceleración, derrape, salto variable, coyote time, buffer, medidor P), cambia de forma (pequeña / potenciada / Flor Estelar), recibe daño, muere, rebota en cristales, puede ser atrapada por Garfio y elige el frame de animación. |
| **Enemy** *(abstracta)* | Base común de los robots: caja física, sprite, caminar con gravedad y girar en paredes, morir dando la vuelta y eliminarse de forma segura (sprite destruido al final del frame). Cada hijo implementa `tick()` (su IA) y `onStomp()` (qué pasa al pisarlo). |
| **Chatarrin** | Esfera flotante: patrulla, al ver a Nova oscila y luego **carga**. Al pisarlo queda destruido. |
| **Blindo** | Robot araña. Al pisarlo pierde las patas → **Cápsula** (`shell`), que se patea (`spin`) y derriba a otros. Con `jet = true` es Blindo Jet. |
| **Garfio** | Brazo con pinza que sube y baja de un tubo. Si toca a Nova la **atrapa** (`grab`) y la suelta herida. |
| **Bolido** | Dron sin gravedad que gira poco a poco hacia Nova. |
| **PowerUp** | Cristal de energía, Flor Estelar o Chip vital que **emerge** de una caja y se desplaza. |
| **Plasma** | Bola de plasma de Nova (Flor Estelar): rebota en el suelo y explota contra paredes o enemigos. |

### Física (`physics/TileWorld.ts`)
| Elemento | Qué hace |
|---|---|
| **TileWorld** | La rejilla del nivel (un número por tile, ver enum `T`). Su método clave es **`move(body, dt)`**: mueve una caja primero en X y luego en Y, la saca de los tiles sólidos, respeta las plataformas atravesables, aplica la **corrección de esquinas** y devuelve el bloque golpeado con la cabeza. |
| **Body** | Una caja de colisión con velocidad y banderas (`onGround`, `hitLeft`…). La usan todas las entidades. |
| **T** | Tipos de tile: suelo, ladrillo, cajas, sólido, plataforma, tubo, cristal de rebote… |

### Datos y soporte
| Módulo | Qué hace |
|---|---|
| **Controls** | Traduce teclado (eventos globales, sobreviven al reinicio del nivel) y mando a acciones; distingue "mantenido" de "recién pulsado". |
| **config.ts** | Constantes. La física, la cámara y la animación salen de `shared/fisica.json` (estándar aprobado). |
| **levels.ts** | Lista de mundos y niveles (`WORLDS`, `getLevel()`). |
| **run.ts** | Estado de la **partida en curso** (vidas, puntos, monedas, forma, cartas) y del **intento** actual (baliza, fragmentos, tiempo). Vive en `registry` de Phaser y sobrevive al reiniciar el nivel. |
| **save.ts** | **Guardado** permanente en `localStorage`: estadísticas, niveles completados, retos, mejores tiempos. |
| **NovaSprites / EnemySprites** | Llaman a `nova-arte.mjs` / `enemigos-arte.mjs`, convierten cada pose SVG en imagen y la registran como textura. |
| **TextureFactory** | Dibuja con Canvas el resto: tiles, objetos, fondos, UI. |
| **Sfx** | Efectos de sonido generados con osciladores. |
| **ui.ts** | Ayudas para texto, paneles y el fondo espacial con parallax. |

---

## 4. Flujo entre pantallas

```mermaid
stateDiagram-v2
  [*] --> Boot
  Boot --> Title : texturas listas
  Title --> WorldMap : Enter
  WorldMap --> Title : Esc
  WorldMap --> Game : Enter en un nodo desbloqueado
  Game --> Game : muerte con vidas (reinicia el nivel)
  Game --> WorldMap : nivel completado / salir desde pausa / fin de partida
```

---

## 5. Qué pasa en cada frame (GameScene.update)

```mermaid
sequenceDiagram
  participant Phaser
  participant GS as GameScene
  participant C as Controls
  participant P as Player
  participant TW as TileWorld
  participant E as Enemigos / objetos

  Phaser->>GS: update(time, delta)
  GS->>C: update() — leer teclas
  Note over GS: dt limitado a 1/30 s y dividido<br/>en sub-pasos de ≤ 1/120 s
  loop cada sub-paso
    GS->>P: update(h, controls)
    P->>TW: move(body) — colisión con tiles
    TW-->>P: bloque golpeado con la cabeza
    P->>GS: bumpTile() (si golpeó un bloque)
    GS->>E: update(h) de cada enemigo, power-up y plasma
    E->>TW: move(body)
    GS->>GS: updateEntities — Nova vs enemigos (pisar o recibir daño),<br/>cápsula vs enemigos, plasma vs enemigos,<br/>power-ups, monedas, fragmentos, baliza, portal
  end
  GS->>GS: updateCamera() y updateHud()
```

---

## 6. Ejemplos de interacción

### Nova pisa a un Blindo
```mermaid
sequenceDiagram
  participant GS as GameScene
  participant P as Player
  participant B as Blindo
  GS->>GS: overlap(P.body, B.body) y Nova cae desde arriba
  GS->>B: onStomp(P)
  B->>B: state = broken (patas destrozadas)
  B->>GS: legBurst() — partículas
  GS->>P: bounce(jumpHeld) — Nova rebota
  GS->>GS: addScore(100 · combo)
  Note over B: 0,3 s después → state = shell (Cápsula)
  GS->>B: onTouch(P) cuando Nova la toca de lado
  B->>B: kick() → state = spin (gira a 430 px/s)
```

### Nova golpea una caja desde abajo
```mermaid
sequenceDiagram
  participant P as Player
  participant TW as TileWorld
  participant GS as GameScene
  P->>TW: move(body) choca con el techo
  TW-->>P: {tx, ty} del bloque
  P->>GS: bumpTile(tx, ty, esGrande)
  alt caja con power-up
    GS->>GS: crea PowerUp (Cristal o Flor Estelar)
  else ladrillo y Nova grande
    GS->>TW: set(tx, ty, Empty) — se rompe
  else caja con moneda
    GS->>GS: addCoin()
  end
  GS->>GS: hitAbove() — derriba enemigos encima del bloque
```

### Garfio atrapa a Nova
```mermaid
sequenceDiagram
  participant GS as GameScene
  participant G as Garfio
  participant P as Player
  GS->>G: onTouch(P) (Garfio fuera del tubo)
  G->>P: canBeGrabbed()?
  G->>P: grab() — Nova se congela e invisible
  Note over G: muestra el frame "atrapando" 0,75 s
  G->>P: releaseFromGrab(x, y)
  P->>P: hurt() + sale despedida
```

---

## 7. Dónde tocar para…
| Quiero… | Archivo |
|---|---|
| Cambiar cómo salta o corre Nova | `shared/fisica.json` (¡estándar aprobado: consultar antes!) |
| Crear un nivel | `shared/levels/*.json` + registrarlo en `web/src/data/levels.ts` |
| Añadir un enemigo | Nueva clase que extienda `Enemy` en `entities/Enemies.ts`, su letra en `GameScene.buildLevel()` y su dibujo en `arte/enemigos` |
| Añadir un tipo de bloque | Valor en el enum `T` (`TileWorld.ts`), dibujo en `TextureFactory.drawTileset()`, letra en `CHAR_TILE` (`GameScene.ts`) |
| Cambiar el aspecto de Nova o los robots | `arte/personajePrincipal/nova-arte.mjs`, `arte/enemigos/enemigos-arte.mjs` |
| Cambiar el HUD | `GameScene.buildHud()` y `updateHud()` |
