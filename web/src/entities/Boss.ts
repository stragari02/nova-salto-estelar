import type Phaser from 'phaser';
import { TILE, PHYS } from '../config';
import { Sfx } from '../audio/Sfx';
import { shake } from '../data/settings';
import { isSolid } from '../physics/TileWorld';
import { Enemy, Chatarrin } from './Enemies';
import type { GameScene } from '../scenes/GameScene';
import type { Player } from './Player';

/**
 * Jefes del Imperio Gremlin (backlog P2-15, arte/jefes). Esperan en la arena al final del nivel; al acercarse
 * Nova despiertan. Cada uno tiene su forma de atacar y un momento claro para golpearlo:
 *  · Guardián (fortalezas 1-2): camina hacia Nova y salta.
 *  · Rodillo (fortalezas 3-4): rueda de pared a pared hecho una bola; al chocar queda mareado.
 *  · Martillo (fortalezas 5-6): salta hacia Nova y al caer lanza dos ondas de choque por el suelo.
 *  · Espectro (fortalezas 7-8): se desvanece, reaparece y lanza orbes; vulnerable al reaparecer.
 *  · Capitán (naves 1-3): persigue, salta y dispara.
 *  · Almirante Jet (naves 4-6, flotas): vuela soltando bombas y luego aterriza agotado.
 *  · Comandante Tanque (naves 7-8, tanques): morteros en arco; se le pisa cuando abre la escotilla.
 *  · Rey Gremlin (castillo): fase 1 dispara en abanico y llama refuerzos; fase 2 salta con ondas y escombros.
 * Cada golpe (pisotón, plasma o cápsula) quita 1 punto de vida y lo deja invulnerable un momento.
 */
export type BossKind = 'guardian' | 'rodillo' | 'martillo' | 'espectro' | 'capitan' | 'almirante' | 'tanque' | 'rey';

export const BOSS_NAMES: Record<BossKind, string> = {
  guardian: 'Guardián Gremlin', rodillo: 'Rodillo Gremlin', martillo: 'Martillo Gremlin', espectro: 'Espectro Gremlin',
  capitan: 'Capitán Gremlin', almirante: 'Almirante Jet', tanque: 'Comandante Tanque', rey: 'Rey Gremlin',
};
/** Caja de colisión (px). */
const HITBOX: Record<BossKind, [number, number]> = {
  guardian: [40, 52], rodillo: [44, 44], martillo: [44, 60], espectro: [34, 56], capitan: [44, 68], almirante: [44, 60], tanque: [84, 52], rey: [64, 92],
};

/** Qué jefe le toca a cada fortaleza (X) o nave (Y) según el mundo; Z es siempre el Rey. */
export function bossFor(ch: 'X' | 'Y' | 'Z', world: number, levelName = ''): BossKind {
  if (ch === 'Z') return 'rey';
  if (ch === 'X') return world <= 2 ? 'guardian' : world <= 4 ? 'rodillo' : world <= 6 ? 'martillo' : 'espectro';
  if (world <= 3) return 'capitan';
  if (world <= 6) return 'almirante';
  if (world >= 8 && /flota/i.test(levelName)) return 'almirante';
  return 'tanque';
}

const GRAVITY = 2000;

export class Boss extends Enemy {
  readonly kind: BossKind;
  readonly stats: { name: string; hp: number };
  hp: number;
  awake = false;
  defeated = false;
  /** Pisarlo ahora no le hace nada (rebota): el Tanque con la escotilla cerrada */
  armored = false;
  private invuln = 0;
  private deadT = 0;
  private knockT = 0;
  // máquina de estados
  private st = 'inicio';
  private t = 0;
  private jumpT = 2.6;
  private shootT = 1.3;
  private summonT = 6.5;
  private count = 0;
  private poseT = 0;
  private wasAir = false;
  private fase = 1;
  // arena
  private readonly footY: number;
  private readonly arenaL: number;
  private readonly arenaR: number;
  private readonly ceilY: number;
  private readonly world: number;
  private points: { x: number; y: number }[] = [];
  private pi = 1;

