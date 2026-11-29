# NOVA: Salto Estelar — Documento de Diseño (GDD)

Juego de plataformas 2D con scroll lateral **inspirado** en los plataformas clásicos de los 80/90
(saltar, pisar enemigos, bloques con premios, monedas, mapa de mundos). Todo el arte, los personajes,
los nombres y los niveles son propios. Proyecto con fines de aprendizaje, en dos versiones:

> **Referencia de diseño:** *Super Mario Bros. 3* (Nintendo, 1988). De él tomamos solo ideas de **estructura
> y mecánica de género**: 8 mundos con mapa de nodos (niveles, fortalezas, naves), ~90 retos, medidor de
> carrera (P), cartas al terminar el nivel, power-ups que cambian a la protagonista y enemigos que se pisan
> o se patean. **No se usa** nada de su arte, personajes, nombres, música ni diseño de niveles.

| Versión | Tecnología | Carpeta |
|---|---|---|
| Web | TypeScript + Phaser 3 + Vite | `web/` |
| Nativa (escritorio) | C# + MonoGame (.NET 8) | `native/` |
| Datos compartidos | JSON (niveles, mundos) | `shared/` |

---

## 1. Características comunes (ambas versiones deben cumplirlas)

### 1.1 Jugabilidad
- **Movimiento con inercia**: aceleración, desaceleración, derrape al cambiar de dirección.
- **Caminar / correr**: botón de correr. Correr en el suelo carga el **Medidor de Impulso** (P-meter).
  Lleno = velocidad máxima y salto más alto.
- **Salto variable**: mantener el botón = salto más alto; soltarlo = corte del salto.
- **Asistencias modernas** para que el control se sienta justo:
  - *Coyote time* (≈90 ms para saltar después de dejar una plataforma).
  - *Buffer de salto* (≈120 ms: si pulsas saltar un poco antes de tocar el suelo, igual salta).
  - *Corrección de esquinas*: si la cabeza roza la esquina de un bloque, se desliza en lugar de chocar.
  - Gravedad mayor al caer y "flotación" breve en el punto más alto del salto.
- **Agacharse** (en forma grande).
- **Pisar enemigos** con rebote (más alto si mantienes saltar).
- **Bloques**: caja de suministros (moneda / power-up / vida), bloque de chatarra (se rompe en forma grande),
  bloque multimoneda, bloque sólido, plataformas atravesables desde abajo.
- **Daño**: forma con power-up → forma pequeña con invulnerabilidad parpadeante; forma pequeña → pierde vida.
- **Tiempo límite** por nivel, **puntuación**, **vidas**, **baliza intermedia** (checkpoint).
- **Meta**: **Portal Estelar** (ver §3.6) con ruleta de cartas encima (estrella / planeta / cohete); 3 cartas iguales = vidas extra.

### 1.2 Rendimiento ("fluido, sin cortes")
- 60 FPS mínimos; compatibilidad con monitores de 120/144 Hz (paso de tiempo variable con límite y sub-pasos de colisión).
- Física y colisión de tiles **propias** (mismo algoritmo en ambas versiones), no dependemos de motores externos.
- Solo se actualizan los enemigos cercanos a la cámara.
- Sin cargas durante el juego: todo se genera o carga al inicio.
- Cámara suave con zona muerta y anticipación horizontal.

### 1.2.1 ⭐ Estándar de movimiento (aprobado)
La sensación de control de Nova en la versión web fue **aprobada como estándar del proyecto**.
Todas las versiones y todos los niveles deben respetarla.

**Fuente única:** `shared/fisica.json`. La web la lee en `web/src/config.ts`; la nativa debe leer el
mismo archivo (no copiar los números al código). Cambiar un valor = cambiarlo para ambas versiones,
y solo tras probar la sensación de juego.

**Qué produce la fluidez** (cada punto es obligatorio en ambas versiones):

| Técnica | Cómo | Valor estándar |
|---|---|---|
| Paso de tiempo | `dt` variable por frame, limitado | máx. 1/30 s |
| Sub-pasos de física | cada frame se divide en pasos iguales de como máximo 1/120 s (las pulsaciones solo cuentan en el primero) | ≤ 1/120 s |
| Colisión sin túneles | sub-pasos de movimiento, eje X y luego Y | ≤ 0,4 tile por sub-paso |
| Ritmo de Nova (2026-11-29) | todo su movimiento va un 15 % más rápido con las mismas trayectorias: velocidades ×1,15, aceleraciones y gravedad ×1,3225, tiempos del medidor P ÷1,15 (coyote y buffer sin cambios). Mismas alturas y distancias de salto; los niveles no cambian | salto mantenido: 4,25 tiles en 0,68 s en el aire |
| Inercia | aceleración / desaceleración, no velocidad instantánea | caminar 241, correr 380, impulso P 460 px/s |
| Derrape | desaceleración fuerte al invertir dirección + polvo | 3174 px/s² |
| Salto variable | gravedad menor mientras se mantiene el botón; al soltarlo subiendo, la velocidad se recorta (salto corto). No afecta a géiseres, cristales ni pisotones | subir 1984 / caer 3571 px/s²; recorte ×0,45 si sube a más de 207 px/s (toque de 1 frame ≈ 0,75 tiles, mantenido ≈ 4,25) |
| Control en el aire | soltar la dirección frena con firmeza | 1058 px/s² (de caminar a parado en ≈ 0,23 s) |
| Flotación en el punto alto | gravedad ×0,55 si \|vy\| < 70 con el botón mantenido | — |
| Salto más alto corriendo | bonus proporcional a la velocidad, extra con P lleno | +70 / +40 px/s |
| Coyote time | se puede saltar poco después de dejar el borde | 0,09 s |
| Buffer de salto | un salto pulsado justo antes de aterrizar se ejecuta | 0,12 s |
| Corrección de esquinas | la cabeza se desliza si roza el borde de un bloque | 10 px |
| Entrada sin pérdidas | las pulsaciones se registran como eventos, no solo por estado | — |
| Cámara | seguimiento exponencial independiente del FPS + anticipación según velocidad; en vertical sube si Nova se acerca al borde superior (géiseres, cristales) y vuelve al suelo | seguimiento 9, anticipación ×0,35 (máx. 110 px, suavizado 6,5, ≤ 520 px/s); margen superior 150 px |
| Medidor P en el aire | no se vacía mientras se vuela a ≥ 85 % de la velocidad de carrera | — |
| Mando | zona muerta del stick 20 % horizontal / 30 % vertical; arriba/abajo solo si el stick apunta sobre todo en vertical | — |
| Pisotón | cayendo con los pies en el 60 % superior del enemigo; tiene prioridad sobre el daño | — |
| Buffer de salto en congelados | un salto pulsado al final de una transformación o de un instante congelado se ejecuta al terminar | 0,12 s |
| Cinta transportadora | saltar desde ella conserva su empuje en el aire hasta aterrizar, nadar o chocar | ±80 px/s (≈ 2 tiles por salto) |
| Cristal: rebote alto | también si el salto se pulsó justo antes de tocarlo (buffer) | 0,12 s |
| Reaparición | animación de muerte y fundido cortos | 1,4 s + 0,2 s (≈ 1,65 s hasta volver a jugar) |
| Buffer en el pisotón | rebote alto también si el salto se pulsó justo antes de pisar | 0,12 s |
| Buffer de disparo | si ya hay el máximo de plasma en pantalla, la pulsación espera hueco | 0,1 s |
| Hitbox justa | el contacto con un enemigo exige meterse en su cuerpo; rozar el borde no hiere (el pisotón usa la caja completa) | 3,5 px por lado |
| Pantalla de baja latencia | lienzo «desynchronized»: hasta un frame menos de retraso; se desactiva en Opciones si se ve un corte | activada por defecto |
| Cola de sonido | el mismo efecto pedido varias veces a la vez suena una sola | 35 ms |
| Squash & stretch | estirar al saltar, aplastar al aterrizar, volver suave | 0,8×1,2 / 1,15×0,85, retorno 14 |
| Animación | 4 frames caminar, 6 correr, despegue/salto/caída/aterrizaje; velocidad de ciclo según velocidad | ver `animacion` en el JSON |

