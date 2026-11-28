// Enemigos nuevos (backlog P2-12; diseño aprobado en arte/enemigos, hojas 08 y 09).
//  Robots: Púa, Medusa espacial, Mecano (+ llave), OVNI piloto, Cañón de Bólidos, Blindo colgado (en Enemies.ts).
//  Mercenarios: Zorg (+ rayo), Gloop, Parpadeo, Cabezón (+ onda), Lagartón, Raptoide, Camaleón.
// Todos miran a la DERECHA en su textura y se voltean con flipX si dir < 0.
import Phaser from 'phaser';
import { TILE } from '../config';
import { T, isSolid, overlap } from '../physics/TileWorld';
import { Sfx } from '../audio/Sfx';
import { Enemy, Bolido } from './Enemies';
import type { GameScene } from '../scenes/GameScene';
import type { Player } from './Player';


/** Texturas pequeñas de efectos (rayo de Zorg, onda de Cabezón): se crean una vez. */
export function ensureEnemyFx(scene: Phaser.Scene) {
  if (!scene.textures.exists('zorg-rayo')) {
    const g = scene.make.graphics({}, false);
    g.fillStyle(0x7dff6a, 0.35); g.fillRoundedRect(0, 0, 30, 12, 6);
    g.fillStyle(0x7dff6a, 1); g.fillRoundedRect(3, 3, 24, 6, 3);
    g.fillStyle(0xffffff, 1); g.fillRoundedRect(8, 4.5, 14, 3, 1.5);
    g.generateTexture('zorg-rayo', 30, 12); g.destroy();
  }
  if (!scene.textures.exists('onda-psi')) {
    const g = scene.make.graphics({}, false);
    for (const [r, a] of [[14, 0.9], [10, 0.6], [6, 0.35]] as const) { g.lineStyle(3, 0xff7ad8, a); g.beginPath(); g.arc(16, 30, r, Math.PI, 0); g.strokePath(); }
    g.generateTexture('onda-psi', 32, 32); g.destroy();
  }
}

/** Base con utilidades: ¿ve a Nova?, mirar hacia ella, morir con un frame de destruido. */
abstract class Foe extends Enemy {
  protected t = 0;
  protected deadKey = '';
  protected get nova() { return this.scene.player; }
  protected sees(tilesX: number, tilesY = 2.5) {
    const p = this.nova;
    return !p.dead && Math.abs(p.cx - this.cx) < TILE * tilesX && Math.abs(p.bottom - (this.body.y + this.body.h)) < TILE * tilesY;
  }
  protected face() { this.dir = this.nova.cx >= this.cx ? 1 : -1; }
  /** Andar dándose la vuelta en los bordes (como el Blindo ámbar). */
  protected walkCareful(dt: number, speed: number) {
    const w = this.scene.world;
    if (this.body.onGround && !w.hasGroundAhead(this.body, this.dir)) this.dir = -this.dir;
    this.walk(dt, speed);
  }
  protected flip() { if (!this.removed) this.sprite.setFlipX(this.dir < 0); }
  onStomp(_p: Player) {
    Sfx.stomp();
    this.scene.puff(this.cx, this.body.y + 6, 0x7dff6a);
    this.kill(this.cx);
  }
  kill(fromX: number) { if (this.deadKey) this.sprite.setTexture(this.deadKey); super.kill(fromX); }
}

// ================================================================== proyectiles
/**
 * Proyectil genérico: recto (rayo, onda) o en arco con gravedad (llave). No se pisa; se deshace al chocar.
 * Se reutiliza: Projectile.spawn lo saca de la reserva de la escena (o crea uno) y, cuando GameScene lo
 * quita de la lista de enemigos, recycle() lo devuelve (su sprite no se destruye, solo se oculta).
 */
export class Projectile extends Enemy {
  private life = 0;
  private vx = 0;
  private vy = 0;
  private gravity = 0;
  private spin = 0;
  private ground = false;