  constructor(scene: GameScene, x: number, footY: number, kind: BossKind, world = 1) {
    const [w, h] = HITBOX[kind];
    const first: Record<BossKind, string> = {
      guardian: 'guardian-0', rodillo: 'rodillo-pie', martillo: 'martillo-pie', espectro: 'espectro-flota',
      capitan: 'capitan-0', almirante: 'almirante-agotado', tanque: 'tanque-0', rey: 'rey-0',
    };
    super(scene, x, footY, w, h, `boss-${first[kind]}`);
    this.kind = kind;
    this.world = world;
    const hp = { guardian: world <= 1 ? 2 : 3, rodillo: 3, martillo: 3, espectro: world <= 7 ? 3 : 4, capitan: 3, almirante: 3, tanque: 4, rey: 5 }[kind];
    this.stats = { name: BOSS_NAMES[kind], hp };
    this.hp = hp;
    this.footY = footY;
    // límites de la arena: el muro de la derecha y 13 tiles a la izquierda del jefe
    const w0 = scene.world, ty = Math.floor((footY - 8) / TILE);
    let rx = Math.floor(x / TILE);
    while (rx < w0.cols - 1 && !isSolid(w0.get(rx + 1, ty))) rx++;
    this.arenaR = (rx + 1) * TILE;
    this.arenaL = Math.max(TILE, x - 13 * TILE);
    let cy = ty;
    while (cy > 0 && !isSolid(w0.get(Math.floor(x / TILE), cy - 1))) cy--;
    this.ceilY = cy * TILE;
    if (kind === 'espectro' || kind === 'almirante') this.noWalkerCollide = true;
    if (kind === 'espectro') {
      const hy = footY - TILE * 1.5;
      this.points = [{ x: this.arenaL + TILE * 3, y: hy }, { x: (this.arenaL + this.arenaR) / 2, y: hy - TILE }, { x: this.arenaR - TILE * 3, y: hy }];
      this.body.y = hy - this.body.h;
      this.yOff = 15;
    }
  }

  private get p() { return this.scene.player; }
  private get lost() { return this.stats.hp - this.hp; }
  private go(s: string) { this.st = s; this.t = 0; }
  private tex(k: string) { this.sprite.setTexture(`boss-${k}`); }
  private face() { if (!this.p.dead) this.dir = this.p.cx < this.cx ? -1 : 1; }
  private fall(dt: number) {
    const b = this.body;
    b.vy = Math.min(b.vy + GRAVITY * dt, PHYS.maxFall);
    this.scene.world.move(b, dt);
    this.clampArena();
  }
  /** Mantiene al jefe dentro de la arena; true si chocó con un borde. */
  private clampArena() {
    const b = this.body;
    if (b.x < this.arenaL) { b.x = this.arenaL; b.hitLeft = true; }
    if (b.x + b.w > this.arenaR) { b.x = this.arenaR - b.w; b.hitRight = true; }
    return b.hitLeft || b.hitRight;
  }

  protected tick(dt: number) {
    const b = this.body;
    this.animT += dt;
    this.t += dt;

    if (this.defeated) {
      this.deadT += dt;
      if (Math.floor(this.deadT * 8) !== Math.floor((this.deadT - dt) * 8)) {
        this.scene.puff(b.x + Math.random() * b.w, b.y + Math.random() * b.h, Math.random() < 0.5 ? 0xff2b6a : 0xffc21f);
      }
      this.sprite.setAlpha(1 - this.deadT / 1.4);
      if (this.kind !== 'espectro' && this.kind !== 'almirante') { b.vx = 0; this.fall(dt); }
      else { b.vy += 600 * dt; b.y = Math.min(b.y + b.vy * dt, this.footY - b.h); }
      if (this.deadT > 1.4) { this.remove(); this.scene.onBossDefeated(this); }
      return;
    }

    if (!this.awake) {
      if (this.kind !== 'espectro') { b.vx = 0; this.fall(dt); }
      if (!this.p.dead && Math.abs(this.p.cx - this.cx) < TILE * 9) { this.awake = true; this.t = 0; this.scene.onBossWake(this); }
      this.face();
      this.sprite.setFlipX(this.dir < 0);
      return;
    }

    if (this.invuln > 0) {
      this.invuln -= dt;
      this.sprite.setAlpha(Math.floor(this.invuln * 14) % 2 ? 0.35 : 1);
      if (this.invuln <= 0) this.sprite.setAlpha(1);
    }
    if (this.poseT > 0) this.poseT -= dt;

    switch (this.kind) {
      case 'guardian': case 'capitan': this.walker(dt); break;
      case 'rey': if (this.fase === 1) this.walker(dt); else this.rey2(dt); break;
      case 'rodillo': this.rodillo(dt); break;
      case 'martillo': this.martillo(dt); break;
      case 'espectro': this.espectro(dt); break;
      case 'almirante': this.almirante(dt); break;
      case 'tanque': this.tanque(dt); break;
    }
    this.sprite.setFlipX(this.dir < 0);
  }

