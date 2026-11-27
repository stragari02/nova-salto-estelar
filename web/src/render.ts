// Nitidez en pantallas grandes (backlog P3-23).
// El juego se diseña a VIEW_W × VIEW_H (960 × 540). En pantallas grandes (o con mucha densidad de píxeles) el lienzo
// se crea al doble y todas las cámaras hacen zoom ×2: textos y gráficos vectoriales se dibujan con el doble de
// detalle en lugar de estirar una imagen pequeña. Las coordenadas del juego no cambian.
import Phaser from 'phaser';

/** Escala de render: 2 si la pantalla (en píxeles físicos) da para ver el juego a ≥ 1,5×; si no, 1. */
export const RS: number = (() => {
  try {
    const dpr = window.devicePixelRatio || 1;
    const fit = Math.min(window.screen.width / 960, window.screen.height / 540) * dpr;
    return fit >= 1.5 ? 2 : 1;
  } catch { return 1; }
})();

/** Aplica la escala a la cámara principal de una escena (origen arriba a la izquierda: scrollX es el borde). */
export function applyRenderScale(scene: Phaser.Scene) {
  if (RS === 1) return;
  for (const cam of scene.cameras.cameras) {
    cam.setOrigin(0, 0).setZoom(RS);
    // Phaser calcula la zona visible (worldView, que usa el recorte de tiles y objetos) suponiendo el origen
    // en el centro; con origen (0,0) y zoom quedaría desplazada media pantalla. Se corrige tras cada cálculo.
    const c = cam as Phaser.Cameras.Scene2D.Camera & { __rsFix?: boolean };
    if (c.__rsFix) continue;
    c.__rsFix = true;
    const pre = c.preRender.bind(c);
    c.preRender = () => {
      pre();
      c.worldView.setTo(c.scrollX, c.scrollY, c.width / c.zoom, c.height / c.zoom);
    };
  }
}