  /** Dispara un proyectil (nuevo o reutilizado) y lo añade a la escena. */
  static spawn(scene: GameScene, x: number, y: number, vx: number, vy: number, key: string,
               w: number, h: number, gravity = 0, spin = 0, life = 3.5, ground = false) {
    const p = scene.projectilePool.pop() ?? new Projectile(scene, key);
    p.reset(x, y, vx, vy, key, w, h, gravity, spin, life, ground);
    scene.spawnEnemy(p);
    return p;
  }

  private constructor(scene: GameScene, key: string) {
    super(scene, 0, 0, 1, 1, key);
  }

  private reset(x: number, y: number, vx: number, vy: number, key: string,
                w: number, h: number, gravity: number, spin: number, life: number, ground: boolean) {
    const b = this.body;
    b.w = w; b.h = h; b.x = x - w / 2; b.y = y - h / 2; b.vx = 0; b.vy = 0;
    b.onGround = b.hitLeft = b.hitRight = b.hitCeil = false;
    this.vx = vx; this.vy = vy; this.gravity = gravity; this.spin = spin; this.life = life; this.ground = ground;
    this.removed = false; this.dying = false; this.active = false; this.harmless = false;
    this.stompable = false; this.indestructible = false; this.isMovingShell = false; this.noWalkerCollide = false;
    this.dir = vx < 0 ? -1 : 1; this.animT = 0; this.yOff = 0;
    this.sprite.setTexture(key).setOrigin(0.5, 0.5).setDepth(16).setFlipX(vx < 0).setFlipY(false)
      .setRotation(0).setAlpha(1).setVisible(true).setPosition(x, y);
  }

  /** Se oculta ya; vuelve a la reserva cuando GameScene lo quita de la lista (compact → recycle). */
  remove() {
    if (this.removed) return;
    this.removed = true;
    this.sprite.setVisible(false);
  }

  recycle() { this.scene.projectilePool.push(this); }
  protected tick(dt: number) {
    const b = this.body;
    this.vy += this.gravity * dt;
    b.x += this.vx * dt;
    b.y += this.vy * dt;
    this.life -= dt;
    if (this.spin) this.sprite.rotation += this.spin * dt * Math.sign(this.vx || 1);
    const w = this.scene.world;
    // la onda va pegada al suelo: desaparece al llegar a un borde
    const fell = this.ground && !isSolid(w.get(Math.floor(this.cx / TILE), Math.floor((b.y + b.h + 2) / TILE)));
    if (this.life <= 0 || fell || w.overlapsSolid(b.x + 2, b.y + 2, b.w - 4, b.h - 4) || b.y > w.pixelH) this.kill(b.x);
  }
  update(dt: number) {
    if (this.removed) return;
    this.tick(dt);
    if (!this.removed) this.sprite.setPosition(this.cx, this.body.y + this.body.h / 2);
  }
  onStomp() { /* no se puede pisar */ }
  kill(_fromX: number) {
    if (this.removed) return;
    this.scene.puff(this.cx, this.body.y + this.body.h / 2, 0xd8c8ff);
    this.remove();
  }
}

// ================================================================== ROBOTS (hoja 08)

/** PÚA: anda y cae por los bordes. No se puede pisar (pisarla hiere). Plasma, Cápsula o campo de fuerza. */
export class Pua extends Foe {
  constructor(scene: GameScene, x: number, footY: number, dir = -1) {
    super(scene, x, footY, 26, 20, 'pua-walk0');
    this.stompable = false; this.deadKey = 'pua-dead'; this.dir = dir;
  }
  protected tick(dt: number) {
    this.animT += dt;
    this.walk(dt, 40);
    if (this.removed) return;
    this.sprite.setTexture(`pua-walk${Math.floor(this.animT * 6) % 2}`);
    this.flip();
  }
  onStomp(p: Player) { p.hurt(); if (!p.dead) p.bounce(false); }
}