**Criterios de aceptación para la versión nativa** (deben coincidir con la web, mismo nivel y misma entrada):
- Salto mantenido desde parado: **≈ 135 px** de altura (medido en la web: 135,0 / 135,9 / 135,5 px a 30 / 60 / 144 FPS).
- Toque corto (soltar enseguida): **≈ 75–80 px** (depende de cuánto dura la pulsación).
- Velocidad de carrera: **330 px/s**; con el medidor de impulso lleno (≈ 1,1 s corriendo) **400 px/s**.
- Un salto pulsado 0,1 s antes de tocar el suelo debe ejecutarse; uno pulsado 0,08 s después de dejar el borde, también.
- A 30, 60 y 144 FPS la altura del salto mantenido no debe variar más de ±3 px.

### 1.3 Pantallas
1. **Pantalla de inicio**: logo, fondo animado, **estadísticas** guardadas (monedas totales, enemigos derrotados,
   niveles completados, retos logrados, muertes, tiempo jugado) y **tutorial resumido** (controles y consejos).
2. **Mapa de mundos**: 8 mundos en paneles con **scroll lateral**. Cada mundo tiene un **fondo temático**
   (Pradera Lunar: suelo lunar con cráteres; Dunas de Marte: dunas rojas; Europa: hielo agrietado sobre el océano;
   Titán: bruma y lagos de metano; Saturno: nubes y anillos; Plutón: glaciar; Jungla de Tubos; Núcleo: ríos de magma).
   Los retos son **lugares del terreno**: valles/cráteres (niveles), torres (fortalezas), platillos (naves) y el castillo;
   se unen con senderos de puntos y una bandera marca los completados.
   - **Requisitos**: cada reto lista en `shared/worlds.json` (`requires`) los retos que deben estar completados
     (todos) para desbloquearlo. Así el jugador **elige su camino**: p. ej. en el mundo 1, 1-3 requiere 1-1 y 1-2,
     la Fortaleza requiere 1-2, y 1-6 requiere 1-3, 1-4 y 1-5. El primer reto de cada mundo requiere la nave del
     mundo anterior. Los requisitos los genera `tools/gen-world-graph.mjs` (mundo 1 a mano; el resto, a partir del orden).
   - Navegación: flechas al reto más cercano en esa dirección; Q/E cambia de mundo.
   - **Ficha** del reto seleccionado: vista previa del nivel; nombre, tipo y requisitos (✔/○); sus retos con estado;
     y los **3 últimos logros** conseguidos en ese reto (completado, fragmentos, contrarreloj, mejor tiempo, récord).
3. **Nivel** con HUD: mundo-nivel, puntuación, monedas, vidas, tiempo, fragmentos estelares, medidor de impulso.
4. **Pausa** (reto, fragmentos y tiempo del intento; Continuar · Reintentar el reto · Opciones · Salir al mapa),
   **Nivel completado** (resumen de retos) y **Fin de partida**.
5. **Opciones** (tecla O en el título y el mapa, o desde la pausa): volumen de música y de efectos (0–10),
   sacudidas de cámara sí/no, pantalla completa y, solo desde el título, borrar la partida (pide confirmación).
   Se guardan aparte de la partida.
6. **Estación de Kai** (tienda, tecla T en el mapa). Dos monedas:
   - **Astrocitos** para gastar = los recogidos en total − los gastados (`save.spent`). Suministros para la partida
     en curso: Traje de combate 40 · Robot ECO 100 · Campo de fuerza al empezar el próximo reto 30 · Vida extra 60.
   - **Fragmentos estelares**: no se gastan; al reunirlos se activan **mejoras permanentes**:
     15 ★ Imán de astrocitos (atrae los de menos de 3 tiles) · 40 ★ Campo de entrada (3 s al empezar cada reto) ·
     90 ★ Traje de reserva (tras perder una vida vuelves con el traje de combate).
7. **Final y créditos**: al superar por primera vez el Castillo del Rey Gremlin (8-C) se ve el epílogo
   (Nova vuelve a casa), los créditos con el reparto y el resumen de la partida. Después se puede volver
   a ver desde Opciones en el título.

