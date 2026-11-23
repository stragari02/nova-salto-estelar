import Phaser from 'phaser';
import { PHYS, PLAYER, ANIM, REBOTE } from '../config';
import { Body, makeBody, T } from '../physics/TileWorld';
import { Controls } from '../input/Controls';
import { Sfx } from '../audio/Sfx';
import { Music } from '../audio/Music';
import { shake } from '../data/settings';
import type { GameScene } from '../scenes/GameScene';

/** 0 = pequeña, 1 = potenciada (cristal), 2 = plasma (flor) */
export type Power = 0 | 1 | 2;

export class Player {
  body: Body;
  sprite: Phaser.GameObjects.Sprite;
  power: Power;
  facing = 1;
  pMeter = 0;
  ducking = false;
  skidding = false;
  invuln = 0;
  dead = false;
  deadT = 0;
  private launched = false;
  /** > 0 mientras dura la animación de crecer/encoger (el mundo se congela) */
  transformT = 0;
  private transformFrom: Power = 0;
  private assembling = false;
  private coyote = 0;
  private jumpBuf = 0;
  private jumpHeld = false;
  private animT = 0;
  private idleT = 0;
  private takeoffT = 0;
  private landT = 0;
  private shootT = 0;
  private wasGround = true;
  private sx = 1; private sy = 1; // squash & stretch
  /** Control automático (al terminar el nivel) */
  autoWalk = false;
  stompCombo = 0;

  constructor(private scene: GameScene, x: number, footY: number, power: Power) {
    this.power = power;
    const h = power ? PLAYER.bigH : PLAYER.smallH;
    const w = power ? PLAYER.bigW : PLAYER.smallW;
    this.body = makeBody(x - w / 2, footY - h, w, h);
    this.sprite = scene.add.sprite(x, footY, this.texKey('idle')).setOrigin(0.5, 1).setDepth(20);
  }

  get cx() { return this.body.x + this.body.w / 2; }
  get bottom() { return this.body.y + this.body.h; }
  get big() { return this.power > 0; }

  private texKey(pose: string) {
    // al armarse el Traje de combate se ve a Nova pequeña hasta que llegan las piezas; si no, parpadea entre formas
    const p = this.transformT > 0
      ? (this.assembling ? (this.transformT > 0.14 ? this.transformFrom : this.power)
        : Math.floor(this.transformT * 12) % 2 ? this.transformFrom : this.power)
      : this.power;
    if (p === 0 && pose === 'duck') pose = 'idle';
    return `nova-${p === 0 ? 's' : p === 1 ? 'b' : 'f'}-${pose}`;
  }

  private setHeight(h: number) {
    const foot = this.body.y + this.body.h;
    this.body.h = h;
    this.body.y = foot - h;
  }

  /** assemble = true: transformación del Traje de combate (las piezas se arman, sin parpadeo). */
  setPower(p: Power, animate = true, assemble = false) {
    if (p === this.power) return;
    this.assembling = assemble;
    this.transformFrom = this.power;
    this.power = p;
    const w = p ? PLAYER.bigW : PLAYER.smallW;
    this.body.x += (this.body.w - w) / 2;
    this.body.w = w;
    this.setHeight(p ? PLAYER.bigH : PLAYER.smallH);
    // Si al crecer quedamos dentro de un techo, nos agachamos.
    if (p && this.scene.world.overlapsSolid(this.body.x, this.body.y, this.body.w, this.body.h)) {
      this.ducking = true; this.setHeight(PLAYER.duckH);
    }
    if (animate) this.transformT = 0.7;
  }

  /** Atrapada por un Garfio: congelada e invisible (el Garfio la muestra en su pinza). */
  grabbed = false;

  canBeGrabbed() {
    return !this.dead && !this.grabbed && this.invuln <= 0 && this.transformT <= 0 && !this.scene.shieldActive && this.scene.state === 'play';
  }

  grab() {
    this.grabbed = true;
    this.body.vx = 0; this.body.vy = 0;
    this.sprite.setVisible(false);
  }

  /** El Garfio la suelta: recibe daño y sale despedida hacia arriba y lejos de la pinza. */
  releaseFromGrab(clawX: number, clawY: number) {
    this.grabbed = false;
    this.sprite.setVisible(true);
    const away = this.cx >= clawX ? 1 : -1;
    this.body.y = Math.min(this.body.y, clawY - this.body.h);
    this.hurt();
    if (!this.dead) { this.body.vy = -520; this.body.vx = away * 220; this.facing = -away; }
  }

  hurt() {
    if (this.dead || this.grabbed || this.invuln > 0 || this.transformT > 0 || this.scene.shieldActive || this.scene.state !== 'play') return;
    if (this.power > 0) {
      this.setPower((this.power - 1) as Power);
      this.invuln = PLAYER.invulnTime;
      Sfx.shrink();
      shake(this.scene.cameras.main, 120, 0.004);
    } else {
      this.die();
    }
  }