/** MEDUSA ESPACIAL: solo en el agua. Deriva hacia abajo y cada ~1,2 s se impulsa hacia Nova. Plasma o campo. */
export class Medusa extends Foe {
  private pulseT = 0.8;
  constructor(scene: GameScene, x: number, footY: number) {
    super(scene, x, footY, 22, 24, 'medusa-open');
    this.stompable = false; this.deadKey = 'medusa-dead'; this.noWalkerCollide = true;
  }
  private inWater(x: number, y: number) { return this.scene.world.get(Math.floor(x / TILE), Math.floor(y / TILE)) === T.Water; }
  protected tick(dt: number) {
    const b = this.body, p = this.nova;
    this.pulseT -= dt;
    if (this.pulseT <= 0 && this.sees(8, 6)) {
      const a = Math.atan2(p.body.y + p.body.h / 2 - (b.y + b.h / 2), p.cx - this.cx);
      b.vx = Math.cos(a) * 170; b.vy = Math.sin(a) * 170 - 40;
      this.pulseT = 1.2;
      this.sprite.setTexture('medusa-pulse');
    }
    if (this.pulseT < 0.9) this.sprite.setTexture('medusa-open');
    // frena y deriva hacia abajo
    b.vx *= Math.pow(0.25, dt); b.vy += (35 - b.vy) * Math.min(1, dt * 1.6);
    const nx = b.x + b.vx * dt, ny = b.y + b.vy * dt;
    // no sale del agua
    if (this.inWater(nx + b.w / 2, b.y + b.h / 2)) b.x = nx; else b.vx = 0;
    if (this.inWater(b.x + b.w / 2, ny + (b.vy > 0 ? b.h : 0))) b.y = ny; else b.vy = 0;
    this.yOff = Math.sin((this.animT += dt) * 3) * 2;
  }
}

/** MECANO: anda con cuidado, salta de vez en cuando y lanza llaves inglesas en arco hacia Nova. Pisar o plasma. */
export class Mecano extends Foe {
  private throwT = 1.5; private hopT = 2.5; private poseT = 0;
  constructor(scene: GameScene, x: number, footY: number) {
    super(scene, x, footY, 22, 36, 'mecano-idle');
    this.deadKey = 'mecano-dead';
  }
  protected tick(dt: number) {
    const b = this.body;
    this.throwT -= dt; this.hopT -= dt; this.poseT -= dt;
    if (this.sees(9, 4)) this.face();
    if (b.onGround && this.hopT <= 0) { b.vy = -470; this.hopT = 2.4 + Math.random() * 1.5; }
    this.walkCareful(dt, b.onGround ? 30 : 0);
    if (this.removed) return;
    if (this.throwT <= 0 && this.sees(9, 4)) {
      this.face();
      const dist = this.nova.cx - this.cx;
      // tiro en arco: tiempo de vuelo ~0,8 s
      Projectile.spawn(this.scene, this.cx + this.dir * 14, b.y + 4, Phaser.Math.Clamp(dist / 0.8, -320, 320), -520, 'llave-0', 16, 16, 1250, 14, 3);
      this.throwT = 2.2 + Math.random();
      this.poseT = 0.3;
      Sfx.kick();
    }
    this.sprite.setTexture(this.poseT > 0 ? 'mecano-throw' : b.onGround ? 'mecano-idle' : 'mecano-jump');
    this.flip();
  }
}

/** OVNI PILOTO: vuela a una altura fija siguiendo a Nova y suelta una Púa cada ~4 s (máx. 3 a la vez). Pisar o plasma. */
export class Ovni extends Foe {
  private dropT = 2.5;
  private readonly baseY: number;
  private puas: Pua[] = [];
  constructor(scene: GameScene, x: number, footY: number) {
    super(scene, x, footY, 34, 20, 'ovni-0');
    this.deadKey = 'ovni-dead'; this.noWalkerCollide = true;
    this.baseY = footY - 20;
  }
  protected tick(dt: number) {
    const b = this.body, p = this.nova;
    this.animT += dt; this.dropT -= dt;
    const target = p.dead ? this.cx : p.cx;
    b.vx += Phaser.Math.Clamp((target - this.cx) * 2.2 - b.vx, -260 * dt * 4, 260 * dt * 4);
    b.vx = Phaser.Math.Clamp(b.vx, -120, 120);
    b.x += b.vx * dt;
    b.y = this.baseY + Math.sin(this.animT * 2.4) * 4;
    this.puas = this.puas.filter(q => !q.removed && !q.dying);
    if (this.dropT <= 0 && Math.abs(p.cx - this.cx) < TILE * 6 && this.puas.length < 3 && this.scene.isOnScreen(this.cx)) {
      const q = new Pua(this.scene, this.cx, b.y + b.h + 20, p.cx >= this.cx ? 1 : -1);
      this.scene.spawnEnemy(q); this.puas.push(q);
      this.dropT = 4;
      Sfx.appear();
    }
    this.sprite.setTexture(`ovni-${Math.floor(this.animT * 4) % 2}`);
  }
}