### 1.3.1 Música
Chiptune generado en tiempo real (sin archivos). Una pista por pantalla y temática:
título, mapa, cada mundo (pradera, desierto, océano, gigante, cielo, hielo, jungla, núcleo),
fortaleza, castillo, nave y **jefe** (suena al despertar; se apaga al derrotarlo).
Cada pista: tonalidad, escala, 4 acordes, tempo e instrumentos; la melodía se compone una vez con una semilla
(forma de 16 compases en bucle, A A' B B' · A* A*' C C': la segunda mitad lleva adornos en la melodía, un
tercer motivo, bajo y batería más movidos y un arpegio al final, para que el bucle de ≈ 25-40 s no canse).
Tempos de nivel entre 104 y 160 BPM (jefe 168). Se baja durante la pausa y se corta al morir o al cruzar el portal.

### 1.4 Retos por nivel
Obligatorios (cuentan para el progreso):
1. **Completar** el nivel.
2. **Fragmentos estelares**: encontrar los 3 fragmentos ocultos del nivel.

Opcional (siempre visible, nunca cuenta como fallo):
3. **Contrarreloj**: terminar por debajo del tiempo objetivo (`parTime` en el JSON del nivel).
   Se muestra con ★ dorada si se logra y ○ gris si no; se cuenta aparte en las estadísticas.

### 1.5 Progreso guardado
Estadísticas, niveles desbloqueados, retos y mejores tiempos (web: `localStorage`; nativa: archivo JSON en `%APPDATA%`).

- **Tres partidas** (backlog P3-22): al pulsar Enter en el título se elige la partida (cada una muestra retos,
  fragmentos, tiempo y logros, o «Vacía»). La 1 usa la clave de siempre, así que las partidas antiguas siguen en ella;
  la elegida se recuerda. «Borrar la partida N» (Opciones, desde el título) borra solo la actual.
- **Logros globales** (backlog P3-21, `data/achievements.ts`): 16 logros calculados con el guardado (robots,
  jefes, astrocitos, bloques, fragmentos, contrarrelojes, mundos, secretos, atajos, 3 tarjetas iguales, mundo sin
  morir, 100 %). Se avisa al conseguirlos (arriba a la derecha) y se ven en Opciones → Logros.

### 1.5.1 Ayudas y sensación de golpe (backlog P3-18 a P3-20)
- **Power-up activo en el HUD**: casilla junto a los puntos con el Traje, ECO o ECO ×2 (salta al conseguirlo).
- **Ayudas la primera vez** (se guardan en `hints`): correr (al empezar), cajas ? y Cristal de rebote (al verlos
  cerca) y el impulso (al llenarse). Un cartel breve abajo, una sola vez por partida.
- **Daño**: instante congelado (0,12 s), Nova en blanco, sonidos distintos al perder el Traje (salen volando sus
  piezas) o a ECO (se apaga y cae). **Muerte**: destello, sacudida, chispas, la pantalla se oscurece y Nova sale
  despedida girando.

### 1.6 Controles (ambas)
| Acción | Teclado | Mando |
|---|---|---|
| Mover | ← → / A D | Cruceta / stick |
| Agacharse | ↓ / S | Abajo |
| Saltar | W / ↑ / Espacio | A |
| Correr | C (mantener) | X / B (mantener) |
| Disparar plasma (con ECO) | X | X / B (pulsar) |
| Pausa | Esc / P | Start |
| Confirmar en menús | Enter / Espacio / Z | A |
| Volver en menús | Esc / Retroceso | B |
| Opciones | O | Select / Back |
| Tienda (mapa) | T | Y |
| Cambiar de mundo (mapa) | Q / E · RePág / AvPág | LB / RB |

**Táctil (web, móvil y tablet):** capa HTML encima del juego (`input/Touch.ts`) que aparece al tocar la
pantalla y se oculta al usar el teclado. Cruceta a la izquierda (se puede deslizar el pulgar), **A** saltar/aceptar
y **B** correr/disparar a la derecha; arriba a la derecha pausa/volver, opciones y, en el mapa, tienda.
Cada escena elige qué botones se ven. En vertical pide girar el dispositivo.

### 1.7 Datos compartidos
- `shared/worlds.json`: los 8 mundos y sus 90 nodos.
- `shared/levels/<id>.json`: cada nivel como **mapa ASCII** (fácil de leer y de editar a mano). Ambas versiones leen los mismos archivos.

Leyenda del mapa ASCII:

| Carácter | Significado | Carácter | Significado |
|---|---|---|---|
| `G` | Suelo | `o` | Astrocito (moneda) |
| `B` | Bloque de chatarra (rompible) | `*` | Fragmento estelar (reto) |
| `?` | Caja con moneda | `e` | Chatarrín |
| `M` | Caja con power-up | `g` | Blindo (araña) |
| `U` | Caja con vida extra | `w` | Blindo Jet |
| `K` | Bloque multimoneda | `p` | Garfio (sobre un tubo) |
| `J` | Cristal de rebote | `b` | Bólido (dron volador) |
| `S` | Bloque sólido | `P` | Inicio del jugador |
| `=` | Plataforma atravesable | `R` | Baliza intermedia |
| `[` | Boca de silo (1 tile) | `F` | Portal Estelar (meta) |
| `{` | Cuerpo de silo (1 tile) | ` ` | Vacío |
| `L` | Lava (mortal) | `X` | Jefe de fortaleza (según el mundo) |
| `Y` | Jefe de nave (según el mundo) | `Z` | Rey Gremlin (jefe final) |
| `H` | Bloque oculto (vida extra) | `&` | Portal de salto (solo en salas bonus) |

**Niveles generados** (`tools/gen-levels.mjs`): todos los retos salvo 1-1 y 1-2. Se encadenan tramos con semilla = id
del reto; cada tema cambia la mezcla (Marte: pirámides; Europa: témpanos; Titán: mesetas; Saturno: islas de nubes;
Plutón: huecos y cristales; Jungla: silos con Garfio; Núcleo: lava). Dificultad 1-10 según mundo y posición
(se ve en la ficha del mapa). **Fortalezas**: +1 grado, interior con techo, lava, pilares, ~1,6× enemigos y su
jefe. **Naves**: cubiertas sobre el vacío con Bólidos y su jefe (ver «Jefes» más abajo).
**La pantalla avanza sola** (`fisica.json` → `naves`): tras 1,5 s, a 64 + 4 × dificultad px/s, hasta la arena del jefe
(desde ahí la cámara vuelve a seguir a Nova sin retroceder). El borde izquierdo empuja a Nova; si la empuja contra un
muro, la aplasta. El bot simula la misma cámara; el contrarreloj de las naves es su recorrido + 10 s + 20 s del jefe.
**Castillo**: el Rey Gremlin. En los niveles con jefe el portal
aparece al derrotarlo. El generador valida huecos (≤ 5), escalones (≤ 3) y que haya P, F y 3 fragmentos.