  die() {
    if (this.dead) return;
    this.dead = true;
    this.deadT = 0;
    this.body.vx = 0; this.body.vy = 0;
    this.body.noCollide = true;
    this.sprite.setTexture(this.texKey('dead'));
    Music.stop(0.15);
    Sfx.die();
  }

  bounce(held: boolean) {
    this.body.vy = -(held ? PHYS.stompBounceHeld : PHYS.stompBounce);
    this.jumpHeld = held;
    this.coyote = 0;
  }

  update(dt: number, c: Controls) {
    const b = this.body;
    if (this.dead) { this.updateDead(dt); return; }
    if (this.grabbed) return;
    if (this.transformT > 0) {
      this.transformT -= dt;
      this.sprite.setTexture(this.texKey(this.ducking ? 'duck' : b.onGround ? 'idle' : 'jump'));
      this.syncSprite();
      return;
    }
    if (this.invuln > 0) this.invuln -= dt;

    // --- Entrada
    let dir = this.autoWalk ? 1 : (c.right ? 1 : 0) - (c.left ? 1 : 0);
    const running = !this.autoWalk && c.run;
    const jumpPressed = !this.autoWalk && c.jumpPressed;
    const jumpDown = !this.autoWalk && c.jump;

    // --- Agacharse (solo potenciada)
    const wantDuck = this.power > 0 && c.down && !this.autoWalk;
    if (wantDuck && b.onGround && !this.ducking) { this.ducking = true; this.setHeight(PLAYER.duckH); }
    else if (this.ducking && (!wantDuck || this.power === 0) && (b.onGround || !c.down)) {
      const fullH = this.power ? PLAYER.bigH : PLAYER.smallH;
      const foot = b.y + b.h;
      if (!this.scene.world.overlapsSolid(b.x, foot - fullH, b.w, fullH)) { this.ducking = false; this.setHeight(fullH); }
    }
    if (this.ducking && b.onGround) dir = 0;

    // --- Movimiento horizontal con inercia
    const max = running ? (this.pMeter >= 1 ? PHYS.pSpeedMax : PHYS.runMax) : PHYS.walkMax;
    this.skidding = false;
    if (dir !== 0) {
      if (Math.sign(b.vx) === -dir && Math.abs(b.vx) > 30 && b.onGround) {
        b.vx += dir * PHYS.skidDecel * dt;
        this.skidding = true;
        if (Math.random() < 0.4) this.scene.dust(this.cx, this.bottom);
      } else {
        const accel = b.onGround ? (running ? PHYS.accelRun : PHYS.accelGround) : PHYS.accelAir;
        if (Math.sign(b.vx) !== dir || Math.abs(b.vx) < max) {
          b.vx += dir * accel * dt;
          if (Math.sign(b.vx) === dir && Math.abs(b.vx) > max) b.vx = dir * max;
        } else {
          // por encima del máximo (p.ej. se soltó correr): frena suavemente
          b.vx = dir * Math.max(max, Math.abs(b.vx) - PHYS.decelGround * dt);
        }
      }
      if (b.onGround || Math.sign(b.vx) === dir || Math.abs(b.vx) < 20) this.facing = dir;
    } else {
      const decel = b.onGround ? PHYS.decelGround : PHYS.decelAir;
      const v = Math.abs(b.vx) - decel * dt;
      b.vx = v <= 0 ? 0 : Math.sign(b.vx) * v;
    }

    // --- Medidor de impulso
    if (b.onGround) {
      if (running && dir !== 0 && Math.abs(b.vx) >= PHYS.runMax * 0.95) this.pMeter = Math.min(1, this.pMeter + dt / PHYS.pMeterFill);
      else this.pMeter = Math.max(0, this.pMeter - dt / PHYS.pMeterDrain);
    } else if (this.pMeter < 1) {
      this.pMeter = Math.max(0, this.pMeter - dt / (PHYS.pMeterDrain * 3));
    }

    // --- Salto: buffer + coyote time + altura variable
    this.jumpBuf = jumpPressed ? PHYS.jumpBuffer : this.jumpBuf - dt;
    this.coyote = b.onGround ? PHYS.coyoteTime : this.coyote - dt;
    if (this.jumpBuf > 0 && this.coyote > 0) {
      const speedRatio = Math.min(1, Math.abs(b.vx) / PHYS.runMax);
      b.vy = -(PHYS.jumpVel + PHYS.jumpVelRunBonus * speedRatio + (this.pMeter >= 1 ? PHYS.jumpVelPBonus : 0));
      this.jumpHeld = true;
      this.jumpBuf = 0; this.coyote = 0;
      [this.sx, this.sy] = ANIM.squashSalto;
      this.takeoffT = ANIM.despegue;
      Sfx.jump();
      this.scene.stats.jumps++;
    }
    if (!jumpDown) this.jumpHeld = false;

    // --- Gravedad
    let g = b.vy < 0 && this.jumpHeld ? PHYS.gravityRise : PHYS.gravityFall;
    if (this.jumpHeld && Math.abs(b.vy) < PHYS.apexThreshold) g *= PHYS.apexGravityMul;
    b.vy = Math.min(b.vy + g * dt, PHYS.maxFall);

    // --- Disparo de plasma: lo hace ECO (Nova no hace la pose de disparo)
    if (this.power === 2 && c.runPressed && !this.autoWalk && !this.ducking) this.scene.spawnPlasma(this);

    // --- Mover y colisionar
    const hit = this.scene.world.move(b, dt, PHYS.cornerCorrection);
    if (hit) this.scene.bumpTile(hit.tx, hit.ty, this.big);

    // Cristal de rebote: al apoyarse encima sale lanzada (más alto si mantiene el salto)
    if (b.onGround && this.scene.world.tileUnderFeet(b, T.Bounce)) {
      const held = jumpDown;
      b.vy = -(held ? REBOTE.cristalMantenido : REBOTE.cristal);
      b.onGround = false;
      this.jumpHeld = held;
      this.coyote = 0; this.jumpBuf = 0;
      [this.sx, this.sy] = ANIM.squashSalto;
      this.takeoffT = ANIM.despegue;
      this.stompCombo = 0;
      this.scene.crystalBounce(this.cx, this.bottom);
    }

    if (b.onGround) {
      this.stompCombo = 0;
      if (!this.wasGround) { [this.sx, this.sy] = ANIM.squashAterrizaje; this.landT = ANIM.aterrizaje; this.scene.dust(this.cx, this.bottom); }
    }
    this.wasGround = b.onGround;

    if (b.y > this.scene.world.pixelH + 40) this.die();

    this.animate(dt);
  }

