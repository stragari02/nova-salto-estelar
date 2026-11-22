# NOVA — personaje principal (plantillas de diseño)

Abrir `index.html` en el navegador para revisar todas las hojas.

| Archivo | Contenido |
|---|---|
| `01-vistas.svg` | Hoja de modelo: frente, tres cuartos, perfil, espalda + líneas guía |
| `02-poses.svg` | 15 poses de perfil (frames de animación) |
| `03-paletas.svg` | Traje estándar y traje Flor Estelar, con códigos de color |
| `04-detalles.svg` | Primeros planos: casco, panel, guante, bota, mochila |
| `05-tamanos.svg` | Pequeña (1 tile) vs potenciada (2 tiles) con cajas de colisión |
| `nova-arte.mjs` | **Dibujo del personaje** (paletas, proporciones, poses). Lo usan las hojas y el juego |
| `generar.mjs` | Script que genera las hojas SVG |

## En el juego
El juego web importa `nova-arte.mjs` y, al arrancar, convierte cada pose en una textura
(`web/src/art/NovaSprites.ts`). Cualquier cambio en `nova-arte.mjs` se ve en el juego al recargar.

## Editar
Los colores están en `PALETAS`, las proporciones en `PROPORCIONES` y los ángulos de cada pose en `POSES`
(dentro de `nova-arte.mjs`). Después de cambiar algo:

```
node arte/personajePrincipal/generar.mjs
```

## Origen
Diseño original. De las referencias solo se tomaron ideas generales (traje blanco con acentos,
visor oscuro, proporción chibi, cambio de color del traje con la flor); no se copió ni calcó ninguna imagen.
Las imágenes de referencia tienen marca de agua de stock y no deben guardarse en el proyecto.