**Jefes** (backlog P2-15; arte en `arte/jefes`, lógica en `web/src/entities/Boss.ts`). Ocho jefes; el carácter del
nivel (X fortaleza, Y nave, Z castillo) se convierte en el jefe que toca según el mundo (`bossFor`). Todos despiertan
cuando Nova se acerca a 9 tiles, se quedan en la arena (muro derecho y 13 tiles a la izquierda), parpadean
invulnerables 1,4 s tras cada golpe (pisotón, plasma o cápsula) y al caer revelan el portal. Cada uno tiene un
momento claro para golpearlo:

| Jefe | Dónde | Vida | Ataque | Cuándo golpearlo |
|---|---|---|---|---|
| Guardián | Fortalezas 1-2 | 2 (M1) / 3 | Camina hacia Nova y salta | Siempre |
| Rodillo | Fortalezas 3-4 | 3 | Hecho bola con pinchos rueda de pared a pared (a veces saltando) | Mareado 1,4 s tras chocar (hecho bola, el plasma rebota) |
| Martillo | Fortalezas 5-6 | 3 | Salta hacia Nova; al caer, dos ondas de choque por el suelo | Siempre; mejor quieto 0,8 s tras el golpe |
| Espectro | Fortalezas 7-8 | 3 (M7) / 4 | Se desvanece, reaparece en otro punto y lanza 3 orbes (5 con poca vida) | Visible (al reaparecer) |
| Capitán | Naves 1-3 | 3 | Persigue, salta y dispara (ráfagas de 2 en el mundo 3) | Siempre |
| Almirante Jet | Naves 4-6 y flotas del Núcleo | 3 | Vuela soltando 3 bombas que rebotan (4 desde el mundo 6) y aterriza agotado 2,2 s | Agotado (o con plasma en vuelo: cae) |
| Comandante Tanque | Naves 7 y tanques del Núcleo | 4 | Morteros en arco; con 2 de vida embiste | Escotilla abierta (cada 2 disparos); plasma y pisotones a la coraza no le hacen nada |
| Rey Gremlin | Castillo | 3 + 2 | Fase 1: disparo triple y refuerzos. Fase 2 (sin capa): salta, ondas dobles y escombros del techo (su sombra avisa) | Siempre (salvo en la transición) |

**Bot de pruebas** (`tools/bot-niveles.mjs`): con la misma física del juego (TileWorld + `fisica.json`) busca un
camino hasta el Portal (o la arena del jefe) con Nova pequeña y grande, probando correr, caminar y saltos cada 0,1 s.
No simula enemigos: comprueba que el terreno se puede completar. Escribe `tools/bot-informe.json`. **Contrarreloj**
(`tools/ajustar-contrarreloj.mjs`): `parTime = tiempo del bot × 2,3 + 12 s (+20 s con jefe)`, redondeado a 5 s.
Orden tras regenerar niveles: `gen-levels` → `bot-niveles` → `ajustar-contrarreloj`.

**Progresión de dificultad**: la dificultad sube de forma continua con la posición del reto en el juego (1 → 90),
`d = progreso^0,85` (+0,07 fortalezas, +0,04 naves). Enemigos por nivel = longitud × (0,035 + 0,045·d) × tipo
(fortaleza ×1,4, castillo ×1,5, nave ×1,1): de ~7 al principio a ~19 al final (fortalezas 9 → 26, castillo 29).
**Power-ups garantizados**: caja **M** al empezar y tras la baliza en todos los niveles, otra hacia el 75 % si la
dificultad es ≥ 5, y otra antes de la arena del jefe (más las que salgan al azar en filas de bloques): de 2 a 5 por nivel.

Los **silos** (tubos) ocupan 1 tile de ancho para la colisión; se dibujan algo más anchos (42 px) con la boca baja (20 px).

---

## 2. Características propias de cada versión

### 2.1 Web (Phaser 3)
- Funciona en cualquier navegador moderno, sin instalación. Despliegue en hosting estático (GitHub Pages, Netlify).
- **Controles táctiles** en pantalla para móvil/tablet (fase 3).
- Escalado responsivo (se ajusta a la ventana) y pantalla completa.
- Efectos de sonido y música **sintetizados con WebAudio** (sin archivos): `audio/Sfx.ts` y `audio/Music.ts`,
  con dos canales de volumen (opciones en `data/settings.ts`).
- Guardado en `localStorage`.
- **Aplicación instalable (PWA)** que funciona sin conexión (backlog P3-24): `public/manifest.webmanifest`
  (pantalla completa, horizontal), iconos generados con `node tools/iconos.mjs` (Nova sobre el cielo estelar;
  `icon.svg`, `icon-192.png`, `icon-512.png`) y `public/sw.js`, que al instalarse guarda la página, el juego compilado
  y los iconos, y luego responde desde la caché (actualizándola por detrás). Solo se registra en la versión
  compilada (`npm run build`); al publicar una versión nueva se cambia `VERSION` en `sw.js`.
- **Nitidez en pantallas grandes** (backlog P3-23, `render.ts`): si la pantalla da para ver el juego a ≥ 1,5×, el
  lienzo se crea al doble (1920 × 1080) y todas las cámaras hacen zoom ×2 con origen arriba a la izquierda; textos
  (resolución ×2), gráficos vectoriales y partículas salen nítidos. Las coordenadas del juego no cambian.
- Aprendizaje: escenas, cámaras, tweens y partículas de Phaser; TypeScript; empaquetado con Vite.

### 2.2 Nativa (MonoGame)
- Ejecutable de escritorio (Windows; Linux/macOS con DesktopGL).
- **Bucle de paso fijo con interpolación** (aprendizaje: cómo funciona un motor por dentro).
- **Mando nativo** (XInput) con vibración al recibir daño o romper bloques.
- Pantalla completa, V-Sync configurable, selector de resolución.
- Guardado en archivo JSON en `%APPDATA%/NovaSaltoEstelar`.
- Pipeline de contenido de MonoGame para sprites y sonido; editor de niveles integrado (fase 4).
- Aprendizaje: arquitectura de un motor (Game loop, SpriteBatch, cámara con matriz, ECS ligero), C#.

