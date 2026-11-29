import Phaser from 'phaser';
import { PHYS, PLAYER, ANIM, TILE } from '../config';
import { Body, makeBody, isSolid, isOneWay } from '../physics/TileWorld';
import { HUD_EV } from '../scenes/game/HudOverlay';
import { stepMotor } from '../physics/Mechanics';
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
  // estado del movimiento (ver physics/Mechanics.ts → stepMotor)
  coyote = 0;
  jumpBuf = 0;
  jumpHeld = false;
  jumpCut = false;
  /** Disparo pulsado que espera hueco (s restantes). */
  private shootBuf = 0;
  private static readonly SHOOT_BUFFER = 0.1;
  /** Tiempo hasta el siguiente disparo de la ráfaga (ECO ×3). */
  private rapidT = 0;
  /** Dentro del agua / de la arena movediza (para la animación y los efectos). */
  inWater = false;
  inSand = false;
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
  /** Sombra en el suelo bajo Nova mientras está en el aire (ayuda a calcular dónde aterriza). */
  private shadow: Phaser.GameObjects.Image;

  constructor(private scene: GameScene, x: number, footY: number, power: Power) {
    this.power = power;
    const h = power ? PLAYER.bigH : PLAYER.smallH;
    const w = power ? PLAYER.bigW : PLAYER.smallW;
    this.body = makeBody(x - w / 2, footY - h, w, h);
    this.body.revealsHidden = true;
    this.sprite = scene.add.sprite(x, footY, this.texKey('idle')).setOrigin(0.5, 1).setDepth(20);
    if (!scene.textures.exists('nova-shadow')) {
      // elipse suave: varias capas concéntricas, más opacas en el centro
      const g = scene.make.graphics({}, false);
      for (let i = 0; i < 6; i++) { g.fillStyle(0x07061a, 0.24); g.fillEllipse(24, 6, 48 - i * 7, 12 - i * 1.6); }
      g.generateTexture('nova-shadow', 48, 12); g.destroy();
    }
    this.shadow = scene.add.image(x, footY, 'nova-shadow').setDepth(11).setVisible(false);
  }

  /** Distancia máxima (tiles) a la que se busca suelo para la sombra. */
  private static readonly SHADOW_RANGE = 8;

  /** Coloca la sombra sobre el primer suelo bajo los pies; más pequeña y tenue cuanto más alto está Nova. */
  private updateShadow() {
    const b = this.body, sh = this.shadow;
    const show = !b.onGround && !this.dead && !this.grabbed && !this.inWater && this.sprite.visible && this.transformT <= 0;
    if (!show) { sh.setVisible(false); return; }
    const w = this.scene.world, feet = b.y + b.h;
    const tx = Math.floor(this.cx / TILE);
    const ty0 = Math.max(0, Math.floor(feet / TILE));
    let gy = -1;
    for (let ty = ty0; ty < Math.min(w.rows, ty0 + Player.SHADOW_RANGE); ty++) {
      const t = w.get(tx, ty);
      if (isSolid(t) || (isOneWay(t) && ty * TILE >= feet - 0.5)) { gy = ty * TILE; break; }
    }
    if (gy < 0) { sh.setVisible(false); return; }
    const k = Phaser.Math.Clamp(1 - (gy - feet) / (TILE * Player.SHADOW_RANGE), 0, 1);   // 1 = a ras de suelo
    sh.setVisible(true).setPosition(this.cx, gy - 1).setAlpha(0.4 + 0.5 * k).setScale((0.5 + 0.5 * k) * b.w / 26);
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
    this.scene.events.emit(HUD_EV.power);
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
      const from = this.power;
      this.setPower((this.power - 1) as Power);
      this.invuln = PLAYER.invulnTime;
      Sfx.hit();
      if (from === 1) Sfx.loseSuit(); else Sfx.loseEco();
      shake(this.scene.cameras.main, 160, 0.006);
      this.scene.onPlayerHurt(from);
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
    Sfx.hit();
    Sfx.die();
    this.scene.onPlayerDie();
  }

  bounce(held: boolean) {
    this.body.vy = -(held ? PHYS.stompBounceHeld : PHYS.stompBounce);
    this.jumpHeld = held;
    this.jumpCut = false;   // el rebote del pisotón no se recorta al soltar
    this.jumpBuf = 0;       // un salto pulsado justo antes ya se gastó en este rebote
    this.coyote = 0;
  }

  update(dt: number, c: Controls) {
    const b = this.body;
    if (this.dead) { this.updateDead(dt); return; }
    if (this.grabbed) return;
    if (this.transformT > 0) {
      this.transformT -= dt;
      // el mundo está congelado, pero un salto pulsado ahora queda en el buffer (dura PHYS.jumpBuffer):
      // si se pulsó en los últimos 0,12 s del congelado, Nova salta en cuanto termina
      this.jumpBuf = c.jumpPressed ? PHYS.jumpBuffer : Math.max(0, this.jumpBuf - dt);
      this.needsRender = true;   // el parpadeo de la transformación se dibuja en render()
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

    // --- Disparo de plasma: lo hace ECO (Nova no hace la pose de disparo).
    // Buffer de disparo: si ya hay el máximo de disparos en pantalla, la pulsación espera SHOOT_BUFFER s
    // y sale en cuanto se libera un hueco (no se pierde).
    // ECO ×3: manteniendo X dispara en ráfaga (un disparo cada ecoRapidInterval s)
    if (this.rapidT > 0) this.rapidT -= dt;
    const rapid = this.scene.ecoRapidInterval;
    if (c.shootPressed && !this.autoWalk) this.shootBuf = Player.SHOOT_BUFFER;
    else if (rapid > 0 && c.shootHeld && this.rapidT <= 0 && !this.autoWalk) this.shootBuf = Player.SHOOT_BUFFER;
    if (this.shootBuf > 0) {
      this.shootBuf -= dt;
      if (this.power === 2 && !this.ducking && !this.autoWalk && this.scene.spawnPlasma(this)) {
        this.shootBuf = 0;
        this.rapidT = rapid;
      }
    }

    // --- Movimiento, salto, gravedad, colisión y mecánicas del mundo (compartido con el bot de pruebas)
    const ev = stepMotor(this.scene.world, this, { dir, run: running, jumpPressed, jumpDown }, dt, this.scene.mechEnv);
    this.inWater = ev.inWater; this.inSand = ev.inSand;
    this.skidding = ev.skid;
    if (ev.skid && Math.random() < 0.4) this.scene.dust(this.cx, this.bottom);
    if (dir !== 0 && (b.onGround || Math.sign(b.vx) === dir || Math.abs(b.vx) < 20)) this.facing = dir;
    if (ev.jumped) {
      [this.sx, this.sy] = ANIM.squashSalto;
      this.takeoffT = ANIM.despegue;
      Sfx.jump();
      this.scene.stats.jumps++;
    }
    if (ev.stroke) this.scene.swimStroke(this.cx, this.body.y);
    if (ev.ceil) this.scene.bumpTile(ev.ceil.tx, ev.ceil.ty, this.big);
    if (ev.bounced || ev.geyser) {
      [this.sx, this.sy] = ANIM.squashSalto;
      this.takeoffT = ANIM.despegue;
      this.stompCombo = 0;
      if (ev.bounced) this.scene.crystalBounce(this.cx, this.bottom);
      else this.scene.geyserLaunch(this.cx, this.bottom);
    }
    if (ev.died) { this.die(); return; }

    if (b.onGround) {
      this.stompCombo = 0;
      if (!this.wasGround) { [this.sx, this.sy] = ANIM.squashAterrizaje; this.landT = ANIM.aterrizaje; this.scene.dust(this.cx, this.bottom); }
    }
    this.wasGround = b.onGround;

    if (b.y > this.scene.world.pixelH + 40) this.die();

    // temporizadores de pose: avanzan en cada paso de física (igual que antes); el dibujo, una vez por frame
    if (this.takeoffT > 0) this.takeoffT -= dt;
    if (this.landT > 0) this.landT -= dt;
    if (this.shootT > 0) this.shootT -= dt;
    this.animDt += dt;
    this.needsRender = true;
  }

  /** Tiempo simulado desde el último dibujo y si hay algo nuevo que dibujar. */
  private animDt = 0;
  private needsRender = false;

  /**
   * Aplica al sprite el estado de este frame (textura, giro, escala, posición y sombra). La física se
   * divide en varios pasos por frame; cambiar el sprite en cada paso sería trabajo repetido que no se ve.
   * La posición no necesita interpolarse: los pasos reparten el frame entero (h = dt / n), así que al
   * dibujar el estado coincide exactamente con el instante del frame.
   */
  render() {
    if (!this.needsRender) return;
    this.needsRender = false;
    const dt = this.animDt;
    this.animDt = 0;
    if (this.dead || this.grabbed) return;   // la muerte y el Garfio mueven el sprite por su cuenta
    if (this.transformT > 0) {
      this.sprite.setTexture(this.texKey(this.ducking ? 'duck' : this.body.onGround ? 'idle' : 'jump'));
      this.syncSprite();
      return;
    }
    this.animate(dt);
  }

  private animate(dt: number) {
    const b = this.body;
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
    this.updateShadow();
  }

  private updateDead(dt: number) {
    this.deadT += dt;
    this.shadow.setVisible(false);
    // instante congelado con un temblor, luego sale despedida girando y cae fuera de la pantalla
    let jx = 0;
    if (this.deadT <= 0.45) jx = Math.sin(this.deadT * 90) * 2 * (1 - this.deadT / 0.45);
    else {
      if (!this.launched) { this.launched = true; this.body.vy = -720; }
      this.body.vy += PHYS.gravityFall * 0.6 * dt;
      this.body.y += this.body.vy * dt;
      this.sprite.setAngle(this.sprite.angle + dt * 260 * (this.facing || 1));
    }
    this.sprite.setVisible(true);
    this.sprite.setOrigin(0.5, 0.6);
    this.sprite.setPosition(this.cx + jx, this.bottom - this.body.h * 0.4);
  }
}