  // ---------------------------------------------------------------- Guardián, Capitán y Rey (fase 1)
  private walker(dt: number) {
    const b = this.body, p = this.p;
    const speed = { guardian: 70, capitan: 85, rey: 95 }[this.kind as 'guardian'] * (1 + 0.25 * this.lost);
    if (this.knockT > 0) { this.knockT -= dt; b.vx *= Math.exp(-dt * 4); }
    else { if (b.onGround && !p.dead) this.face(); b.vx = this.dir * speed; }
    this.fall(dt);
    if (b.hitLeft) this.dir = 1; else if (b.hitRight) this.dir = -1;
    // saltos
    const jumpEvery = { guardian: 2.6, capitan: 3.2, rey: 2.8 }[this.kind as 'guardian'];
    this.jumpT -= dt;
    if (this.jumpT <= 0 && b.onGround) {
      b.vy = -{ guardian: 640, capitan: 700, rey: 760 }[this.kind as 'guardian'];
      this.jumpT = jumpEvery * (0.7 + Math.random() * 0.6);
    }
    // disparos
    if (this.kind !== 'guardian') {
      this.shootT -= dt;
      if (this.shootT <= 0 && !p.dead) {
        const every = this.kind === 'rey' ? 1.9 : 2.2;
        this.shootT = every * (0.8 + Math.random() * 0.4);
        this.shoot(this.kind === 'rey' ? [-140, 0, 140] : [0]);
        if (this.kind === 'capitan' && this.world >= 3) this.scene.time.delayedCall(200, () => { if (!this.removed && !this.defeated && this.awake) this.shoot([0]); });
      }
    }
    // refuerzos (Rey)
    if (this.kind === 'rey') {
      this.summonT -= dt;
      if (this.summonT <= 0) {
        this.summonT = 6.5;
        const side = Math.random() < 0.5 ? -1 : 1;
        this.scene.spawnEnemy(new Chatarrin(this.scene, this.cx + side * TILE * 3, b.y + b.h));
      }
    }
    const step = b.onGround && Math.floor(this.animT * 6) % 2 ? 1 : 0;
    if (this.kind === 'guardian') this.tex(b.onGround ? `guardian-${step}` : 'guardian-salto');
    else if (this.kind === 'capitan') this.tex(this.poseT > 0 ? 'capitan-disparo' : `capitan-${step}`);
    else this.tex(`rey-${step}`);
  }
  private shoot(spread: number[]) {
    const b = this.body, dir = this.p.cx < this.cx ? -1 : 1;
    const y = b.y + b.h * (this.kind === 'capitan' ? 0.25 : 0.42);
    for (const vy of spread) BossShot.spawn(this.scene, this.cx + dir * b.w * 0.6, y, dir * 260, vy);
    this.dir = dir; this.poseT = 0.25;
    Sfx.bossShot();
  }

  // ---------------------------------------------------------------- Rodillo
  private rodillo(dt: number) {
    const b = this.body;
    switch (this.st) {
      case 'inicio': case 'pie':
        b.vx = 0; this.face(); this.stompable = true;
        if (this.t > (this.st === 'inicio' ? 0.6 : 0.7)) { this.go('bola'); this.stompable = false; Sfx.kick(); }
        this.tex('rodillo-pie');
        break;
      case 'bola': {
        if (this.t < 0.05) this.face();
        b.vx = this.dir * (250 + 35 * this.lost);
        // a veces rueda dando saltos
        if (b.onGround && this.t > 0.5 && Math.random() < dt * 0.6) b.vy = -560;
        this.fall(dt);
        if (b.hitLeft || b.hitRight) {
          this.go('mareado'); this.stompable = true; b.vx = 0;
          Sfx.breakBrick(); shake(this.scene.cameras.main, 160, 0.006);
          this.scene.dust(b.hitLeft ? b.x : b.x + b.w, b.y + b.h);
          this.dir = b.hitLeft ? 1 : -1;
        }
        this.tex(`rodillo-bola${Math.floor(this.animT * 14) % 2}`);
        return;
      }
      case 'mareado':
        b.vx = 0;
        if (this.t > 1.4) this.go('pie');
        this.tex('rodillo-mareado');
        break;
    }
    this.fall(dt);
  }

  // ---------------------------------------------------------------- Martillo
  private martillo(dt: number) {
    const b = this.body, p = this.p;
    switch (this.st) {
      case 'inicio': case 'espera':
        this.face(); b.vx = this.dir * 40;
        if (this.t > (this.st === 'inicio' ? 0.5 : 0.9 - 0.12 * this.lost) && b.onGround) {
          this.go('salto');
          const fly = 2 * 820 / GRAVITY;
          b.vy = -820; b.vx = Math.max(-320, Math.min(320, (p.cx - this.cx) / fly));
          this.wasAir = false;
        }
        this.tex('martillo-pie');
        break;
      case 'salto':
        if (!b.onGround) this.wasAir = true;
        if (this.wasAir && b.onGround) {
          this.go('golpe'); b.vx = 0;
          Sfx.breakBrick(); shake(this.scene.cameras.main, 220, 0.01);
          for (const d of [-1, 1]) Onda.spawn(this.scene, this.cx + d * (b.w / 2 + 8), b.y + b.h, d, 230);
          this.scene.dust(this.cx - 20, b.y + b.h); this.scene.dust(this.cx + 20, b.y + b.h);
        }
        this.tex('martillo-salto');
        break;
      case 'golpe':
        b.vx = 0;
        if (this.t > 0.8) this.go('espera');
        this.tex('martillo-golpe');
        break;
    }
    this.fall(dt);
  }