---

## 3. Personajes

> Los diseños aprobados están en `arte/` (abrir `index.html` de cada carpeta). El dibujo es código SVG
> paramétrico (`nova-arte.mjs`, `enemigos-arte.mjs`) y el juego genera los sprites a partir de él.

### 3.0 Historia
El **Imperio Gremlin**, una civilización de máquinas gobernada por el **Rey Gremlin**, ha invadido los
mundos del sistema con su ejército de robots. **Nova**, astronauta exploradora, aterriza en la Pradera Lunar
y debe atravesar los 8 mundos hasta el Núcleo Gremlin para desactivar al Rey y liberar el sistema.
La facción enemiga es siempre robótica: metal oscuro, violeta metálico y luces rojo-magenta.

### 3.1 Protagonista — **Nova**
Astronauta exploradora con proporción *chibi*. Se mueve como un héroe de plataformas clásico: camina, corre,
derrapa, salta, se agacha, pisa enemigos y patea cápsulas. Su sensación de control es el **estándar del proyecto** (§1.2.1).

**Diseño** (`arte/personajePrincipal`, aprobado):

| Parte | Descripción |
|---|---|
| Casco | Redondo, ≈ 43 % de la altura (forma potenciada). **Aleta** superior corta, dos **comunicadores** laterales con luz y dos **luces** en la frente (coral y cian). |
| Visor | **Visera en banda**: franja horizontal redondeada con marco; dentro, reflejo de **nebulosa** (rosa, cian y violeta) con estrellas y un brillo de cristal. De perfil, la banda envuelve el frente del casco. |
| Traje | Blanco con sombras lavanda, anillos de acento en muñecas y rodillas, cinturón azul marino con hebilla. |
| Pecho | Panel de marco coral con 4 luces de estado; estrella en el hombro. |
| Mochila | Propulsora, con rejillas y luz de estado; enciende una llama en el despegue y el salto. |
| Botas | Con forma de bota: caña con borde, puntera redondeada, talón, suela gruesa y correa de acento en el tobillo. |
| Guantes | Azul marino con puño de acento. |

**Trajes (paletas):**

| Traje | Cuándo | Colores |
|---|---|---|
| Estándar | Nova pequeña | Blanco `#F4F6FF`, acento coral `#FF6B5E`, botas/guantes azul marino `#27317A`, luces cian `#6FF2FF` |
| Traje de combate | Nova grande (Traje de combate) | Armadura blanca por placas `#FBFCFF`/`#E4E8F8`, metal `#4A5272`, energía cian `#38D6FF`, núcleo en el pecho |
| Traje de combate negro | Con el robot compañero ECO | Negro metálico reflejante `#4A5070`/`#1A1D30`, reflejos `#C8D0F0`, luces cian `#45E6FF` |
| ~~Flor Estelar~~ | (ya no se usa; queda la paleta en `nova-arte.mjs`) | Rojo anaranjado `#F2582E` |

**Formas:**

| Forma | Cómo se obtiene | Habilidad | Sprite / colisión |
|---|---|---|---|
| Nova pequeña | Inicio | Básica; un golpe = pierde vida | 40 px / 20×28 |
| Nova con Traje de combate | Traje de combate | Más alta, rompe bloques de chatarra, aguanta un golpe, se agacha | 64 px / 22×56 (agachada 30) |
| Nova con ECO | Robot compañero ECO | Traje negro; ECO dispara bolas de plasma que rebotan (máx. 2 en pantalla) | 64 px / 22×56 |
| Nova jetpack *(futuro)* | Mochila cohete | Planea al caer y vuela con el medidor de impulso lleno | — |
| Nova roca *(futuro)* | Traje de basalto | Estatua invulnerable que aplasta al caer | — |
| Nova magnética *(futuro)* | Botas magnéticas | Camina por techos metálicos unos segundos | — |

**Animación** (21 frames de perfil, mirando a la derecha; se voltean para la izquierda):
reposo ×2 (respira cada 0,7 s), caminar ×4, correr ×6 (la velocidad del ciclo depende de la velocidad),
despegue, salto, caída, aterrizaje, derrape, agachada, daño, victoria, disparo; y muerte de frente con los brazos arriba.
Squash & stretch al saltar (0,8×1,2) y al aterrizar (1,15×0,85).

### 3.2 Compañeros
| Compañero | Rol |
|---|---|
| **Bip** | Pequeño dron robot. Da consejos en el tutorial y en el mapa, y en mundos posteriores atrae las monedas cercanas. |
| **Kai** | Mecánico de las **Estaciones de suministro** del mapa (casas bonus): regala un power-up guardable. |
| **Lumo** | Criatura alienígena montable (mundo 3+): doble salto y come enemigos pequeños. |
| **Astro-2** | Segundo jugador (cooperativo local, fase 4): astronauta de traje verde. |

### 3.3 Enemigos — facción robot del Imperio Gremlin
Diseños en `arte/enemigos` (aprobados). Estilo común: **cuerpo de metal oscuro + violeta metálico**,
**luces y ojos rojo-magenta** (Chatarrín y Bólido: **rojo-ámbar**), franjas de advertencia rojo-magenta.
Los sprites miran a la derecha y se voltean según la dirección.

#### Chatarrín *(reemplaza al hongo)* — letra `e`
- **Diseño:** esfera de metal oscuro con anillo violeta metálico y una **lente grande rojo-ámbar** con párpado enfadado.
  Sin rueda ni antena: **flota a ras del suelo** sobre un propulsor con un haz de luz hacia abajo.
- **Comportamiento:** patrulla despacio. Si ve a Nova (≤ 6 tiles, misma altura) **oscila arriba y abajo**
  un tiempo aleatorio (0,5–1,6 s) y luego **carga** contra ella (250 px/s) inclinado y con el propulsor trasero encendido.
  Tras la carga descansa 1–2 s.