/**
 * CAÑÓN DE BÓLIDOS: torreta fija de 1×2 tiles (sus tiles son sólidos e invisibles; esto es solo el dibujo
 * y el disparo). Dispara un Bólido hacia Nova cada ~3,5 s si está a ≥ 3 tiles; con dificultad alta, 3 en formación.
 */
export class Cannon {
  private t = 1.5;
  private fireT = 0;
  /** Bólidos de este cañón aún en vuelo (máx. 3) */
  private shots: Bolido[] = [];
  readonly sprite: Phaser.GameObjects.Image;
  constructor(private scene: GameScene, readonly x: number, private footY: number, private squad: boolean) {
    this.sprite = scene.add.image(x, footY, 'canon-idle').setOrigin(0.5, 1).setDepth(11);
  }
  update(dt: number) {
    const p = this.scene.player;
    const dx = p.cx - this.x;
    if (Math.abs(dx) < TILE * 16) this.sprite.setFlipX(dx < 0);
    this.t -= dt; this.fireT -= dt;
    this.sprite.setTexture(this.fireT > 0 ? 'canon-fire' : 'canon-idle');
    if (this.t > 0 || p.dead || !this.scene.isOnScreen(this.x, 32)) return;
    if (Math.abs(dx) < TILE * 3) { this.t = 0.5; return; }
    this.shots = this.shots.filter(b => !b.removed && !b.dying);
    // máx. 3 Bólidos por cañón y 4 en todo el nivel (si no, varios cañones juntos llenan la pantalla)
    const alive = this.scene.enemies.filter(e => e instanceof Bolido && !e.removed && !e.dying).length;
    if (this.shots.length + (this.squad ? 3 : 1) > 3 || alive + (this.squad ? 3 : 1) > 5) { this.t = 0.5; return; }
    const dir = dx < 0 ? -1 : 1;
    const y = this.footY - TILE * 1.5;                // boca del cañón (tile superior)
    const offs = this.squad ? [[0, 0], [-1.6, -1.1], [-1.6, 1.1]] : [[0, 0]];
    for (const [ox, oy] of offs) { const b = new Bolido(this.scene, this.x + dir * (TILE * 0.9 + ox * TILE), y + 11 + oy * TILE, dir); this.shots.push(b); this.scene.spawnEnemy(b); }
    this.t = this.squad ? 4.5 : 3.5;
    this.fireT = 0.2;
    Sfx.bossShot();
  }
}

// ================================================================== MERCENARIOS (hoja 09)

/** ZORG: anda; si ve a Nova a su altura se para y le dispara un rayo verde recto. Pisar o plasma. */
export class Zorg extends Foe {
  private shootT = 1; private aimT = 0;
  constructor(scene: GameScene, x: number, footY: number) {
    super(scene, x, footY, 20, 34, 'zorg-walk0');
    this.deadKey = 'zorg-dead';
  }
  protected tick(dt: number) {
    this.animT += dt; this.shootT -= dt;
    const seen = this.sees(8, 1.2);
    if (seen && this.shootT <= 0) {
      this.face();
      this.aimT += dt;
      this.walk(dt, 0);
      if (this.removed) return;
      this.sprite.setTexture('zorg-shoot');
      if (this.aimT > 0.45) {
        ensureEnemyFx(this.scene);
        Projectile.spawn(this.scene, this.cx + this.dir * 22, this.body.y + 10, this.dir * 260, 0, 'zorg-rayo', 22, 8);
        Sfx.plasma();
        this.shootT = 2.5; this.aimT = 0;
      }
    } else {
      this.walk(dt, this.shootT > 2 ? 0 : 38);
      if (this.removed) return;
      this.sprite.setTexture(this.shootT > 2 ? 'zorg-shoot' : `zorg-walk${Math.floor(this.animT * 5) % 2}`);
    }
    this.flip();
  }
}