  // ---------------------------------------------------------------- Espectro (flota; no le afecta la gravedad)
  private espectro(dt: number) {
    const b = this.body, P = this.points[this.pi];
    const show = (a: number) => this.sprite.setAlpha(this.invuln > 0 ? this.sprite.alpha : a);
    switch (this.st) {
      case 'inicio': case 'flota': {
        this.face(); this.harmless = false; this.stompable = true;
        const k = Math.min(1, dt * 5);
        b.x += (P.x - b.w / 2 + Math.sin(this.animT * 1.6) * 14 - b.x) * k;
        b.y += (P.y - b.h + Math.sin(this.animT * 3) * 4 - b.y) * k;
        this.tex('espectro-flota'); show(1);
        if (this.t > 1.2) this.go('conjura');
        break;
      }
      case 'conjura':
        this.tex('espectro-conjura');
        if (this.t > 0.45 && this.count === 0) {
          this.count = 1;
          const n = this.hp <= 2 ? 5 : 3, base = Math.atan2(this.p.body.y + this.p.body.h / 2 - (b.y + b.h * 0.4), this.p.cx - this.cx);
          for (let i = 0; i < n; i++) {
            const a = base + (i - (n - 1) / 2) * 0.32;
            Orbe.spawn(this.scene, this.cx + this.dir * 20, b.y + b.h * 0.4, Math.cos(a) * 115, Math.sin(a) * 115);
          }
          Sfx.bossShot();
        }
        if (this.t > 0.8) { this.go('desvanece'); this.count = 0; }
        break;
      case 'desvanece':
        this.harmless = true; this.stompable = false;
        this.tex('espectro-desvanece'); this.sprite.setAlpha(Math.max(0, 1 - this.t / 0.5));
        if (this.t > 0.5) {
          this.go('oculto');
          let k = Math.floor(Math.random() * 2); if (k >= this.pi) k++;   // otro punto distinto
          this.pi = k;
        }
        break;
      case 'oculto':
        this.sprite.setAlpha(0);
        if (this.t > 0.6) { this.go('aparece'); b.x = this.points[this.pi].x - b.w / 2; b.y = this.points[this.pi].y - b.h; this.scene.puff(this.cx, b.y + b.h / 2, 0xff3dc8); }
        break;
      case 'aparece':
        this.tex('espectro-desvanece'); this.sprite.setAlpha(Math.min(1, this.t / 0.5));
        if (this.t > 0.5) this.go('flota');
        break;
    }
  }

  // ---------------------------------------------------------------- Almirante Jet
  private almirante(dt: number) {
    const b = this.body;
    const flyY = Math.max(this.ceilY + TILE * 1.2, this.footY - TILE * 4.5);
    const bombs = this.world >= 6 ? 4 : 3;
    switch (this.st) {
      case 'inicio': case 'sube':
        this.yOff = 22; this.stompable = true;
        b.vx = 0; b.y -= 220 * dt;
        if (b.y + b.h <= flyY) { b.y = flyY - b.h; this.go('vuelo'); this.count = 0; this.face(); }
        this.tex('almirante-vuelo');
        return;
      case 'vuelo': {
        const sp = 150 + 25 * this.lost;
        b.x += this.dir * sp * dt;
        b.y = flyY - b.h + Math.sin(this.animT * 4) * 5;
        if (b.x < this.arenaL + TILE) this.dir = 1;
        if (b.x + b.w > this.arenaR - TILE) this.dir = -1;
        if (this.t > 1.0 && this.count < bombs && Math.abs(this.p.cx - this.cx) < TILE * 4) {
          this.t = 0; this.count++; this.poseT = 0.3;
          Bomba.spawn(this.scene, this.cx + this.dir * 14, b.y + b.h, this.dir * 70);
        } else if (this.t > 2.2 && this.count < bombs) {
          this.t = 0; this.count++; this.poseT = 0.3;
          Bomba.spawn(this.scene, this.cx + this.dir * 14, b.y + b.h, this.p.cx < this.cx ? -90 : 90);
        }
        if (this.count >= bombs && this.t > 1.0) this.go('baja');
        this.tex(this.poseT > 0 ? 'almirante-bomba' : 'almirante-vuelo');
        return;
      }
      case 'baja':
        b.vx = 0; this.fall(dt);
        if (b.onGround) {
          this.go('agotado'); this.yOff = 0;
          this.scene.dust(this.cx, b.y + b.h); Sfx.bump();
        }
        this.tex('almirante-vuelo');
        return;
      case 'agotado':
        b.vx = 0; this.fall(dt);
        if (this.t > 2.2) this.go('sube');
        this.tex('almirante-agotado');
        return;
    }
  }

