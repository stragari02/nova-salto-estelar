# Enemigos robot (plantillas de diseño)

Abrir `index.html` en el navegador para revisar todas las hojas.

| Robot | Reemplaza a | Archivo |
|---|---|---|
| Chatarrín | Espora (hongo) | `02-chatarrin.svg` |
| Blindo (araña) + Cápsula | Gremlin (tortuga) | `03-blindo.svg` |
| Blindo Jet (provisional) | Gremlin alado | `04-blindo-jet.svg` |
| Bólido | Dron bala (nuevo) | `05-bolido.svg` |
| Garfio | Planta voraz | `06-garfio.svg` |

También: `01-elenco.svg` (todos juntos) y `07-tamanos.svg` (comparados con Nova sobre la cuadrícula).
Tamaños y cajas de colisión: `ALTURA_JUEGO` y `HITBOX` en `enemigos-arte.mjs`.

## Editar
- `enemigos-arte.mjs`: dibujo de cada robot (`chatarrin`, `blindo`, `capsula`, `blindoJet`, `bolido`),
  `PALETA`, `VARIANTES_BLINDO` y `ALTURA_JUEGO` (tamaño en el juego).
- `generar.mjs`: compone las hojas. Después de cambiar algo:

```
node arte/enemigos/generar.mjs
```

## Origen
Diseño original. De las referencias (con marca de agua de stock, no se guardan en el proyecto) solo se tomaron
ideas generales: metal blanco con paneles oscuros, ojos luminosos, ruedas, pinzas, cápsula voladora con antena.
