import { TILE, PHYS } from '../config';
import { Sfx } from '../audio/Sfx';
import { shake } from '../data/settings';
import { BOSS_SIZE, BossKind } from '../art/BossArt';
import { Enemy, Chatarrin } from './Enemies';
import type { GameScene } from '../scenes/GameScene';
import type { Player } from './Player';

/**
 * Jefes del Imperio Gremlin. Esperan en la arena al final del nivel; al acercarse Nova despiertan.
 * Caminan hacia ella, saltan cada cierto tiempo y (según el tipo) disparan o llaman refuerzos.
 * Cada pisotón, plasma o cápsula les quita 1 punto de vida y los deja invulnerables un momento
 * (parpadean). Con cada golpe se vuelven más rápidos. Al caer, el Portal Estelar aparece.
 */
export const BOSS_STATS: Record<BossKind, { name: string; hp: number; speed: number; jumpEvery: number; jumpVel: number; shootEvery: number; summonEvery: number }> = {
  guardian: { name: 'Guardián Gremlin', hp: 2, speed: 70, jumpEvery: 2.6, jumpVel: 640, shootEvery: 0, summonEvery: 0 },
  capitan: { name: 'Capitán Gremlin', hp: 3, speed: 85, jumpEvery: 3.2, jumpVel: 700, shootEvery: 2.2, summonEvery: 0 },
  rey: { name: 'Rey Gremlin', hp: 5, speed: 95, jumpEvery: 2.8, jumpVel: 760, shootEvery: 1.9, summonEvery: 6.5 },
};

const GRAVITY = 2000;

export class Boss extends Enemy {
  readonly kind: BossKind;
  readonly stats: (typeof BOSS_STATS)[BossKind];
  hp: number;
  awake = false;
  defeated = false;
  private invuln = 0;
  private jumpT: number;
  private shootT: number;
  private summonT: number;
  private deadT = 0;

  constructor(scene: GameScene, x: number, footY: number, kind: BossKind) {
    const s = BOSS_SIZE[kind];
    super(scene, x, footY, s.w * 0.7, s.h * 0.88, `boss-${kind}-0`);
    this.kind = kind;
    this.stats = BOSS_STATS[kind];
    this.hp = this.stats.hp;
    this.jumpT = this.stats.jumpEvery;
    this.shootT = this.stats.shootEvery * 0.6;
    this.summonT = this.stats.summonEvery;
  }

  /** Velocidad: aumenta a medida que pierde vida. */
  private get speed() { return this.stats.speed * (1 + 0.25 * (this.stats.hp - this.hp)); }