  // ---------------------------------------------------------------- Comandante Tanque
  private tanque(dt: number) {
    const b = this.body;
    const fast = this.hp <= 2;
    switch (this.st) {
      case 'inicio': case 'avanza':
        this.armored = true; this.stompable = true;
        if (this.knockT > 0) { this.knockT -= dt; b.vx *= Math.exp(-dt * 4); }
        else b.vx = this.dir * 70;
        if (b.x < this.arenaL + TILE * 2) this.dir = 1;
        if (b.x + b.w > this.arenaR - TILE * 2) this.dir = -1;
        if (this.t > 2.0) {
          this.count++;
          this.go('dispara'); this.face();
        }
        this.tex(`tanque-${Math.floor(this.animT * 8) % 2}`);
        break;
      case 'dispara':
        b.vx = 0;
        if (this.t > 0.15 && this.poseT <= 0 && this.t < 0.3) {
          this.poseT = 0.4;
          const x0 = this.cx + this.dir * 40, y0 = b.y - 18, T = 1.3, g = 1200;
          const tx = this.p.cx + (Math.random() - 0.5) * 40, ty = this.footY - 6;
          Mortero.spawn(this.scene, x0, y0, (tx - x0) / T, (ty - y0 - 0.5 * g * T * T) / T, g);
          Sfx.bossShot(); shake(this.scene.cameras.main, 80, 0.003);
        }
        this.tex('tanque-dispara');
        if (this.t > 0.6) {
          if (this.count % 2 === 0) { this.go('escotilla'); Sfx.appear(); }
          else this.go(fast && Math.random() < 0.5 ? 'embiste' : 'avanza');
        }
        break;
      case 'escotilla':
        b.vx = 0; this.armored = false;
        this.tex('tanque-escotilla');
        if (this.t > 1.6) { this.armored = true; this.go(fast ? 'embiste' : 'avanza'); this.face(); }
        break;
      case 'embiste':
        b.vx = this.dir * 300;
        this.tex(`tanque-${Math.floor(this.animT * 14) % 2}`);
        if (this.t > 2.5) this.go('avanza');
        else if (this.t > 0.1 && (b.hitLeft || b.hitRight)) {
          shake(this.scene.cameras.main, 200, 0.008); Sfx.breakBrick();
          this.dir = b.hitLeft ? 1 : -1; this.go('avanza');
        }
        break;
    }
    this.fall(dt);
  }

  // ---------------------------------------------------------------- Rey Gremlin, fase 2
  private rey2(dt: number) {
    const b = this.body, p = this.p;
    switch (this.st) {
      case 'transicion':
        b.vx = 0;
        if (Math.floor(this.t * 10) !== Math.floor((this.t - dt) * 10)) this.scene.puff(b.x + Math.random() * b.w, b.y + Math.random() * b.h, 0xa0143e);
        if (this.t > 1.2) this.go('camina');
        this.tex(`rey2-${Math.floor(this.animT * 10) % 2}`);
        break;
      case 'camina':
        if (b.onGround) this.face();
        b.vx = this.dir * 130;
        this.tex(`rey2-${b.onGround && Math.floor(this.animT * 8) % 2 ? 1 : 0}`);
        if (this.t > 1.3 && b.onGround) {
          this.go('salto'); this.wasAir = false;
          const fly = 2 * 900 / GRAVITY;
          b.vy = -900; b.vx = Math.max(-280, Math.min(280, (p.cx - this.cx) / fly));
        }
        break;
      case 'salto':
        if (!b.onGround) this.wasAir = true;
        if (this.wasAir && b.onGround) {
          this.go('camina'); b.vx = 0;
          Sfx.breakBrick(); shake(this.scene.cameras.main, 260, 0.012);
          for (const d of [-1, 1]) Onda.spawn(this.scene, this.cx + d * (b.w / 2 + 8), b.y + b.h, d, 260);
          for (let i = 0; i < 4; i++) {
            const x = this.arenaL + TILE + Math.random() * (this.arenaR - this.arenaL - TILE * 2);
            Escombro.spawn(this.scene, x, this.ceilY, this.footY, 0.5 + i * 0.25);
          }
        }
        this.tex('rey2-0');
        break;
    }
    this.fall(dt);
    if (b.hitLeft) this.dir = 1; else if (b.hitRight) this.dir = -1;
  }