  private animate(dt: number) {
    const b = this.body;
    if (this.takeoffT > 0) this.takeoffT -= dt;
    if (this.landT > 0) this.landT -= dt;
    if (this.shootT > 0) this.shootT -= dt;
    const speed = Math.abs(b.vx);
    let pose: string;
    if (this.ducking) pose = 'duck';
    else if (!b.onGround) {
      if (this.takeoffT > 0) pose = 'takeoff';
      else if (this.shootT > 0) pose = 'shoot';
      else pose = b.vy < 40 ? 'jump' : 'fall';
    }
    else if (this.skidding) pose = 'skid';
    else if (this.landT > 0 && speed < PHYS.walkMax * 0.6) pose = 'land';
    else if (this.shootT > 0) pose = 'shoot';
    else if (speed > PHYS.walkMax * ANIM.umbralCorrer) {
      // correr: ciclo de 6 frames, más rápido cuanto mayor la velocidad
      this.animT += dt * (ANIM.correrFps[0] + speed / ANIM.correrFps[1]);
      pose = `run${Math.floor(this.animT) % 6}`;
    } else if (speed > 8) {
      // caminar: ciclo de 4 frames
      this.animT += dt * (ANIM.caminarFps[0] + speed / ANIM.caminarFps[1]);
      pose = `walk${Math.floor(this.animT) % 4}`;
    } else {
      // reposo: respira cada ANIM.respiracion segundos
      this.animT = 0;
      this.idleT += dt;
      pose = Math.floor(this.idleT / ANIM.respiracion) % 2 ? 'idle2' : 'idle';
    }
    this.sprite.setTexture(this.texKey(pose));
    this.sprite.setFlipX(this.facing < 0);
    this.sprite.setVisible(this.invuln <= 0 || Math.floor(this.invuln * 18) % 2 === 0);
    // Squash & stretch vuelve suavemente a 1
    const k = 1 - Math.exp(-dt * ANIM.squashRetorno);
    this.sx += (1 - this.sx) * k; this.sy += (1 - this.sy) * k;
    this.syncSprite();
  }

  syncSprite() {
    this.sprite.setPosition(this.cx, this.bottom + (this.ducking ? 0 : 0));
    this.sprite.setScale(this.sx, this.sy);
  }

  private updateDead(dt: number) {
    this.deadT += dt;
    if (this.deadT > 0.45) {
      if (!this.launched) { this.launched = true; this.body.vy = -720; }
      this.body.vy += PHYS.gravityFall * 0.6 * dt;
      this.body.y += this.body.vy * dt;
    }
    this.sprite.setVisible(true);
    this.sprite.setPosition(this.cx, this.bottom);
  }
}