/** GLOOP: gelatina que avanza a saltitos. Al pisarlo (grande) se divide en 2 pequeños que huyen. */
export class Gloop extends Foe {
  private hopT = 0.6;
  constructor(scene: GameScene, x: number, footY: number, private small = false, dir = -1) {
    super(scene, x, footY, small ? 16 : 28, small ? 13 : 22, 'gloop-0');
    this.deadKey = 'gloop-dead'; this.dir = dir;
    if (small) this.sprite.setScale(0.55);
  }
  protected tick(dt: number) {
    const b = this.body;
    this.hopT -= dt;
    if (b.onGround) {
      b.vx = 0;
      if (this.hopT <= 0) {
        if (!this.small && this.sees(8)) this.face();
        b.vy = this.small ? -300 : -380; this.hopT = this.small ? 0.5 : 0.9;
      }
    }
    const speed = b.onGround ? 0 : this.small ? 120 : 75;
    this.walk(dt, speed);
    if (this.removed) return;
    this.sprite.setTexture(b.onGround && this.hopT < 0.25 ? 'gloop-1' : 'gloop-0');
    this.flip();
  }
  onStomp(p: Player) {
    if (this.small) { super.onStomp(p); return; }
    Sfx.stomp();
    this.scene.puff(this.cx, this.body.y + 6, 0x7dff6a);
    this.scene.stats.enemies++;
    // se divide en dos pequeños que huyen en direcciones opuestas
    for (const d of [-1, 1]) {
      const s = new Gloop(this.scene, this.cx + d * 10, this.body.y + this.body.h, true, d);
      s.body.vy = -300;
      this.scene.spawnEnemy(s);
    }
    this.remove();
  }
}

type PPhase = 'visible' | 'out' | 'gone' | 'in';

/** PARPADEO: cada ~3 s desaparece y reaparece a 3-4 tiles de Nova (sobre suelo, nunca encima). Solo se le golpea visible. */
export class Parpadeo extends Foe {
  private phase: PPhase = 'visible';
  constructor(scene: GameScene, x: number, footY: number) {
    super(scene, x, footY, 18, 40, 'parpadeo-idle');
    this.deadKey = 'parpadeo-dead';
    this.t = 2;
  }
  private setPhase(ph: PPhase, t: number) {
    this.phase = ph; this.t = t;
    const vis = ph === 'visible';
    this.harmless = !vis; this.stompable = vis;
    this.sprite.setVisible(ph !== 'gone');
    this.sprite.setTexture(ph === 'out' ? 'parpadeo-out' : ph === 'in' ? 'parpadeo-in' : 'parpadeo-idle');
  }
  /** Busca un sitio con suelo a 3-4 tiles de Nova (a izquierda o derecha). */
  private spot(): { x: number; foot: number } | null {
    const w = this.scene.world, p = this.nova;
    const sides = Math.random() < 0.5 ? [-1, 1] : [1, -1];
    for (const s of sides) for (const k of [3.5, 3, 4]) {
      const tx = Math.floor((p.cx + s * k * TILE) / TILE);
      for (let ty = Math.floor(p.bottom / TILE) - 2; ty <= Math.floor(p.bottom / TILE) + 3; ty++) {
        if (isSolid(w.get(tx, ty)) && !isSolid(w.get(tx, ty - 1)) && !isSolid(w.get(tx, ty - 2)) && w.get(tx, ty - 1) !== T.Lava) return { x: tx * TILE + TILE / 2, foot: ty * TILE };
      }
    }
    return null;
  }
  protected tick(dt: number) {
    this.t -= dt;
    const near = this.sees(10, 6);
    switch (this.phase) {
      case 'visible':
        this.face();
        this.walk(dt, 0);
        if (this.removed) return;
        if (this.t <= 0 && near) { this.setPhase('out', 0.35); Sfx.appear(); }
        break;
      case 'out': if (this.t <= 0) this.setPhase('gone', 0.45); break;
      case 'gone':
        if (this.t <= 0) {
          const s = this.spot();
          if (s) { this.body.x = s.x - this.body.w / 2; this.body.y = s.foot - this.body.h; this.body.vy = 0; }
          this.setPhase('in', 0.35);
        }
        break;
      case 'in': if (this.t <= 0) this.setPhase('visible', 2.6 + Math.random()); break;
    }
    this.flip();
  }
}