- **Derrota:** al pisarlo la esfera queda con una **fisura grande** y la **lente cae al piso**. También plasma y Cápsula.
- **Frames:** flotar ×2, alerta ×2, carga, destruido. **Sprite** 32 px · **colisión** 26×26.

#### Blindo *(reemplaza a la tortuga)* — letra `g`
- **Diseño:** **robot araña de 8 patas** con caparazón de placas hexagonales violeta metálico, cabeza sensora con
  4 ojos rojos y pinzas pequeñas. Puede **replegar las patas** bajo el cuerpo.
- **Comportamiento:** camina y cae por los bordes. Variante **ámbar** (niveles posteriores): da la vuelta en los bordes.
- **Derrota:** al pisarlo **sus patas salen despedidas en pedazos** y solo queda el caparazón → **Cápsula**.
- **Frames:** caminar ×2, patas replegadas, pisotón (patas destrozadas). **Sprite** 28 px · **colisión** 24×20.
- *Pendiente:* uso de las patas replegadas en el juego (p.ej. caer del techo o protegerse).

#### Cápsula *(caparazón de Blindo)*
- **Diseño:** el caparazón con los muñones de las patas rotas y la cabeza escondida (ojos apagados).
- **Comportamiento:** quieta hasta que Nova la toca → **patada**: gira a 430 px/s, rebota en paredes, golpea bloques
  y **derriba enemigos** en cadena (combo de puntos). Pisarla mientras gira la detiene. **No despierta.**
- **Frames:** quieta, girando ×4. **Sprite** 20 px · **colisión** 24×18.

#### Blindo Jet *(reemplaza a la tortuga alada)* — letra `w` · **diseño provisional**
- **Diseño:** robot bípedo blindado con propulsor (llama que late) y aletas que suben y bajan. Se rediseñará como araña.
- **Comportamiento:** avanza a saltos. **Al pisarlo pierde los propulsores** y queda como Blindo araña.
- **Sprite** 48 px · **colisión** 24×30.

#### Garfio *(reemplaza a la planta piraña)* — letra `p` (sobre un tubo)
- **Diseño:** brazo mecánico de dos segmentos con franja de advertencia y una **pinza violeta** de dos mandíbulas
  con ojo sensor rojo. Sale de un **silo de lanzamiento alienígena** (los tubos del juego).
- **Comportamiento:** sale del tubo, abre y balancea la pinza, la cierra y vuelve a bajar. No sale si Nova está junto al tubo.
  **Si alcanza a Nova la atrapa** (0,75 s), la levanta y la **suelta herida** y despedida.
- **Derrota:** plasma o Cápsula (no se puede pisar). Queda destruido con chispas y humo.
- **Frames:** abierta ×2, cerrada, atrapando (con Nova), destruido. **Sprite** 56 px · **colisión** 20×44 (con el brazo fuera).

#### Bólido *(dron bala)* — letra `b`
- **Diseño:** cápsula voladora de metal oscuro con **morro de cristal** oscuro, ojo, motor lateral y antena con luces
  **rojo-ámbar**; **alas gruesas redondeadas** violeta metálico con panel oscuro.
- **Comportamiento:** lo disparan cañones; vuela sin gravedad, atraviesa bloques y **corrige el rumbo hacia Nova**
  (giro limitado, sin dar media vuelta). En niveles altos sale en **escuadrones de 3**.
- **Derrota:** pisar, plasma. **Sprite** 34 px · **colisión** 30×22.
- *Pendiente:* cañones y escuadrones en los niveles.

#### Enemigos nuevos (aprobados: `arte/enemigos`, hojas 08 y 09) — `web/src/entities/NewEnemies.ts`
Robots de la facción y **mercenarios** del Imperio (extraterrestres verdes y reptiloides: seres vivos con piezas
de su armadura). Se reparten con `node tools/enemigos-nuevos.mjs` (cambia ~40 % de los enemigos de suelo por los
del mundo, sin cambiar el total, y añade cañones, OVNIs, medusas y Blindos colgados).

| Enemigo | Letra | Dónde | Comportamiento | Cómo vencerlo |
|---|---|---|---|---|
| **Púa** | `u` | Pradera, Marte, Europa, fortalezas | Cúpula con pinchos sobre orugas; anda y cae por los bordes | Plasma, Cápsula, campo (pisarla hiere) |
| **Medusa espacial** | `m` | Agua de Europa | Deriva hacia abajo y se impulsa hacia Nova cada 1,2 s; no sale del agua | Plasma, campo |
| **Mecano** | `k` | Europa, Plutón, naves, fortalezas | Salta de vez en cuando y lanza llaves en arco hacia Nova | Pisar, plasma |
| **OVNI piloto** | `v` | Saturno, Núcleo, naves | Vuela 4 tiles por encima siguiendo a Nova; suelta una Púa cada 4 s (máx. 3) | Pisar, plasma |
| **Cañón de Bólidos** | `n` | Naves, Núcleo, algunos niveles 5-7 | Bloque sólido 1×2; dispara un Bólido cada 3,5 s si Nova está a ≥ 3 tiles (escuadrón de 3 con dificultad ≥ 8); máx. 3 por cañón y 5 en el nivel | No se destruye |
| **Blindo colgado** | `h` | Fortalezas, castillo | Cuelga del techo con las patas replegadas; cae cuando Nova pasa debajo y camina | Como Blindo |
| **Zorg** | `z` | Titán, Saturno, Núcleo | Si ve a Nova a su altura se para y dispara un rayo verde recto cada 2,5 s | Pisar, plasma |
| **Gloop** | `j` | Titán, Plutón, Núcleo | Avanza a saltitos; al pisarlo se divide en 2 pequeños que huyen | Pisar, plasma |
| **Parpadeo** | `t` | Saturno, Plutón, Núcleo | Cada ~3 s desaparece y reaparece a 3-4 tiles de Nova, sobre suelo | Pisar, plasma (solo visible) |
| **Cabezón** | `q` | Titán, Plutón, Núcleo | Levita hacia Nova; cada 3,2 s lanza ondas por el suelo que hay que saltar | 2 golpes |
| **Lagartón** | `l` | Marte, Jungla, Núcleo, castillo | El escudo para el plasma y las Cápsulas por delante; embiste si Nova está cerca | Pisar, por la espalda |
| **Raptoide** | `r` | Marte, Jungla, Núcleo | Al ver a Nova corre a 230 px/s y salta huecos y escalones | Pisar, plasma |
| **Camaleón** | `y` | Marte, Jungla, Núcleo | Casi invisible; a ~4 tiles se descubre y lanza la lengua (3 tiles), que atrapa y hiere | Pisar, plasma |

