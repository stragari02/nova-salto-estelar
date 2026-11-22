# NOVA: Salto Estelar — Documento de Diseño (GDD)

Juego de plataformas 2D con scroll lateral **inspirado** en los plataformas clásicos de los 80/90
(saltar, pisar enemigos, bloques con premios, monedas, mapa de mundos). Todo el arte, los personajes,
los nombres y los niveles son propios. Proyecto con fines de aprendizaje, en dos versiones:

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
- **Meta**: Portal de salida con ruleta de cartas (estrella / planeta / cohete); 3 cartas iguales = vidas extra.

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
| Inercia | aceleración / desaceleración, no velocidad instantánea | caminar 210, correr 330, impulso P 400 px/s |
| Derrape | desaceleración fuerte al invertir dirección + polvo | 2400 px/s² |
| Salto variable | gravedad menor mientras se mantiene el botón | subir 1500 / caer 2700 px/s² |
| Flotación en el punto alto | gravedad ×0,55 si \|vy\| < 70 con el botón mantenido | — |
| Salto más alto corriendo | bonus proporcional a la velocidad, extra con P lleno | +70 / +40 px/s |
| Coyote time | se puede saltar poco después de dejar el borde | 0,09 s |
| Buffer de salto | un salto pulsado justo antes de aterrizar se ejecuta | 0,12 s |
| Corrección de esquinas | la cabeza se desliza si roza el borde de un bloque | 10 px |
| Entrada sin pérdidas | las pulsaciones se registran como eventos, no solo por estado | — |
| Cámara | seguimiento exponencial independiente del FPS + anticipación según velocidad | seguimiento 9, anticipación ×0,35 (máx. 110 px) |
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
2. **Mapa de mundos**: 8 mundos en paneles con **scroll lateral**. Cada mundo muestra sus nodos (retos) unidos por un camino.
   Al seleccionar un nodo se ve su **tarjeta**: nombre, tipo, **vista previa del nivel**, y sus **retos** con estado.
   Los nodos se desbloquean al completar el anterior.
3. **Nivel** con HUD: mundo-nivel, puntuación, monedas, vidas, tiempo, fragmentos estelares, medidor de impulso.
4. **Pausa**, **Nivel completado** (resumen de retos) y **Fin de partida**.

### 1.4 Retos por nivel
Obligatorios (cuentan para el progreso):
1. **Completar** el nivel.
2. **Fragmentos estelares**: encontrar los 3 fragmentos ocultos del nivel.

Opcional (siempre visible, nunca cuenta como fallo):
3. **Contrarreloj**: terminar por debajo del tiempo objetivo (`parTime` en el JSON del nivel).
   Se muestra con ★ dorada si se logra y ○ gris si no; se cuenta aparte en las estadísticas.

### 1.5 Progreso guardado
Estadísticas, niveles desbloqueados, retos y mejores tiempos (web: `localStorage`; nativa: archivo JSON en `%APPDATA%`).

### 1.6 Controles (ambas)
| Acción | Teclado | Mando |
|---|---|---|
| Mover | ← → / A D | Cruceta / stick |
| Agacharse | ↓ / S | Abajo |
| Saltar | Z / Espacio / ↑ / W | A |
| Correr / disparar | X / Shift | X / B |
| Pausa | Esc / P | Start |
| Confirmar en menús | Enter / Z | A |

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
|  |  | `b` | Bólido (dron volador) |
| `S` | Bloque sólido | `P` | Inicio del jugador |
| `=` | Plataforma atravesable | `R` | Baliza intermedia |
| `[` `]` | Boca de tubo (izq/der) | `F` | Portal de salida |
| `{` `}` | Cuerpo de tubo (izq/der) | ` ` | Vacío |

---

## 2. Características propias de cada versión

### 2.1 Web (Phaser 3)
- Funciona en cualquier navegador moderno, sin instalación. Despliegue en hosting estático (GitHub Pages, Netlify).
- **Controles táctiles** en pantalla para móvil/tablet (fase 3).
- Escalado responsivo (se ajusta a la ventana) y pantalla completa.
- Efectos de sonido **sintetizados con WebAudio** (sin archivos); música opcional después.
- Guardado en `localStorage`.
- Se puede instalar como **PWA** (jugar offline) en una fase posterior.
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

