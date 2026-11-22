# Portal Estelar (plantillas de diseño)

La meta de cada nivel. Abrir `index.html` para revisar las hojas.

| Archivo | Contenido |
|---|---|
| `01-diseno.svg` | Portal activo, sus partes y la paleta |
| `02-estados.svg` | Apagado, activando (3/8 y 6/8 luces), activo y Nova entrando |
| `03-animacion.svg` | 4 frames de la superficie de agua y giro del anillo interior |
| `04-tamano.svg` | Tamaño en el juego (144 px) junto a Nova |
| `portal-arte.mjs` | Dibujo paramétrico: `portal({ estado, luces, giro, frame, sinBase })` |
| `generar.mjs` | Genera las hojas: `node arte/portal/generar.mjs` (o `npm run arte`) |

## Diseño
- **Anillo exterior** fijo de piedra-metal en 24 segmentos, que sostiene las luces.
- **Anillo interior que gira** mientras se encienden las luces, con **constelaciones** grabadas que brillan en cian.
- **8 luces en forma de trapecio simétrico** (lado largo hacia el centro), ámbar con **borde fucsia**; se encienden en sentido horario.
- **Superficie como agua**: ondas concéntricas deformadas con ruido, red de cáusticas brillantes y un fuerte resplandor central.
- **Pedestal** de dos escalones con soportes.

## Origen
Diseño original. De las referencias (imágenes de una franquicia de ciencia ficción) solo se tomaron ideas
generales: un anillo con luces en las horas y una superficie de agua luminosa. No se usan sus símbolos,
sus cierres en forma de V ni ningún otro elemento característico.