#### Trampas de fortaleza (aprobadas: `arte/trampas`) — `physics/Traps.ts`, `entities/Prensa.ts`
Tiempos en `shared/fisica.json` → `trampas`. Láser, pinchos y barra van con el reloj del nivel (funciones puras que
comparten el juego y el bot: el bot las esquiva). Se colocan con `node tools/trampas.mjs`
(fortalezas 4-6 según la dificultad, castillo 8, niveles del Núcleo 1-2 pinchos).

| Trampa | Letra | Comportamiento |
|---|---|---|
| **Prensa Meteoro** (2×2) | `W` | Cuelga del techo; si Nova pasa debajo abre los ojos, tiembla 0,25 s y cae a 900 px/s. Aplasta (daño) solo al caer; espera 0,8 s y sube a 80 px/s. Es un bloque: se puede subir encima (si la llevaría contra el techo, la empuja fuera). Indestructible. |
| **Barra de plasma** | `O` | Bloque pivote sólido con 3-5 bolas (según la dificultad) que dan una vuelta cada 4 s; las barras vecinas giran en sentido contrario. |
| **Láser intermitente** | `I` | Del suelo al techo. Ciclo 3 s: apagado 1,6 · aviso 0,6 (haz fino parpadeando) · encendido 0,8. |
| **Pinchos retráctiles** | `^` | Suelo con pinchos. Ciclo 2,6 s: dentro 1,4 · asoman 0,5 · fuera 0,7. Los contiguos van a la vez. |

Todas avisan antes de hacer daño; el campo de fuerza protege de todas. Las trampas iguales van desfasadas.

#### Secretos (backlog P2-16) — `node tools/secretos.mjs`
Solo en niveles normales (no en 1-1 ni 1-2). Usan arte que ya existía (sin plantilla nueva).
- **Bloque oculto** (`H`, ~45 % de los niveles): invisible y no sólido; golpeado desde abajo con la cabeza se
  convierte en caja de vida extra («¡SECRETO!»). El bot lo ignora (para él es aire).
- **Sala bonus** (~50 % de los niveles; campo `bonus` del JSON): agachándose sobre el silo de entrada (aparece una
  flecha ▼ sobre Nova) se entra en una sala de una pantalla con astrocitos, cajas y a veces una vida extra. Su silo
  de salida devuelve a Nova más adelante, saliendo de otro silo. La sala va a la derecha del nivel, tras una columna
  sólida; la cámara nunca la enseña desde fuera. Si no hay silos libres, la herramienta añade silos de 2 tiles.
- **Atajos entre mundos**: las salas de **1-3**, **3-6** y **5-6** tienen un **Portal de salto** (el Portal
  Estelar en dorado, `&`) que abre **3-1**, **5-1** y **7-1** (guardado en `warps`) y lleva el mapa a ese reto.

Orden de las herramientas tras regenerar niveles: gen-levels → mecanicas-mundo → enemigos-nuevos → trampas →
secretos → bot-niveles → ajustar-contrarreloj.

#### Enemigos previstos (sin diseño todavía)
| Enemigo | Equivalente clásico | Comportamiento | Cómo vencerlo |
|---|---|---|---|
| **Espectro** | Fantasma | Holograma que se acerca cuando no lo miras | Invencibilidad |
| **Meteoro** | Bloque aplastador | Prensa que cae cuando pasas debajo (trampa de fortaleza) | Esquivar |
| **Jefes Gremlin** (7) | Jefes de fortalezas y naves | Cambian cada pocos mundos (ver «Jefes») | 2-4 golpes en su momento vulnerable |
| **Rey Gremlin** | Jefe final | Mundo 8 | Dos fases |

### 3.4 Monedas y objetos
| Objeto | Función |
|---|---|
| **Astrocito** | Moneda. 100 = vida extra. |
| **Fragmento estelar** | 3 ocultos por nivel; desbloquean contenido extra (reto 2). |
| **Chip vital** | Vida extra (verde). |
| **Escudo de gravedad** | Invencibilidad temporal (equivalente a la estrella). |

### 3.6 Portal Estelar (meta de cada nivel)
Diseño aprobado en `arte/portal`. Altura en el juego: **144 px** (≈ 4,5 tiles); la superficie mide 73 px, así que
Nova potenciada cabe de pie.

| Parte | Descripción |
|---|---|
| Anillo exterior (fijo) | Piedra-metal oscura en 24 segmentos; sostiene las luces |
| Anillo interior (gira) | Separado por una ranura, con **constelaciones** grabadas que brillan en cian al activarse |
| Luces horarias | **8 trapecios simétricos** (lado largo hacia el centro), **ámbar con borde rojo**, a las 12, 1:30, 3, 4:30, 6, 7:30, 9 y 10:30 |
| Superficie | Como agua: ondas concéntricas deformadas, red de cáusticas y fuerte resplandor central (4 frames en bucle) |
| Pedestal | Dos escalones de piedra con soportes |

**Comportamiento:** empieza apagado. A **12 tiles** de Nova el anillo interior empieza a girar y las luces se
encienden en sentido horario (una cada ~1 tile, con un tono cada vez más agudo). Con las **8 encendidas** (≈ 4 tiles)
el anillo frena y se abre la superficie de agua con un sonido y un temblor de cámara. Si Nova llega antes, se abre al
instante. Al cruzarlo: destello y resumen del nivel. Código: `web/src/entities/Portal.ts`.

### 3.5 Power-ups
| Power-up | Efecto |
|---|---|
| **Traje de combate** (código `crystal`) | Nova pequeña → Nova grande con armadura blanca. Al tomarlo las piezas vuelan y se arman sobre su cuerpo. |
| **Robot compañero ECO** (código `flower`) | ECO flota detrás del hombro de Nova y dispara el plasma; el traje pasa a negro metálico reflejante. Si Nova recibe un golpe, ECO se va. |
| **Campo de fuerza** (código `shield`) | Burbuja de paneles hexagonales azul eléctrico durante 5 s (parpadea el último): Nova no recibe daño y los enemigos que tocan la burbuja quedan destruidos. Barra de tiempo bajo el HUD. |