  /** El campo de fuerza lo empuja hacia atrás (no le quita vida). */
  knock(dir: number) {
    if (this.defeated || this.knockT > 0 || this.kind === 'espectro' || this.kind === 'almirante') return;
    this.knockT = 0.45;
    this.body.vx = dir * 340;
    this.body.vy = Math.min(this.body.vy, -260);
  }

  /** ¿Se le puede golpear ahora? */
  private get vulnerable() {
    switch (this.kind) {
      case 'rodillo': return this.st !== 'bola';
      case 'espectro': return this.st === 'flota' || this.st === 'conjura' || this.st === 'inicio';
      case 'tanque': return this.st === 'escotilla';
      case 'rey': return this.st !== 'transicion';
      default: return true;
    }
  }

  private damage() {
    if (this.defeated || this.invuln > 0 || !this.vulnerable) return;
    this.hp--;
    this.invuln = 1.4;
    this.scene.hitStop(0.07);   // instante congelado: el golpe al jefe se nota
    Sfx.bossHit();
    shake(this.scene.cameras.main, 140, 0.006);
    this.sprite.setTintFill(0xffffff);
    this.scene.time.delayedCall(110, () => { if (!this.removed) this.sprite.clearTint(); });
    this.scene.bossHpChanged(this);
    if (this.hp <= 0) {
      this.defeated = true;
      this.harmless = true;
      this.stompable = false;
      this.body.vx = 0;
      this.sprite.setAlpha(1);
      Sfx.bossDown();
      this.scene.stats.enemies++;
      return;
    }
    // reacciones al golpe
    if (this.kind === 'rodillo') this.go('pie');
    if (this.kind === 'almirante') { if (this.st === 'vuelo') { this.go('baja'); } else if (this.st === 'agotado') this.go('sube'); }
    if (this.kind === 'tanque') { this.armored = true; this.go(this.hp <= 2 ? 'embiste' : 'avanza'); this.face(); }
    if (this.kind === 'espectro') this.go('desvanece');
    if (this.kind === 'rey' && this.fase === 1 && this.hp <= 2) {
      this.fase = 2; this.go('transicion'); this.invuln = 1.2;
      Sfx.bossWake(); shake(this.scene.cameras.main, 600, 0.012);
    }
  }

  onStomp(_p: Player) { if (this.armored) { Sfx.bump(); return; } this.damage(); }
  onTouch(p: Player) {
    // mientras se recupera de un golpe (parpadea) no hace daño por contacto
    if (this.defeated || this.invuln > 0) return;
    if (this.kind === 'rodillo' && this.st === 'mareado') return;     // mareado no hace daño
    if (this.kind === 'almirante' && this.st === 'agotado') return;   // agotado tampoco
    p.hurt();
  }
  /** Plasma, cápsula o bloque golpeado: también cuenta como un golpe (salvo el Tanque y el Rodillo hecho bola). */
  kill(_fromX: number) {
    if (this.kind === 'tanque') { Sfx.bump(); return; }
    this.damage();
  }
}

// ================================================================== proyectiles de los jefes
// Se reutilizan: cada tipo tiene su reserva en la escena (GameScene.bossProjectilePool). spawn() saca uno
// de la reserva (o lo crea), lo coloca con place() y lo añade a la escena; al quitarlo solo se oculta, y
// cuando GameScene lo saca de la lista de enemigos, recycle() lo devuelve a su reserva.
abstract class BossProjectile extends Enemy {
  /** Tipo de proyectil: nombre de su reserva. */
  protected abstract readonly kind: string;

  protected constructor(scene: GameScene, key: string) {
    super(scene, 0, 0, 1, 1, key);
  }

  /** Un proyectil reutilizado de su reserva, o null si la reserva está vacía. */
  protected static fromPool<P extends BossProjectile>(scene: GameScene, kind: string): P | null {
    return (scene.bossProjectilePool.get(kind)?.pop() as P | undefined) ?? null;
  }

  /** Deja el proyectil como recién creado: caja en (x, footY) de w × h y sprite visible con esa textura. */
  protected place(x: number, footY: number, w: number, h: number, key: string) {
    const b = this.body;
    b.w = w; b.h = h; b.x = x - w / 2; b.y = footY - h; b.vx = 0; b.vy = 0;
    b.onGround = b.hitLeft = b.hitRight = b.hitCeil = false;
    this.removed = false; this.dying = false; this.active = false; this.harmless = false;
    this.indestructible = false; this.isMovingShell = false;
    this.stompable = false; this.noWalkerCollide = true;
    this.dir = -1; this.animT = 0; this.yOff = 0;
    this.sprite.setTexture(key).setOrigin(0.5, 1).setDepth(16).setScale(1).setRotation(0)
      .setFlip(false, false).setAlpha(1).setVisible(true).setPosition(x, footY);
  }