  protected tick(dt: number) {
    const b = this.body;
    const p = this.scene.player;
    this.animT += dt;

    if (this.defeated) {
      // explota en cadena y desaparece
      this.deadT += dt;
      if (Math.floor(this.deadT * 8) !== Math.floor((this.deadT - dt) * 8)) {
        this.scene.puff(b.x + Math.random() * b.w, b.y + Math.random() * b.h, Math.random() < 0.5 ? 0xff2b6a : 0xffc21f);
      }
      this.sprite.setAlpha(1 - this.deadT / 1.4);
      if (this.deadT > 1.4) { this.remove(); this.scene.onBossDefeated(this); }
      return;
    }

    if (!this.awake) {
      // espera quieto hasta que Nova entra en la arena
      b.vx = 0; b.vy = Math.min(b.vy + GRAVITY * dt, PHYS.maxFall);
      this.scene.world.move(b, dt);
      if (!p.dead && Math.abs(p.cx - this.cx) < TILE * 9) { this.awake = true; this.scene.onBossWake(this); }
      return;
    }

    if (this.invuln > 0) {
      this.invuln -= dt;
      this.sprite.setAlpha(Math.floor(this.invuln * 14) % 2 ? 0.35 : 1);
      if (this.invuln <= 0) this.sprite.setAlpha(1);
    }

    // empujado por el campo de fuerza: retrocede un momento sin perseguir
    if (this.knockT > 0) {
      this.knockT -= dt;
      b.vx *= Math.exp(-dt * 4);
    } else {
      // perseguir a Nova (gira en paredes)
      if (b.onGround && !p.dead) this.dir = p.cx < this.cx ? -1 : 1;
      b.vx = this.dir * this.speed;
    }
    b.vy = Math.min(b.vy + GRAVITY * dt, PHYS.maxFall);
    this.scene.world.move(b, dt);
    if (b.hitLeft) this.dir = 1; else if (b.hitRight) this.dir = -1;

    // saltos
    this.jumpT -= dt;
    if (this.jumpT <= 0 && b.onGround) {
      b.vy = -this.stats.jumpVel;
      this.jumpT = this.stats.jumpEvery * (0.7 + Math.random() * 0.6);
    }
    // disparos
    if (this.stats.shootEvery > 0) {
      this.shootT -= dt;
      if (this.shootT <= 0 && !p.dead) {
        this.shootT = this.stats.shootEvery * (0.8 + Math.random() * 0.4);
        const dir = p.cx < this.cx ? -1 : 1;
        const y = b.y + b.h * 0.42;
        const spread = this.kind === 'rey' ? [-140, 0, 140] : [0];
        for (const vy of spread) this.scene.spawnEnemy(new BossShot(this.scene, this.cx + dir * b.w * 0.5, y, dir * 260, vy));
        Sfx.bossShot();
      }
    }
    // refuerzos (Rey Gremlin)
    if (this.stats.summonEvery > 0) {
      this.summonT -= dt;
      if (this.summonT <= 0) {
        this.summonT = this.stats.summonEvery;
        const side = Math.random() < 0.5 ? -1 : 1;
        this.scene.spawnEnemy(new Chatarrin(this.scene, this.cx + side * TILE * 3, b.y + b.h));
      }
    }

    this.sprite.setTexture(`boss-${this.kind}-${b.onGround && Math.floor(this.animT * 6) % 2 ? 1 : 0}`);
    this.sprite.setFlipX(this.dir < 0);
  }

  private knockT = 0;
  /** El campo de fuerza lo empuja hacia atrás (no le quita vida). */
  knock(dir: number) {
    if (this.defeated || this.knockT > 0) return;
    this.knockT = 0.45;
    this.body.vx = dir * 340;
    this.body.vy = Math.min(this.body.vy, -260);
  }

  private damage() {
    if (this.defeated || this.invuln > 0) return;
    this.hp--;
    this.invuln = 1.4;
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
      Sfx.bossDown();
      this.scene.stats.enemies++;
    }
  }

  onStomp(_p: Player) { this.damage(); }
  onTouch(p: Player) { if (!this.defeated && this.invuln < 1.1) p.hurt(); }
  /** Plasma, cápsula o bloque golpeado: también cuenta como un golpe (no lo derriba de una vez). */
  kill(_fromX: number) { this.damage(); }
}

/** Disparo de energía de un jefe: avanza en línea recta; desaparece al chocar o tras unos segundos. */
export class BossShot extends Enemy {
  private life = 3.5;
  constructor(scene: GameScene, x: number, y: number, private vx: number, private vy: number) {
    super(scene, x, y + 8, 14, 14, 'boss-shot');
    this.stompable = false;
    this.sprite.setOrigin(0.5, 0.78).setDepth(16);
  }
  protected tick(dt: number) {
    const b = this.body;
    b.x += this.vx * dt;
    b.y += this.vy * dt;
    this.life -= dt;
    this.sprite.setScale(1 + Math.sin(this.life * 30) * 0.12);
    if (this.life <= 0 || this.scene.world.overlapsSolid(b.x + 3, b.y + 3, b.w - 6, b.h - 6)) this.kill(b.x);
  }
  onStomp() { /* no se puede pisar */ }
  kill(_fromX: number) {
    if (this.removed) return;
    this.scene.puff(this.cx, this.body.y + this.body.h / 2, 0xff2b6a);
    this.remove();
  }
}
