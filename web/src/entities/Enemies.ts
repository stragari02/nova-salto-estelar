import Phaser from 'phaser';
import { TILE, PHYS } from '../config';
import { Body, makeBody, isBumpable } from '../physics/TileWorld';
import { Sfx } from '../audio/Sfx';
import { ENEMY_CANVAS } from '../art/EnemySprites';
import type { GameScene } from '../scenes/GameScene';
import type { Player } from './Player';

// Enemigos robot (diseño en arte/enemigos). Los sprites miran a la DERECHA: se voltean con flipX si dir < 0.

const ENEMY_GRAVITY = 2000;

export abstract class Enemy {
  body: Body;
  sprite: Phaser.GameObjects.Sprite;
  dir = -1;
  active = false;
  removed = false;
  /** Cayendo boca abajo tras ser derrotado */
  dying = false;
  animT = 0;
  /** Puede ser derrotado pisándolo */
  stompable = true;
  /** Una cápsula en movimiento no se da la vuelta al chocar con otros enemigos */
  isMovingShell = false;
  /** No hace daño ni choca con otros (p.ej. ya destruido) */
  harmless = false;
  /** Voladores / nadadores: no se dan la vuelta al chocar con otros enemigos */
  noWalkerCollide = false;
  /** No se destruye (plasma, Cápsula y campo de fuerza no le hacen nada): trampas como la Prensa */
  indestructible = false;
  /** Desplazamiento visual vertical (oscilación al flotar) */
  protected yOff = 0;

  constructor(protected scene: GameScene, x: number, footY: number, w: number, h: number, key: string) {
    this.body = makeBody(x - w / 2, footY - h, w, h);
    this.sprite = scene.add.sprite(x, footY, key).setOrigin(0.5, 1).setDepth(15);
  }

  get cx() { return this.body.x + this.body.w / 2; }

  /** Movimiento básico: gravedad + avanzar + girar en paredes. */
  protected walk(dt: number, speed: number) {
    const b = this.body;
    b.vx = this.dir * speed;
    b.vy = Math.min(b.vy + ENEMY_GRAVITY * dt, PHYS.maxFall);
    this.scene.world.move(b, dt);
    if (b.hitLeft) this.dir = 1;
    else if (b.hitRight) this.dir = -1;
    if (b.y > this.scene.world.pixelH + 64) this.remove();
  }

  /** Cambia el tamaño de la caja de colisión manteniendo los pies en el mismo sitio. */
  protected resize(w: number, h: number) {
    const foot = this.body.y + this.body.h, cx = this.cx;
    this.body.w = w; this.body.h = h;
    this.body.x = cx - w / 2; this.body.y = foot - h;
  }

  update(dt: number) {
    if (this.dying) {
      this.body.vy += ENEMY_GRAVITY * dt;
      this.body.x += this.body.vx * dt;
      this.body.y += this.body.vy * dt;
      this.sprite.setPosition(this.cx, this.body.y + this.body.h);
      if (this.body.y > this.scene.world.pixelH + 64) this.remove();
      return;
    }
    this.tick(dt);
    if (!this.removed) this.sprite.setPosition(this.cx, this.body.y + this.body.h + this.yOff);
  }

  protected abstract tick(dt: number): void;

  /** El jugador lo pisó. */
  abstract onStomp(p: Player): void;
  /** El jugador lo tocó sin pisarlo. */
  onTouch(p: Player) { p.hurt(); }

  /** Derrotado por cápsula, plasma o bloque golpeado desde abajo: cae dando la vuelta. */
  kill(fromX: number) {
    if (this.dying || this.removed) return;
    this.dying = true;
    this.body.vy = -380;
    this.body.vx = this.cx >= fromX ? 90 : -90;
    this.sprite.setFlipY(true);
    this.sprite.setDepth(40);
    this.scene.stats.enemies++;
  }

  /**
   * Lo llama GameScene cuando el enemigo, ya quitado, sale de la lista de enemigos. Los proyectiles se
   * reutilizan y aquí vuelven a su reserva; el resto de enemigos no hace nada (su sprite se destruye en remove).
   */
  recycle(): void { /* no se reutiliza */ }