  onStomp() { /* no se puede pisar */ }
  protected pop(tint = 0xff2b6a) {
    if (this.removed) return;
    this.scene.puff(this.cx, this.body.y + this.body.h / 2, tint);
    this.remove();
  }
  kill(_fromX: number) { this.pop(); }

  /** Se oculta ya; vuelve a su reserva cuando GameScene lo quita de la lista (recycle). */
  remove() {
    if (this.removed) return;
    this.removed = true;
    this.sprite.setVisible(false);
  }

  recycle() {
    const pool = this.scene.bossProjectilePool;
    let list = pool.get(this.kind);
    if (!list) { list = []; pool.set(this.kind, list); }
    list.push(this);
  }
}

/** Disparo de energía (Capitán y Rey): avanza en línea recta; desaparece al chocar o tras unos segundos. */
export class BossShot extends BossProjectile {
  protected readonly kind = 'shot';
  private life = 3.5;
  private vx = 0;
  private vy = 0;
  static spawn(scene: GameScene, x: number, y: number, vx: number, vy: number) {
    const p = BossProjectile.fromPool<BossShot>(scene, 'shot') ?? new BossShot(scene);
    p.place(x, y + 8, 14, 14, 'boss-shot');
    p.sprite.setOrigin(0.5, 0.78);
    p.vx = vx; p.vy = vy; p.life = 3.5;
    scene.spawnEnemy(p);
  }
  private constructor(scene: GameScene) { super(scene, 'boss-shot'); }
  protected tick(dt: number) {
    const b = this.body;
    b.x += this.vx * dt; b.y += this.vy * dt;
    this.life -= dt;
    this.sprite.setScale(1 + Math.sin(this.life * 30) * 0.12);
    if (this.life <= 0 || this.scene.world.overlapsSolid(b.x + 3, b.y + 3, b.w - 6, b.h - 6)) this.pop();
  }
}

/** Onda de choque (Martillo y Rey fase 2): avanza por el suelo; hay que saltarla. */
export class Onda extends BossProjectile {
  protected readonly kind = 'onda';
  private life = 2.6;
  private speed = 0;
  static spawn(scene: GameScene, x: number, footY: number, dir: number, speed: number) {
    const p = BossProjectile.fromPool<Onda>(scene, 'onda') ?? new Onda(scene);
    p.place(x, footY, 22, 22, 'boss-onda');
    p.dir = dir; p.speed = speed; p.life = 2.6;
    p.indestructible = true;
    p.sprite.setFlipX(dir < 0);
    scene.spawnEnemy(p);
  }
  private constructor(scene: GameScene) { super(scene, 'boss-onda'); }
  protected tick(dt: number) {
    const b = this.body;
    b.x += this.dir * this.speed * dt;
    this.life -= dt;
    this.sprite.setScale(1, 0.85 + Math.sin(this.life * 40) * 0.15);
    const front = this.dir > 0 ? b.x + b.w : b.x;
    if (this.life <= 0 || this.scene.world.overlapsSolid(front - 1, b.y + 2, 2, b.h - 6)) this.pop(0xffb34a);
  }
}

/** Orbe del Espectro: energía lenta en línea recta. */
export class Orbe extends BossProjectile {
  protected readonly kind = 'orbe';
  private life = 5;
  private vx = 0;
  private vy = 0;
  static spawn(scene: GameScene, x: number, y: number, vx: number, vy: number) {
    const p = BossProjectile.fromPool<Orbe>(scene, 'orbe') ?? new Orbe(scene);
    p.place(x, y + 8, 14, 14, 'boss-orbe');
    p.sprite.setOrigin(0.5, 0.85);
    p.vx = vx; p.vy = vy; p.life = 5;
    scene.spawnEnemy(p);
  }
  private constructor(scene: GameScene) { super(scene, 'boss-orbe'); }
  protected tick(dt: number) {
    const b = this.body;
    b.x += this.vx * dt; b.y += this.vy * dt;
    this.life -= dt;
    this.sprite.setScale(1 + Math.sin(this.life * 20) * 0.1);
    if (this.life <= 0 || this.scene.world.overlapsSolid(b.x + 3, b.y + 3, b.w - 6, b.h - 6)) this.pop(0xff3dc8);
  }
}

/** Explosión con daño en un radio (bombas y morteros). */
function blast(scene: GameScene, x: number, y: number, r: number) {
  const p = scene.player;
  scene.puff(x, y, 0xffb34a); scene.puff(x, y, 0xff2b6a);
  Sfx.breakBrick();
  shake(scene.cameras.main, 90, 0.004);
  if (!p.dead && Math.hypot(p.cx - x, p.body.y + p.body.h / 2 - y) < r) p.hurt();
}

