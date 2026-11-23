import Phaser from 'phaser';
import { TILE } from '../config';
import { PORTAL } from '../art/PortalSprites';
import { Sfx } from '../audio/Sfx';
import { shake } from '../data/settings';

/**
 * Portal Estelar (meta del nivel). Diseño en arte/portal.
 * Comportamiento:
 *  - Empieza apagado.
 *  - Cuando Nova se acerca (últimos ~12 tiles) el anillo interior empieza a girar y las 8 luces
 *    se encienden una a una en sentido horario según la distancia (nunca se apagan).
 *  - Con las 8 luces encendidas el anillo se detiene y se abre la superficie de agua (animada).
 *  - Al cruzarlo: destello (lo dispara GameScene con flash()).
 */
export class Portal {
  readonly x: number;
  readonly foot: number;
  readonly cy: number;            // centro del anillo (mundo)
  card: Phaser.GameObjects.Image;
  private dark: Phaser.GameObjects.Image;
  private swirl: Phaser.GameObjects.Image;
  private water: Phaser.GameObjects.Image;
  private inner: Phaser.GameObjects.Image;
  private front: Phaser.GameObjects.Image;
  private glow: Phaser.GameObjects.Image;
  lights = 0;
  open = false;
  private spin = 0;               // velocidad de giro (rad/s)
  private waterT = 0;
  private openT = 0;

  private static readonly ACTIVATE = TILE * 12;   // distancia a la que empieza a encenderse
  private static readonly FULL = TILE * 3;        // distancia con todas las luces encendidas

  constructor(private scene: Phaser.Scene, x: number, foot: number) {
    this.x = x;
    this.foot = foot;
    this.cy = foot - PORTAL.centerUp;
    this.dark = scene.add.image(x, this.cy, 'portal-dark').setDepth(7);
    this.swirl = scene.add.image(x, this.cy, 'portal-swirl').setDepth(7).setAlpha(0);
    this.water = scene.add.image(x, this.cy, 'portal-water-0').setDepth(7).setAlpha(0);
    this.inner = scene.add.image(x, this.cy, 'portal-inner-off').setDepth(7.5);
    this.front = scene.add.image(x, foot, 'portal-front-0').setOrigin(0.5, 1).setDepth(8);
    this.glow = scene.add.image(x, this.cy, 'spark').setDepth(6).setBlendMode(Phaser.BlendModes.ADD)
      .setTint(0x7fe3ff).setAlpha(0).setScale((PORTAL.square / 8) * 0.9);
    // ruleta de cartas sobre el portal
    this.card = scene.add.image(x, foot - PORTAL.height - 26, 'card-star').setDepth(9);
    scene.tweens.add({ targets: this.card, y: this.card.y - 6, duration: 1000, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  }

  /** Avanza la animación. playerX = posición de Nova. */
  update(dt: number, playerX: number) {
    if (!this.open) {
      const dist = this.x - playerX;
      if (dist < Portal.ACTIVATE) {
        const k = Phaser.Math.Clamp((Portal.ACTIVATE - dist) / (Portal.ACTIVATE - Portal.FULL), 0, 1);
        const target = Math.max(1, Math.ceil(k * PORTAL.luces));
        while (this.lights < target) this.lightUp();
        this.spin = Math.min(this.spin + dt * 2.5, 2.2);       // el anillo acelera mientras se enciende
      }
    } else {
      this.spin = Math.max(0, this.spin - dt * 3);             // y frena al abrirse
      this.openT += dt;
      this.water.setAlpha(Math.min(1, this.openT / 0.35));
      this.swirl.setAlpha(Math.max(0, 1 - this.openT / 0.35));
      this.waterT += dt;
      this.water.setTexture(`portal-water-${Math.floor(this.waterT * 8) % 4}`);
      this.glow.setAlpha(0.35 + Math.sin(this.waterT * 3) * 0.08);
    }
    this.inner.rotation += this.spin * dt;
  }

  private lightUp() {
    this.lights++;
    this.front.setTexture(`portal-front-${this.lights}`);
    if (this.lights === 1) this.inner.setTexture('portal-inner-on');
    this.swirl.setAlpha(this.lights / PORTAL.luces);
    Sfx.portalLight(this.lights);
    if (this.lights >= PORTAL.luces) this.openNow();
  }

  /** Abre la superficie de agua (también se fuerza si Nova llega antes de encender todo). */
  openNow() {
    if (this.open) return;
    while (this.lights < PORTAL.luces) { this.lights++; }
    this.front.setTexture(`portal-front-${PORTAL.luces}`);
    this.inner.setTexture('portal-inner-on');
    this.open = true;
    this.openT = 0;
    this.dark.setAlpha(0);
    Sfx.portalOpen();
    shake(this.scene.cameras.main, 180, 0.004);
  }

  /** Oculta / muestra el portal entero (en niveles con jefe aparece al derrotarlo). */
  setHidden(hidden: boolean) {
    for (const o of [this.dark, this.swirl, this.water, this.inner, this.front, this.glow, this.card]) o.setVisible(!hidden);
  }

  /** El portal aparece de golpe con un destello. */
  reveal() {
    this.setHidden(false);
    this.flash();
    for (const o of [this.dark, this.inner, this.front, this.card]) {
      const a = o.alpha; o.setAlpha(0);
      this.scene.tweens.add({ targets: o, alpha: a, duration: 500 });
    }
  }

  /** Destello cuando Nova entra. */
  flash() {
    const f = this.scene.add.image(this.x, this.cy, 'spark').setDepth(45).setBlendMode(Phaser.BlendModes.ADD).setScale(2);
    this.scene.tweens.add({ targets: f, scale: PORTAL.square / 4, alpha: 0, duration: 650, ease: 'Cubic.out', onComplete: () => f.destroy() });
  }
}