  /**
   * Quita al enemigo. El sprite se oculta ya y se destruye al terminar el frame, así cualquier
   * código que aún lo use en este mismo frame (p.ej. cambiar la textura) no falla.
   */
  remove() {
    if (this.removed) return;
    this.removed = true;
    this.sprite.setVisible(false);
    this.scene.events.once('postupdate', () => this.sprite.destroy());
  }
}

// ------------------------------------------------------------------ CHATARRÍN (antes: Espora)
type ChatState = 'patrol' | 'alert' | 'charge';

/**
 * Esfera flotante de un ojo. Patrulla despacio; al ver a Nova oscila arriba y abajo
 * un tiempo aleatorio y luego carga contra ella. Al pisarlo queda destruido.
 */
export class Chatarrin extends Enemy {
  private state: ChatState = 'patrol';
  private t = 0;
  private cool = 0;
  private deadT = -1;

  constructor(scene: GameScene, x: number, footY: number) {
    super(scene, x, footY, 26, 26, 'chatarrin-float0');
  }

  protected tick(dt: number) {
    if (this.deadT >= 0) {
      this.deadT += dt;
      this.walk(dt, 0);
      if (!this.removed && this.deadT > 0.7) this.remove();
      return;
    }
    const p = this.scene.player;
    const dx = p.cx - this.cx;
    const feetDy = Math.abs(p.bottom - (this.body.y + this.body.h));
    const seen = !p.dead && Math.abs(dx) < TILE * 6 && feetDy < TILE * 2.5;
    this.animT += dt;
    this.t -= dt;
    if (this.cool > 0) this.cool -= dt;

    switch (this.state) {
      case 'patrol':
        this.walk(dt, 45);
        if (this.removed) return; // cayó a un hueco: el sprite ya no existe
        this.yOff = Math.sin(this.animT * 4) * 1.5;
        this.sprite.setTexture(Math.floor(this.animT * 3) % 2 ? 'chatarrin-float1' : 'chatarrin-float0');
        if (seen && this.cool <= 0) { this.state = 'alert'; this.t = 0.5 + Math.random() * 1.1; this.dir = Math.sign(dx) || this.dir; }
        break;
      case 'alert':
        // oscila arriba y abajo de forma notable mientras decide cuándo cargar
        this.walk(dt, 0);
        if (this.removed) return;
        this.dir = Math.sign(dx) || this.dir;
        this.yOff = 0;
        this.sprite.setTexture(Math.floor(this.animT * 7) % 2 ? 'chatarrin-alert1' : 'chatarrin-alert0');
        if (this.t <= 0) { this.state = 'charge'; this.t = 0.9 + Math.random() * 0.5; }
        break;
      case 'charge': {
        const before = this.dir;
        this.walk(dt, 250);
        if (this.removed) return;
        this.yOff = 0;
        this.sprite.setTexture('chatarrin-charge');
        if (this.dir !== before || this.t <= 0) { this.state = 'patrol'; this.cool = 1 + Math.random() * 1.2; }
        break;
      }
    }
    if (!this.removed) this.sprite.setFlipX(this.dir < 0);
  }

  onStomp() {
    this.deadT = 0;
    this.harmless = true;
    this.stompable = false;
    this.yOff = 0;
    this.sprite.setTexture('chatarrin-dead');
    this.scene.stats.enemies++;
    this.scene.puff(this.cx, this.body.y + 6, 0xff5a1f);
    Sfx.stomp();
  }
  onTouch(p: Player) { if (!this.harmless) p.hurt(); }
  kill(fromX: number) { this.sprite.setTexture('chatarrin-dead'); super.kill(fromX); }
}

// ------------------------------------------------------------------ BLINDO araña / CÁPSULA / BLINDO JET (antes: Gremlin)
type BState = 'walk' | 'broken' | 'shell' | 'spin' | 'hang' | 'fall';

/**
 * Robot araña. Al pisarlo sus patas se destrozan y solo queda el caparazón (Cápsula),
 * que se patea y derriba a otros enemigos. La Cápsula ya no despierta.
 * Con `jet` es Blindo Jet: avanza a saltos; al pisarlo pierde los propulsores y queda como Blindo.
 */
