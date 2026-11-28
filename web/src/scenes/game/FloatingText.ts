// Textos flotantes reutilizables (puntos, 1UP, ECO ×2, ¡SECRETO!).
// Cada Phaser.Text tiene su propio lienzo y su propia textura en la GPU: crearlos y destruirlos en ráfagas
// (cajas de astrocitos, combos) cuesta memoria y tiempo. Aquí se crean unos pocos al empezar el nivel y
// se reutilizan: al terminar su animación vuelven a la reserva, ocultos.
import Phaser from 'phaser';
import { txt } from '../../ui/ui';

/** Textos preparados al empezar el nivel (si hacen falta más, la reserva crece). */
const PREALLOC = 14;

export class FloatingTextPool {
  private readonly free: Phaser.GameObjects.Text[] = [];

  constructor(private readonly scene: Phaser.Scene) {
    for (let i = 0; i < PREALLOC; i++) this.free.push(this.make());
  }

  private make() {
    return txt(this.scene, 0, 0, '', 16).setOrigin(0.5).setVisible(false).setActive(false);
  }

  /**
   * Muestra un texto que sube y se desvanece.
   * rise: cuánto sube (px) · duration: ms · depth: capa.
   */
  show(x: number, y: number, text: string, size = 16, color = '#ffffff', rise = 40, duration = 700, depth = 50, ease = 'Cubic.out') {
    const t = this.free.pop() ?? this.make();
    t.setText(text).setFontSize(size).setColor(color)
      .setPosition(x, y).setAlpha(1).setDepth(depth).setVisible(true).setActive(true);
    this.scene.tweens.add({
      targets: t, y: y - rise, alpha: 0, duration, ease,
      onComplete: () => { t.setVisible(false).setActive(false); this.free.push(t); },
    });
  }
}
