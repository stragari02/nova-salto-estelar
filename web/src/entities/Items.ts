import Phaser from 'phaser';
import { TILE, PHYS } from '../config';
import { Body, makeBody } from '../physics/TileWorld';
import type { GameScene } from '../scenes/GameScene';

export type PowerKind = 'crystal' | 'flower' | 'oneup';

/** Power-up que emerge de una caja. */
export class PowerUp {
  body: Body;
  sprite: Phaser.GameObjects.Image;
  removed = false;
  private emergeT = 0;
  private dir = 1;
  private startY: number;

  constructor(private scene: GameScene, public kind: PowerKind, tx: number, ty: number, dir: number) {
    const w = 24, h = 26;
    this.startY = ty * TILE;
    this.body = makeBody(tx * TILE + (TILE - w) / 2, ty * TILE + TILE - h, w, h);
    this.dir = dir;
    this.sprite = scene.add.image(this.body.x + w / 2, ty * TILE + TILE, kind).setOrigin(0.5, 1).setDepth(5);
  }

  get emerging() { return this.emergeT < 0.6; }

  update(dt: number) {
    const b = this.body;
    if (this.emergeT < 0.6) {
      this.emergeT += dt;
      const k = Math.min(1, this.emergeT / 0.6);
      b.y = this.startY + TILE - b.h - TILE * k;
      if (k >= 1) this.sprite.setDepth(14);
    } else if (this.kind !== 'flower') {
      b.vx = this.dir * 115;
      b.vy = Math.min(b.vy + 1800 * dt, PHYS.maxFall);
      this.scene.world.move(b, dt);
      if (b.hitLeft) this.dir = 1; else if (b.hitRight) this.dir = -1;
      if (b.y > this.scene.world.pixelH + 40) this.remove();
    } else {
      this.sprite.setScale(1 + Math.sin(this.scene.time.now / 120) * 0.05);
    }
    this.sprite.setPosition(b.x + b.w / 2, b.y + b.h + 2);
  }

  /** Golpeado desde abajo mientras está sobre un bloque: salta. */
  hop() { this.body.vy = -420; }

  remove() {
    // se oculta ya y se destruye al terminar el frame (seguro aunque se siga usando en este frame)
    if (this.removed) return;
    this.removed = true;
    this.sprite.setVisible(false);
    this.scene.events.once('postupdate', () => this.sprite.destroy());
  }
}

/** Bola de plasma de Nova. */
export class Plasma {
  body: Body;
  sprite: Phaser.GameObjects.Image;
  removed = false;
  private life = 2.5;

  constructor(private scene: GameScene, x: number, y: number, private dir: number) {
    this.body = makeBody(x - 6, y - 6, 12, 12);
    this.body.vy = 120;
    this.sprite = scene.add.image(x, y, 'plasma').setDepth(25).setBlendMode(Phaser.BlendModes.ADD);
  }

  update(dt: number) {
    const b = this.body;
    b.vx = this.dir * 430;
    b.vy = Math.min(b.vy + 1700 * dt, 600);
    this.scene.world.move(b, dt);
    if (b.onGround) b.vy = -340;
    this.life -= dt;
    if (b.hitLeft || b.hitRight || b.hitCeil || this.life <= 0 || !this.scene.isOnScreen(b.x, 64)) this.explode();
    this.sprite.setPosition(b.x + 6, b.y + 6).setRotation(this.sprite.rotation + dt * 20 * this.dir);
  }

  explode() {
    if (this.removed) return;
    this.scene.puff(this.body.x + 6, this.body.y + 6, 0xc46aff);
    this.remove();
  }

  remove() {
    // se oculta ya y se destruye al terminar el frame (seguro aunque se siga usando en este frame)
    if (this.removed) return;
    this.removed = true;
    this.sprite.setVisible(false);
    this.scene.events.once('postupdate', () => this.sprite.destroy());
  }
}