export class Blindo extends Enemy {
  state: BState = 'walk';
  jet: boolean;
  private brokenT = 0;
  /** tiempo durante el cual la cápsula recién pateada no daña al jugador */
  kickGrace = 0;
  combo = 0;
  /** Blindo colgado: cable desde el techo (y del techo) */
  private cable: Phaser.GameObjects.Graphics | null = null;
  private ceilY = 0;

  constructor(scene: GameScene, x: number, footY: number, jet = false, hangFromY?: number) {
    super(scene, x, footY, 24, jet ? 30 : 20, jet ? 'jet-0' : 'blindo-walk0');
    this.jet = jet;
    if (hangFromY !== undefined) {
      // BLINDO COLGADO: patas replegadas, colgado de un cable magnético; cae cuando Nova pasa debajo
      this.state = 'hang';
      this.ceilY = hangFromY;
      this.sprite.setTexture('blindo-tucked');
      this.cable = scene.add.graphics().setDepth(14);
    }
  }

  protected tick(dt: number) {
    const b = this.body;
    if (this.kickGrace > 0) this.kickGrace -= dt;
    this.animT += dt;
    switch (this.state) {
      case 'hang': {
        const p = this.scene.player;
        const g = this.cable!;
        g.clear(); g.lineStyle(4, 0x0a0b18, 1); g.lineBetween(this.cx, this.ceilY, this.cx, b.y + 2);
        g.lineStyle(2, 0x7880aa, 1); g.lineBetween(this.cx, this.ceilY, this.cx, b.y + 2);
        g.fillStyle(0x8f63ff, 1); g.fillRoundedRect(this.cx - 6, this.ceilY, 12, 6, 2);
        if (!p.dead && Math.abs(p.cx - this.cx) < TILE * 1.6 && p.body.y > b.y) { this.state = 'fall'; g.clear(); this.cable!.destroy(); this.cable = null; Sfx.kick(); }
        break;
      }
      case 'fall':
        this.walk(dt, 0);
        if (this.removed) return;
        if (b.onGround) { this.state = 'walk'; this.dir = this.scene.player.cx >= this.cx ? 1 : -1; this.scene.dust(this.cx, b.y + b.h); this.scene.dust(this.cx - 8, b.y + b.h); }
        break;
      case 'walk':
        if (this.jet && b.onGround) b.vy = -520;
        this.walk(dt, this.jet ? 60 : 50);
        if (this.removed) return;
        if (this.jet) this.sprite.setTexture(b.vy < 0 ? 'jet-0' : `jet-${Math.floor(this.animT * 8) % 2}`);
        else this.sprite.setTexture(`blindo-walk${Math.floor(this.animT * 7) % 2}`);
        this.sprite.setFlipX(this.dir < 0);
        break;
      case 'broken':
        this.walk(dt, 0);
        if (this.removed) return;
        this.brokenT += dt;
        if (this.brokenT > 0.3) this.toShell();
        break;
      case 'shell':
        this.walk(dt, 0);
        break;
      case 'spin': {
        const prevDir = this.dir;
        this.walk(dt, 495);   // más rápida que Nova a toda velocidad (460): no la alcanza su propia cápsula
        if (this.removed) return;
        if (this.dir !== prevDir) {
          // rebota en la pared: si es un bloque, lo golpea
          const tx = Math.floor((prevDir > 0 ? b.x + b.w + 2 : b.x - 2) / TILE);
          const ty = Math.floor((b.y + b.h / 2) / TILE);
          if (isBumpable(this.scene.world.get(tx, ty)) && this.scene.isOnScreen(b.x)) this.scene.bumpTile(tx, ty, true);
          Sfx.bump();
        }
        this.sprite.setTexture(`capsula-${Math.floor(this.animT * 16) % 4}`);
        this.sprite.setFlipX(this.dir < 0);
        break;
      }
    }
  }

  private toShell() {
    this.state = 'shell';
    this.isMovingShell = false;
    this.resize(24, 18);
    this.sprite.setTexture('capsula-0');
  }