/** CABEZÓN: levita hacia Nova y lanza ondas psíquicas por el suelo (hay que saltarlas). Aguanta 2 golpes. */
export class Cabezon extends Foe {
  private hp = 2;
  private invuln = 0;
  private waveT = 2;
  private readonly baseY: number;
  constructor(scene: GameScene, x: number, footY: number) {
    super(scene, x, footY - TILE * 1.5, 28, 36, 'cabezon-0');
    this.deadKey = 'cabezon-dead'; this.noWalkerCollide = true;
    this.baseY = this.body.y;
  }
  protected tick(dt: number) {
    const b = this.body;
    this.animT += dt; this.waveT -= dt;
    if (this.invuln > 0) { this.invuln -= dt; this.sprite.setAlpha(Math.floor(this.invuln * 12) % 2 ? 0.4 : 1); } else this.sprite.setAlpha(1);
    if (this.sees(9, 6)) {
      this.face();
      const want = this.dir * 55;
      b.vx += (want - b.vx) * Math.min(1, dt * 2);
      const nx = b.x + b.vx * dt;
      if (!this.scene.world.overlapsSolid(nx, b.y, b.w, b.h)) b.x = nx;
    }
    b.y = this.baseY + Math.sin(this.animT * 2) * 5;
    if (this.waveT <= 0 && this.sees(8, 6)) {
      // onda que recorre el suelo bajo el Cabezón hacia los dos lados
      const fy = this.groundBelow();
      if (fy !== null) {
        ensureEnemyFx(this.scene);
        for (const d of [-1, 1]) Projectile.spawn(this.scene, this.cx + d * 12, fy - 11, d * 180, 0, 'onda-psi', 20, 22, 0, 0, 3, true);
        Sfx.bossWake();
      }
      this.waveT = 3.2;
    }
    this.sprite.setTexture(this.hp < 2 ? 'cabezon-hit' : `cabezon-${Math.floor(this.animT * 3) % 2}`);
    this.flip();
  }
  private groundBelow(): number | null {
    const w = this.scene.world, tx = Math.floor(this.cx / TILE);
    for (let ty = Math.floor((this.body.y + this.body.h) / TILE); ty < w.rows; ty++) if (isSolid(w.get(tx, ty))) return ty * TILE;
    return null;
  }
  private damage(fromX: number) {
    if (this.invuln > 0 || this.dying) return;
    this.hp--;
    if (this.hp <= 0) { super.kill(fromX); return; }
    this.invuln = 0.8;
    Sfx.bossHit();
    this.scene.puff(this.cx, this.body.y, 0xff7ad8);
  }
  onStomp(_p: Player) { Sfx.stomp(); this.damage(this.cx); }
  kill(fromX: number) { this.damage(fromX); }
  onTouch(p: Player) { if (this.invuln <= 0.5) p.hurt(); }
}

/** LAGARTÓN: su escudo para el plasma y las Cápsulas que llegan por delante; embiste si Nova está cerca. */
export class Lagarton extends Foe {
  private bashT = 0; private cool = 0;
  constructor(scene: GameScene, x: number, footY: number) {
    super(scene, x, footY, 22, 36, 'lagarton-walk0');
    this.deadKey = 'lagarton-dead';
  }
  /** ¿Un ataque que llega desde x lo para el escudo? (por delante) */
  blocks(fromX: number) { return !this.dying && Math.sign(fromX - this.cx) === this.dir; }
  protected tick(dt: number) {
    this.animT += dt; this.cool -= dt; this.bashT -= dt;
    if (this.bashT <= 0 && this.cool <= 0 && this.sees(3, 1.2)) {
      this.face(); this.bashT = 0.45; this.cool = 2;
    }
    if (this.bashT > 0) {
      this.walk(dt, 210);
      if (this.removed) return;
      this.sprite.setTexture('lagarton-bash');
    } else {
      if (this.sees(7, 2)) this.face();
      this.walkCareful(dt, 42);
      if (this.removed) return;
      this.sprite.setTexture(`lagarton-walk${Math.floor(this.animT * 5) % 2}`);
    }
    this.flip();
  }
}