### 3.1 Protagonista — **Nova**
Astronauta exploradora de casco redondo con visor cian, traje blanco con detalles naranja y mochila propulsora.
Se mueve como un héroe de plataformas clásico: camina, corre, derrapa, salta, se agacha, pisa enemigos y patea caparazones.

| Forma | Cómo se obtiene | Habilidad |
|---|---|---|
| Nova pequeña | Inicio | Básica; un golpe = pierde vida |
| Nova potenciada | Cristal de energía | Más alta, rompe bloques de chatarra, aguanta un golpe |
| Nova plasma | Flor de plasma | Dispara bolas de plasma que rebotan (máx. 2 en pantalla) |
| Nova jetpack | Mochila cohete | Planea al caer y vuela con el medidor de impulso lleno |
| Nova roca | Traje de basalto | Se convierte en estatua invulnerable y aplasta al caer |
| Nova magnética | Botas magnéticas | Camina por techos metálicos durante unos segundos |

### 3.2 Compañeros
| Compañero | Rol |
|---|---|
| **Bip** | Pequeño dron robot. Da consejos en el tutorial y en el mapa, y en mundos posteriores atrae las monedas cercanas. |
| **Kai** | Mecánico de las **Estaciones de suministro** del mapa (casas bonus): regala un power-up guardable. |
| **Lumo** | Criatura alienígena montable (mundo 3+): doble salto y come enemigos pequeños. |
| **Astro-2** | Segundo jugador (cooperativo local, fase 4): astronauta de traje verde. |

### 3.3 Enemigos
| Enemigo | Equivalente clásico | Comportamiento | Cómo vencerlo |
|---|---|---|---|
| **Chatarrín** | Hongo | Esfera flotante de un ojo; al ver a Nova oscila y carga contra ella al azar | Pisar (queda con una fisura y pierde la lente), plasma, Cápsula |
| **Blindo** | Tortuga | Robot araña; al pisarlo sus patas se destrozan y queda la **Cápsula** (no despierta) | Pisar → patear la Cápsula (derriba a otros) |
| **Blindo Jet** | Tortuga alada | Avanza a saltos con propulsores (diseño provisional) | Pisar le quita los propulsores → Blindo |
| **Garfio** | Planta piraña | Brazo con pinza que sale de los tubos; si te alcanza te atrapa y te suelta herida | Plasma, Cápsula (no se puede pisar) |
| **Púa** | Erizo | Caparazón con pinchos | Plasma, caparazón (no se puede pisar) |
| **Bólido** | Bala | Lo disparan cañones; corrige el rumbo hacia Nova. Escuadrones de 3 en niveles altos | Pisar, plasma |
| **Medusa espacial** | Calamar | Persigue bajo el agua a impulsos | Plasma |
| **Espectro** | Fantasma | Se acerca cuando no lo miras | Invencibilidad |
| **Meteoro** | Bloque aplastador | Cae cuando pasas debajo | Esquivar |
| **Mecano** | Hermano martillo | Lanza llaves inglesas en arco y salta entre plataformas | Pisar, plasma |
| **OVNI piloto** | Nube que lanza enemigos | Te sigue desde arriba y lanza Púas | Pisar, plasma |
| **Jefes Gremlin** (7) | Jefes de las naves | Uno por mundo, al final de la nave | 3 pisotones |
| **Rey Gremlin** | Jefe final | Mundo 8 | Fase final especial |

### 3.4 Monedas y objetos
| Objeto | Función |
|---|---|
| **Astrocito** | Moneda. 100 = vida extra. |
| **Fragmento estelar** | 3 ocultos por nivel; desbloquean contenido extra (reto 2). |
| **Chip vital** | Vida extra (verde). |
| **Escudo de gravedad** | Invencibilidad temporal (equivalente a la estrella). |

### 3.5 Power-ups
| Power-up | Efecto |
|---|---|
| **Cristal de energía** (rosa) | Nova pequeña → potenciada |
| **Flor de plasma** (violeta) | → Nova plasma |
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