  kick(fromX: number) {
    this.state = 'spin';
    this.isMovingShell = true;
    this.dir = this.cx >= fromX ? 1 : -1;
    this.kickGrace = 0.2;
    this.combo = 0;
    Sfx.kick();
  }

  onStomp(p: Player) {
    Sfx.stomp();
    if (this.state === 'hang' || this.state === 'fall') { this.cable?.destroy(); this.cable = null; this.state = 'walk'; }
    if (this.jet) {
      // pierde los propulsores: pasa a ser un Blindo araña normal
      this.jet = false;
      this.body.vy = 0;
      this.resize(24, 20);
      this.scene.puff(this.cx, this.body.y, 0xff2f6d);
      return;
    }
    if (this.state === 'walk') {
      // las patas se destrozan: solo queda el caparazón
      this.state = 'broken';
      this.brokenT = 0;
      this.sprite.setTexture('blindo-broken');
      this.scene.legBurst(this.cx, this.body.y + this.body.h / 2);
      this.scene.stats.enemies++;
      return;
    }
    if (this.state === 'spin') { this.toShell(); return; }
    if (this.state === 'shell') this.kick(p.cx);
  }

  onTouch(p: Player) {
    if (this.state === 'broken') return;
    if (this.state === 'shell') { this.kick(p.cx); return; }
    if (this.state === 'spin' && this.kickGrace > 0) return;
    p.hurt();
  }

  remove() { this.cable?.destroy(); this.cable = null; super.remove(); }

  kill(fromX: number) {
    this.cable?.destroy(); this.cable = null;
    if (this.state === 'walk' && !this.jet) this.sprite.setTexture('capsula-0');
    super.kill(fromX);
  }
}

// ------------------------------------------------------------------ GARFIO (antes: Planta voraz)
type GPhase = 'hidden' | 'up' | 'out' | 'down' | 'grab' | 'dead';

/**
 * Brazo mecánico con pinza que sale del tubo. No sale si Nova está junto al tubo.
 * Si alcanza a Nova la atrapa, la levanta un instante y la suelta herida.
 */
export class Garfio extends Enemy {
  private baseY: number; // borde superior del tubo
  private phase: GPhase = 'hidden';
  private t = 1;
  private rise = 0; // 0 escondido, 1 fuera
  private victim: Player | null = null;
  private readonly reach = 44; // alto de la caja de colisión con el brazo fuera

  constructor(scene: GameScene, pipeCenterX: number, pipeTopY: number) {
    super(scene, pipeCenterX, pipeTopY, 20, 1, 'garfio-open0');
    this.baseY = pipeTopY;
    this.stompable = false;
    this.sprite.setDepth(5); // detrás de los tiles: el tubo lo tapa
  }

  get exposed() { return this.rise > 0.2 && this.phase !== 'dead'; }

  protected tick(dt: number) {
    this.t -= dt;
    this.animT += dt;
    const p = this.scene.player;
    const near = Math.abs(p.cx - this.cx) < TILE * 1.6;
    switch (this.phase) {
      case 'hidden': if (this.t <= 0 && !near) this.phase = 'up'; break;
      case 'up': this.rise = Math.min(1, this.rise + dt * 1.7); if (this.rise >= 1) { this.phase = 'out'; this.t = 1.5; } break;
      case 'out': if (this.t <= 0) this.phase = 'down'; break;
      case 'down': this.rise = Math.max(0, this.rise - dt * 1.7); if (this.rise <= 0) { this.phase = 'hidden'; this.t = 1.6; } break;
      case 'grab':
        if (this.t <= 0) this.release();
        break;
      case 'dead':
        this.rise = Math.max(0, this.rise - dt * 1.2);
        if (this.t <= 0) this.remove();
        return;
    }
    // textura: abre y balancea la pinza; se cierra al final de la fase "fuera"
    let tex = Math.floor(this.animT * 4) % 2 ? 'garfio-open1' : 'garfio-open0';
    if (this.phase === 'out' && this.t < 0.45) tex = 'garfio-closed';
    if (this.phase === 'grab') tex = 'garfio-grab';
    this.sprite.setTexture(tex);
    this.body.h = Math.max(1, this.reach * this.rise);
    this.body.y = this.baseY - this.body.h;
  }