/** RAPTOIDE: patrulla; al ver a Nova corre al doble de velocidad y salta huecos y escalones bajos. */
export class Raptoide extends Foe {
  private chase = 0;
  constructor(scene: GameScene, x: number, footY: number) {
    super(scene, x, footY, 26, 28, 'raptoide-run0');
    this.deadKey = 'raptoide-dead';
  }
  protected tick(dt: number) {
    const b = this.body, w = this.scene.world;
    this.animT += dt;
    if (this.sees(8, 2)) {
      // solo se gira cuando ya la ha pasado de largo un poco
      if (this.chase <= 0 || Math.sign(this.nova.cx - this.cx) !== this.dir && Math.abs(this.nova.cx - this.cx) > TILE * 1.5) this.face();
      this.chase = 1.5;
    } else this.chase -= dt;
    const fast = this.chase > 0;
    if (b.onGround && fast) {
      const wallAhead = isSolid(w.get(Math.floor((this.dir > 0 ? b.x + b.w + 4 : b.x - 4) / TILE), Math.floor((b.y + b.h - 6) / TILE)));
      if (wallAhead || !w.hasGroundAhead(b, this.dir)) b.vy = -640;
    }
    if (fast) this.walk(dt, 230); else this.walkCareful(dt, 55);
    if (this.removed) return;
    this.sprite.setTexture(!b.onGround ? 'raptoide-jump' : `raptoide-run${Math.floor(this.animT * (fast ? 12 : 6)) % 2}`);
    this.flip();
  }
}

/** CAMALEÓN: casi invisible hasta que Nova está a ~4 tiles; entonces lanza la lengua (3 tiles), que atrapa y hiere. */
export class Camaleon extends Foe {
  private phase: 'camo' | 'reveal' | 'tongue' | 'cool' = 'camo';
  private victim: Player | null = null;
  constructor(scene: GameScene, x: number, footY: number) {
    super(scene, x, footY, 30, 20, 'camaleon-camo');
    this.deadKey = 'camaleon-dead';
  }
  private tongueBox() {
    const b = this.body, len = TILE * 3;
    return { x: this.dir > 0 ? b.x + b.w : b.x - len, y: b.y + 2, w: len, h: 12 };
  }
  protected tick(dt: number) {
    this.t -= dt;
    this.walk(dt, 0);
    if (this.removed) return;
    const p = this.nova;
    switch (this.phase) {
      case 'camo':
        this.sprite.setTexture('camaleon-camo');
        if (this.sees(4, 1.5)) { this.face(); this.phase = 'reveal'; this.t = 0.35; Sfx.appear(); }
        break;
      case 'reveal':
        this.sprite.setTexture('camaleon-idle');
        if (this.t <= 0) { this.phase = 'tongue'; this.t = 0.5; Sfx.kick(); }
        break;
      case 'tongue':
        this.sprite.setTexture('camaleonL-tongue');
        if (!this.victim && overlap(this.tongueBox(), p.body) && p.canBeGrabbed()) { this.victim = p; p.grab(); this.t = 0.6; }
        if (this.t <= 0) {
          if (this.victim) { const v = this.victim; this.victim = null; v.releaseFromGrab(this.cx, this.body.y); }
          this.phase = 'cool'; this.t = 2.2;
        }
        break;
      case 'cool':
        this.sprite.setTexture('camaleon-idle');
        if (this.t <= 0) this.phase = this.sees(4, 1.5) ? 'reveal' : 'camo';
        if (this.phase === 'reveal') this.t = 0.35;
        break;
    }
    this.flip();
  }
  kill(fromX: number) {
    if (this.victim) { const v = this.victim; this.victim = null; v.releaseFromGrab(this.cx, this.body.y); }
    super.kill(fromX);
  }
}

/** Para que el bot y el generador sepan qué letras son enemigos nuevos. */
export const NEW_ENEMY_CHARS = 'umkvnhzjtqlry';