Los tres salen de la caja **?** y se quedan **quietos** flotando sobre una peana (la vida extra sí camina).
La caja da: Nova pequeña → siempre el Traje de combate; con el traje (o con ECO) → al azar ECO o Campo de fuerza (50 %).
Si Nova ya tiene a ECO y toma otro ECO, el segundo **no** la acompaña: mejora al primero (**ECO ×2**), que dispara
dos plasmas a la vez (uno hacia arriba y otro hacia abajo; hasta 4 en pantalla) y cambia de aspecto: caparazón por
capas con bordes cian, ojos en ángulo y brazos con anillos de luz (~32 px). Un tercer ECO solo da puntos.
La mejora se pierde junto con ECO si Nova recibe un golpe o pierde una vida. Diseño en `arte/powerups/`.

| Power-up futuro | Efecto |
|---|---|
| **Mochila cohete** | → Nova jetpack |
| **Traje de basalto** | → Nova roca |
| **Botas magnéticas** | → Nova magnética |
| **Escudo de gravedad** | Invencibilidad 10 s |

---

## 4. Mundos (8 mundos, 90 retos)

| # | Mundo | Tema | Nodos |
|---|---|---|---|
| 1 | Pradera Lunar | Praderas y colinas de cristal | 8 |
| 2 | Dunas de Marte | Desierto rojo, torbellinos de arena | 8 |
| 3 | Océano de Europa | Agua y hielo submarino | 12 |
| 4 | Planeta Titán | Todo es gigante | 9 |
| 5 | Anillos de Saturno | Cielo y plataformas flotantes | 12 |
| 6 | Glaciar de Plutón | Hielo resbaladizo | 14 |
| 7 | Jungla de Tubos | Tubos y plantas voraces | 12 |
| 8 | Núcleo Gremlin | Fortalezas, flota de naves, castillo final | 15 |

Tipos de nodo: **Nivel**, **Fortaleza** (mini-jefe), **Nave** (jefe del mundo), **Estación** (bonus), **Castillo** (final).

**Mapa animado** (backlog P3-17, `scenes/WorldMapScene.ts`):
- Nova **camina** por los senderos de un reto a otro (4 pasos, ~300 px/s); si no hay sendero directo, en línea recta.
- Al volver al mapa se celebra lo nuevo (guardado en `seenUnlocked` / `seenWorlds`; la primera vez no se anima lo
  ya abierto): **«¡Mundo N completado!»** con fuegos artificiales y, después, cada **reto desbloqueado**: su sendero se
  enciende punto a punto, el candado salta y el reto se ilumina. Si el reto es de otro mundo, el mapa va hasta él.
  Mientras dura no se acepta entrada.
- Los mundos con más de 10 columnas de retos (el **Núcleo**, 12) ocupan **dos pantallas**: fondo propio del doble de
  ancho y la cámara sigue al reto elegido.
- La ficha muestra el jefe que toca según el mundo y si el reto se abrió con un atajo.

### 4.0 Mecánica propia de cada mundo
Valores en `shared/fisica.json` → `mecanicas`. El movimiento (con las mecánicas) está en `web/src/physics/Mechanics.ts`
(`stepMotor`), compartido por el juego y el bot de pruebas. Se añaden a los niveles normales con
`node tools/mecanicas-mundo.mjs` (después de generar los niveles y antes del bot).

| Mundo | Mecánica | Letra | Cómo funciona |
|---|---|---|---|
| Pradera Lunar | — (tutorial) | | |
| Dunas de Marte | Arena movediza | `A` | Pozas de 2 tiles de hondo: anda lenta y se hunde; saltar (salto corto) para salir. Si la cubre entera, pierde la vida. Se dibuja delante de Nova. |
| Océano de Europa | Agua | `~` | La mayoría de los huecos están llenos de agua con fondo: se nada (cada salto es una brazada; con la cabeza fuera, salto para salir). |
| Planeta Titán | Géiseres | `V` | Suelo que cada 3,2 s avisa con vapor y lanza muy alto a quien esté encima. Astrocitos arriba como premio. |
| Anillos de Saturno | Nubes | `c` | Plataformas que se atraviesan desde abajo; al pisarlas aguantan 0,6 s, caen y vuelven a los 3 s. |
| Glaciar de Plutón | Hielo | | Todo el suelo resbala: acelera al 35 %, frena al 12 %, derrapa al 30 %. |
| Jungla de Tubos | Bloques que se derrumban | `C` | Puentes sobre huecos: aguantan 0,45 s, caen y vuelven a los 4 s. |
| Núcleo Gremlin | Cintas transportadoras | `<` `>` | Arrastran a 80 px/s hacia el lado de las flechas. |

### 4.1 Niveles construidos
Cada nivel presenta **una idea nueva** y la combina con lo ya aprendido.

| Nivel | Nombre | Idea nueva | Fragmentos estelares | Objetivo contrarreloj |
|---|---|---|---|---|
| 1-1 | Despegue | Lo básico: correr, saltar, bloques, Chatarrín, Blindo, Garfio | Plataformas altas · sobre el hueco · encerrado en chatarra (forma potenciada) | 90 s |
| 1-2 | Colinas de Cristal | **Colinas** (terreno en escalones) y **Cristal de rebote** | Rebote alto sobre el muro · sobre el pilar central del precipicio · dentro del túnel de la colina | 110 s |

**Cristal de rebote** (`J`): bloque sólido de cristal rosa-cian sobre base metálica. Al apoyarse encima, Nova sale
lanzada: **860 px/s** (≈ un salto normal) o **980 px/s manteniendo el salto** (≈ 10 tiles). No se puede estar
de pie sobre él. Valores en `shared/fisica.json` → `rebote`.

Recorrido de **1-2 Colinas de Cristal**: colinas de inicio → valle con Chatarrín → muro que solo se sube con un
rebote mantenido → meseta con Blindo → silo con Garfio → **precipicio con 3 pilares de cristal** (saltar de pilar en
pilar) → baliza intermedia y bloques → colinas onduladas → segundo silo → plataformas de cristal → **colina con túnel**
→ ladrillos con vida extra → gran colina final → meta.