  update(dt: number) {
    if (this.removed) return;
    this.tick(dt);
    if (this.removed) return;
    const h = ENEMY_CANVAS.garfio?.h ?? 80;
    this.sprite.setPosition(this.cx, this.baseY + (h - 4) * (1 - this.rise));
  }

  onStomp(p: Player) { this.onTouch(p); }

  onTouch(p: Player) {
    if (!this.exposed || this.phase === 'grab') return;
    if (p.canBeGrabbed()) {
      // ¡la atrapa!
      this.phase = 'grab';
      this.t = 0.75;
      this.rise = 1;
      this.victim = p;
      p.grab();
      Sfx.kick();
    } else {
      p.hurt();
    }
  }

  private release() {
    const p = this.victim;
    this.victim = null;
    this.phase = 'down';
    if (p) p.releaseFromGrab(this.cx, this.baseY - this.reach);
  }

  kill(fromX: number) {
    if (!this.exposed) return;
    if (this.victim) this.release();
    void fromX;
    this.phase = 'dead';
    this.t = 0.7;
    this.harmless = true;
    this.sprite.setTexture('garfio-dead');
    this.scene.stats.enemies++;
    this.scene.puff(this.cx, this.body.y + 10, 0xff2f6d);
  }
}

// ------------------------------------------------------------------ BÓLIDO (dron bala, nuevo)
/**
 * Dron que vuela sin gravedad y atraviesa los bloques. Corrige el rumbo poco a poco
 * hacia Nova (sin dar media vuelta). Se puede pisar.
 */
export class Bolido extends Enemy {
  private angle: number;
  private readonly heading: number;
  private life = 14;
  private readonly speed = 150;

  constructor(scene: GameScene, x: number, footY: number, dir = -1) {
    super(scene, x, footY, 30, 22, 'bolido-0');
    this.dir = dir;
    this.heading = dir < 0 ? Math.PI : 0;
    this.angle = this.heading;
    this.sprite.setOrigin(0.5, 0.75);
  }

  protected tick(dt: number) {
    const p = this.scene.player;
    this.life -= dt;
    this.animT += dt;
    if (!p.dead) {
      // girar hacia Nova con una velocidad angular limitada, sin pasar de ±55° del rumbo inicial
      const want = Math.atan2(p.body.y + p.body.h / 2 - (this.body.y + this.body.h / 2), p.cx - this.cx);
      let d = Phaser.Math.Angle.Wrap(want - this.angle);
      d = Phaser.Math.Clamp(d, -1.1 * dt, 1.1 * dt);
      const off = Phaser.Math.Clamp(Phaser.Math.Angle.Wrap(this.angle + d - this.heading), -0.95, 0.95);
      this.angle = this.heading + off;
    }
    this.body.vx = Math.cos(this.angle) * this.speed;
    this.body.vy = Math.sin(this.angle) * this.speed;
    this.body.x += this.body.vx * dt;
    this.body.y += this.body.vy * dt;
    this.sprite.setTexture(Math.floor(this.animT * 10) % 2 ? 'bolido-1' : 'bolido-0');
    const left = this.body.vx < 0;
    this.sprite.setFlipX(left);
    this.sprite.setRotation(left ? this.angle - Math.PI : this.angle);
    if (this.life <= 0 || !this.scene.isOnScreen(this.body.x, 400)) this.remove();
  }

  update(dt: number) {
    if (this.dying) { this.sprite.setRotation(0); super.update(dt); return; }
    this.tick(dt);
    if (!this.removed) this.sprite.setPosition(this.cx, this.body.y + this.body.h);
  }

  onStomp() {
    Sfx.stomp();
    this.sprite.setTexture('bolido-dead');
    this.kill(this.cx);
    this.body.vy = 0;
  }

  kill(fromX: number) { this.sprite.setTexture('bolido-dead'); super.kill(fromX); }
}
