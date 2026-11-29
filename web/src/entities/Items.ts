import Phaser from 'phaser';
import { TILE, PHYS } from '../config';
import { Body, makeBody } from '../physics/TileWorld';
import type { GameScene } from '../scenes/GameScene';

/**
 * Power-ups (los nombres internos se mantienen):
 *  · 'crystal' = Traje de combate · 'flower' = Robot compañero ECO · 'shield' = Campo de fuerza · 'oneup' = vida.
 */
export type PowerKind = 'crystal' | 'flower' | 'shield' | 'oneup';

/** Power-up que emerge de una caja. El traje, ECO y el campo se quedan QUIETOS flotando; la vida camina. */
export class PowerUp {
  body: Body;
  sprite: Phaser.GameObjects.Image;
  removed = false;
  private emergeT = 0;
  private dir = 1;
  private startY: number;
  private t = 0;
  private readonly moves: boolean;
  private readonly frames: string[] | null;

  constructor(private scene: GameScene, public kind: PowerKind, tx: number, ty: number, dir: number) {
    this.moves = kind === 'oneup';
    const w = this.moves ? 24 : 28, h = this.moves ? 26 : 30;
    // ty es la casilla de ENCIMA de la caja: el objeto empieza dentro de la caja (oculto tras ella) y sube
    // una casilla hasta quedar apoyado en su cara superior
    this.startY = ty * TILE;
    this.body = makeBody(tx * TILE + (TILE - w) / 2, ty * TILE + 2 * TILE - h, w, h);
    this.dir = dir;
    const keys = [`pu-${kind}-0`, `pu-${kind}-1`];
    this.frames = !this.moves && scene.textures.exists(keys[0]) ? keys : null;
    this.sprite = scene.add.image(this.body.x + w / 2, ty * TILE + 2 * TILE, this.frames ? keys[0] : kind).setOrigin(0.5, 1).setDepth(5);
  }

  get emerging() { return this.emergeT < 0.6; }

  update(dt: number) {
    if (this.removed) return;   // ya recogido: su sprite se destruye al terminar el frame
    const b = this.body;
    this.t += dt;
    let bob = 0;
    if (this.emergeT < 0.6) {
      this.emergeT += dt;
      const k = Math.min(1, this.emergeT / 0.6);
      // pies desde el fondo de la caja (startY + 2 tiles) hasta su cara superior (startY + 1 tile)
      b.y = this.startY + 2 * TILE - b.h - TILE * k;
      if (k >= 1) this.sprite.setDepth(14);
    } else if (this.moves) {
      b.vx = this.dir * 115;
      b.vy = Math.min(b.vy + 1800 * dt, PHYS.maxFall);
      this.scene.world.move(b, dt);
      if (b.hitLeft) this.dir = 1; else if (b.hitRight) this.dir = -1;
      if (b.y > this.scene.world.pixelH + 40) this.remove();
    } else {
      // quieto en su sitio: solo flota un poco y destella
      bob = Math.round(Math.sin(this.t * 3) * 2);
      if (this.frames) this.sprite.setTexture(this.frames[Math.floor(this.t * 2.5) % 2]);
    }
    this.sprite.setPosition(b.x + b.w / 2, b.y + b.h + 2 + bob);
  }

  /** Golpeado desde abajo mientras está sobre un bloque: salta (solo la vida, los demás están quietos). */
  hop() { if (this.moves) this.body.vy = -420; }

  remove() {
    // se oculta ya y se destruye al terminar el frame (seguro aunque se siga usando en este frame)
    if (this.removed) return;
    this.removed = true;
    this.sprite.setVisible(false);
    this.scene.events.once('postupdate', () => this.sprite.destroy());
  }
}

/**
 * ECO, el robot compañero. Aparece cuando Nova tiene el poder 2: flota detrás y arriba de su hombro,
 * la sigue con un poco de retraso y se gira con ella. El plasma sale de su brazo.
 */
export class Eco {
  sprite: Phaser.GameObjects.Image;
  private x = 0;
  private y = 0;
  private t = 0;
  private shootT = 0;
  private shown = false;

  constructor(private scene: GameScene) {
    this.sprite = scene.add.image(0, 0, 'eco-0').setOrigin(0.5, 1).setDepth(21).setVisible(false);
  }

  /** Punto donde ECO quiere estar: detrás y por encima del hombro de Nova. */
  private target(p: { cx: number; bottom: number; facing: number; body: Body }) {
    return { x: p.cx - p.facing * 20, y: p.bottom - p.body.h - 4 };
  }