/** Bomba del Almirante: rebota dos veces y estalla. */
export class Bomba extends BossProjectile {
  protected readonly kind = 'bomba';
  private bounces = 0;
  private life = 4;
  static spawn(scene: GameScene, x: number, footY: number, vx: number) {
    const p = BossProjectile.fromPool<Bomba>(scene, 'bomba') ?? new Bomba(scene);
    p.place(x, footY + 18, 16, 16, 'boss-bomba');
    p.body.vx = vx; p.bounces = 0; p.life = 4;
    scene.spawnEnemy(p);
  }
  private constructor(scene: GameScene) { super(scene, 'boss-bomba'); }
  protected tick(dt: number) {
    const b = this.body;
    const vy = b.vy;
    b.vy = Math.min(b.vy + 1400 * dt, PHYS.maxFall);
    this.scene.world.move(b, dt);
    this.life -= dt;
    if (b.hitLeft || b.hitRight) b.vx = -b.vx * 0.8;
    if (b.onGround && vy > 60) {
      this.bounces++;
      if (this.bounces > 2) { this.explode(); return; }
      b.vy = -Math.max(260, vy * 0.6);
      Sfx.bump();
    }
    this.sprite.setRotation(this.sprite.rotation + b.vx * dt * 0.04);
    if (this.life <= 0) this.explode();
  }
  private explode() { if (this.removed) return; blast(this.scene, this.cx, this.body.y + this.body.h / 2, 34); this.remove(); }
  kill(_fromX: number) { this.explode(); }
}

/** Mortero del Tanque: cae en arco y estalla al tocar suelo. */
export class Mortero extends BossProjectile {
  protected readonly kind = 'mortero';
  private g = 0;
  static spawn(scene: GameScene, x: number, y: number, vx: number, vy: number, g: number) {
    const p = BossProjectile.fromPool<Mortero>(scene, 'mortero') ?? new Mortero(scene);
    p.place(x, y + 8, 14, 14, 'boss-mortero');
    p.body.vx = vx; p.body.vy = vy; p.g = g;
    p.sprite.setOrigin(0.5, 0.8);
    scene.spawnEnemy(p);
  }
  private constructor(scene: GameScene) { super(scene, 'boss-mortero'); }
  protected tick(dt: number) {
    const b = this.body;
    b.vy += this.g * dt;
    b.x += b.vx * dt; b.y += b.vy * dt;
    this.sprite.setRotation(Math.atan2(b.vy, b.vx) - (b.vx < 0 ? Math.PI : 0)).setFlipX(b.vx < 0);
    if (this.scene.world.overlapsSolid(b.x + 2, b.y + 2, b.w - 4, b.h - 4) || b.y > this.scene.world.pixelH) this.explode();
  }
  private explode() { if (this.removed) return; blast(this.scene, this.cx, this.body.y + this.body.h, 36); this.remove(); }
  kill(_fromX: number) { this.explode(); }
}

/** Escombro que cae del techo (Rey fase 2): primero una sombra en el suelo avisa dónde caerá. */
export class Escombro extends BossProjectile {
  protected readonly kind = 'escombro';
  private wait = 0;
  private floorY = 0;
  /** Sombra de aviso en el suelo (se reutiliza con el escombro). */
  private readonly shadow: Phaser.GameObjects.Ellipse;
  static spawn(scene: GameScene, x: number, ceilY: number, floorY: number, delay: number) {
    const p = BossProjectile.fromPool<Escombro>(scene, 'escombro') ?? new Escombro(scene);
    p.place(x, ceilY + 18, 16, 16, 'boss-escombro');
    p.wait = delay; p.floorY = floorY;
    p.harmless = true;
    p.sprite.setVisible(false);
    p.shadow.setPosition(x, floorY - 2).setScale(1).setVisible(true);
    scene.spawnEnemy(p);
  }
  private constructor(scene: GameScene) {
    super(scene, 'boss-escombro');
    this.shadow = scene.add.ellipse(0, 0, 26, 7, 0x000000, 0.35).setDepth(14).setVisible(false);
  }
  protected tick(dt: number) {
    const b = this.body;
    if (this.wait > 0) {
      this.wait -= dt;
      this.shadow.setScale(1.2 - this.wait);
      if (this.wait <= 0) { this.harmless = false; this.sprite.setVisible(true); }
      return;
    }
    b.vy = Math.min(b.vy + 1600 * dt, PHYS.maxFall);
    b.y += b.vy * dt;
    this.sprite.setRotation(this.sprite.rotation + dt * 6);
    if (b.y + b.h >= this.floorY) { this.scene.dust(this.cx, this.floorY); this.pop(0x9aa2cc); }
  }
  remove() { if (!this.removed) this.shadow.setVisible(false); super.remove(); }
}