  update(dt: number, p: { cx: number; bottom: number; facing: number; body: Body; power: number; dead: boolean }) {
    const want = p.power === 2 && !p.dead;
    if (want && !this.shown) {
      // aparece con un destello junto a Nova
      const t = this.target(p);
      this.x = t.x; this.y = t.y;
      this.scene.puff(this.x, this.y - 14, 0x7ff6ff);
    } else if (!want && this.shown) {
      this.scene.puff(this.x, this.y - 14, 0x7ff6ff);
    }
    this.shown = want;
    this.sprite.setVisible(want);
    if (!want) return;
    this.t += dt;
    if (this.shootT > 0) this.shootT -= dt;
    const t = this.target(p);
    const k = 1 - Math.exp(-dt * 9);
    this.x += (t.x - this.x) * k;
    this.y += (t.y - this.y) * k;
    const bob = Math.round(Math.sin(this.t * 4) * 2);
    this.sprite.setPosition(Math.round(this.x), Math.round(this.y) + bob);
    this.sprite.setFlipX(p.facing < 0);
    // ECO ×2 y ×3 tienen su propio aspecto (×2: caparazón por capas y anillos de luz; ×3: cúpula, brazos
    // articulados y cañones con barras de luz, según la imagen de referencia — arte/powerups, hoja 08)
    const look = this.level === 3 && this.scene.textures.exists('eco3-0') ? 'eco3'
      : this.level >= 2 && this.scene.textures.exists('eco2-0') ? 'eco2' : 'eco';
    if (look !== this.look) {
      if (this.look) this.scene.puff(this.x, this.y - 14, 0x7ff6ff);   // destello al mejorarse
      this.look = look;
    }
    this.sprite.setTexture(this.shootT > 0 ? `${look}-shoot` : Math.floor(this.t * 4) % 2 ? `${look}-1` : `${look}-0`);
  }

  /** Nivel de ECO (1, 2 o 3): desde ×2 dispara doble y cambia de aspecto. */
  level: 1 | 2 | 3 = 1;
  private look = '';

  /** Posición de salida del disparo (punta del brazo delantero). */
  muzzle(facing: number) {
    // ECO ×3: la boca del cañón delantero está más adelante y más baja
    return this.level === 3 ? { x: this.x + facing * 20, y: this.y - 9 } : { x: this.x + facing * 14, y: this.y - 11 };
  }
  shoot() { this.shootT = 0.18; }
  get visible() { return this.shown; }
}

/** Ritmo del plasma respecto al diseño original (igual que el de Nova desde 2026-11-29). */
const PLASMA_K = 1.15;
/**
 * Vida de un disparo (s): ≈ 12 tiles de alcance. Antes duraba 2,5 s y, al correr en su misma
 * dirección, los disparos seguían en pantalla casi todo ese tiempo y ocupaban el cupo: pulsar seguido no
 * disparaba. Con vida corta el cupo se libera enseguida.
 */
const PLASMA_LIFE = 0.8;

/**
 * Bola de plasma de Nova. Se reutiliza: al quitarla de la lista de disparos vuelve a la reserva de la escena
 * (Plasma.take la saca de ahí o crea una nueva), así disparar no crea ni destruye sprites.
 */
export class Plasma {
  body: Body;
  sprite: Phaser.GameObjects.Image;
  removed = false;
  private life = PLASMA_LIFE;
  private dir = 1;

  /** Un disparo nuevo o reutilizado. vy0: velocidad vertical inicial (con ECO ×2, uno sube y otro baja). */
  static take(scene: GameScene, x: number, y: number, dir: number, vy0 = 120): Plasma {
    const p = scene.plasmaPool.pop() ?? new Plasma(scene);
    p.reset(x, y, dir, vy0);
    return p;
  }

  private constructor(private scene: GameScene) {
    this.body = makeBody(0, 0, 12, 12);
    this.sprite = scene.add.image(0, 0, 'plasma').setDepth(25).setBlendMode(Phaser.BlendModes.ADD);
  }

  private reset(x: number, y: number, dir: number, vy0: number) {
    const b = this.body;
    b.x = x - 6; b.y = y - 6; b.vx = 0; b.vy = vy0 * PLASMA_K;
    b.onGround = b.hitLeft = b.hitRight = b.hitCeil = false;
    this.dir = dir; this.life = PLASMA_LIFE; this.removed = false;
    this.sprite.setPosition(x, y).setRotation(0).setVisible(true);
  }

  /** Ya fuera de la lista de disparos: vuelve a la reserva. */
  recycle() { this.scene.plasmaPool.push(this); }

  update(dt: number) {
    const b = this.body;
    // misma trayectoria de siempre, recorrida un 15 % más rápido (como Nova, ver shared/fisica.json):
    // así el disparo sigue adelantándose a Nova aunque corra a toda velocidad
    b.vx = this.dir * 430 * PLASMA_K;
    b.vy = Math.min(b.vy + 1700 * PLASMA_K * PLASMA_K * dt, 600 * PLASMA_K);
    this.scene.world.move(b, dt);
    if (b.onGround) b.vy = -340 * PLASMA_K;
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
    // se oculta ya; vuelve a la reserva cuando GameScene la quita de la lista (compact → recycle)
    if (this.removed) return;
    this.removed = true;
    this.sprite.setVisible(false);
  }
}
