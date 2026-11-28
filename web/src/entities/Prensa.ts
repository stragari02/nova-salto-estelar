// PRENSA METEORO (trampa de fortaleza, arte/trampas): bloque de 2×2 tiles que cuelga del techo.
// Si Nova pasa por debajo abre los ojos, tiembla y cae a plomo; espera abajo y sube despacio.
// Hace daño solo al caer encima de Nova; el resto del tiempo es un bloque: se puede subir encima.
import { TILE } from '../config';
import { isSolid } from '../physics/TileWorld';
import { TRAP } from '../physics/Traps';
import { Sfx } from '../audio/Sfx';
import { shake } from '../data/settings';
import { Enemy } from './Enemies';
import type { GameScene } from '../scenes/GameScene';
import type { Player } from './Player';

type PState = 'espera' | 'aviso' | 'cae' | 'golpe' | 'sube';
const SIZE = TILE * 2;

export class Prensa extends Enemy {
  private st: PState = 'espera';
  private t = 0;
  private readonly restY: number;
  private readonly floorY: number;

  constructor(scene: GameScene, tx: number, ty: number) {
    super(scene, tx * TILE + TILE, ty * TILE + SIZE, SIZE, SIZE, 'prensa-espera');
    this.stompable = false;
    this.indestructible = true;
    this.noWalkerCollide = true;
    this.sprite.setOrigin(0.5, 100 / 112).setDepth(12);
    this.restY = this.body.y;
    // suelo: el primer tile sólido por debajo en cualquiera de sus dos columnas
    const w = scene.world;
    let fy = w.rows;
    for (const cx of [tx, tx + 1]) for (let y = ty + 2; y < w.rows; y++) if (isSolid(w.get(cx, y))) { fy = Math.min(fy, y); break; }
    this.floorY = fy * TILE;
  }

  update(dt: number) {
    if (this.removed) return;
    this.tick(dt);
    this.sprite.setPosition(this.cx + (this.st === 'aviso' ? Math.sin(this.t * 90) * 1.5 : 0), this.body.y + this.body.h);
  }

  protected tick(dt: number) {
    const P = TRAP.prensa, b = this.body, p = this.scene.player;
    this.t += dt;
    switch (this.st) {
      case 'espera': {
        const under = !p.dead && p.body.x + p.body.w > b.x - P.alcance && p.body.x < b.x + b.w + P.alcance && p.body.y > b.y + b.h - 4;
        if (under && this.t > 0.4) this.go('aviso');
        break;
      }
      case 'aviso': if (this.t >= P.aviso) this.go('cae'); break;
      case 'cae':
        b.y += P.caida * dt;
        if (b.y + b.h >= this.floorY) {
          b.y = this.floorY - b.h;
          this.go('golpe');
          Sfx.breakBrick();
          shake(this.scene.cameras.main, 160, 0.006);
          this.scene.dust(this.cx - 24, this.floorY); this.scene.dust(this.cx + 24, this.floorY); this.scene.dust(this.cx, this.floorY);
        }
        break;
      case 'golpe': if (this.t >= P.espera) this.go('sube'); break;
      case 'sube':
        b.y = Math.max(this.restY, b.y - P.subida * dt);
        if (b.y <= this.restY) this.go('espera');
        break;
    }
  }

  private go(s: PState) {
    this.st = s; this.t = 0;
    this.sprite.setTexture(`prensa-${s === 'sube' ? 'espera' : s}`);
  }

  /** Choque con Nova (lo llama GameScene en lugar del pisotón normal). */
  collide(p: Player, prevBottom: number) {
    const b = this.body, pb = p.body;
    if (pb.x + pb.w <= b.x || pb.x >= b.x + b.w || pb.y + pb.h <= b.y || pb.y >= b.y + b.h) return;
    // cayendo sobre Nova: la aplasta
    if (this.st === 'cae' && pb.y > b.y + b.h * 0.4) {
      p.hurt();
      if (!p.dead) { pb.x = p.cx < this.cx ? b.x - pb.w : b.x + b.w; pb.vx = 0; }
      return;
    }
    // desde arriba: se sube encima (y sube con ella)
    if (prevBottom <= b.y + 8 && pb.vy >= -60) {
      // si al subir la llevaría contra el techo, la empuja fuera del bloque (cae por un lado)
      if (this.scene.world.overlapsSolid(pb.x, b.y - pb.h, pb.w, pb.h)) {
        pb.x = p.cx < this.cx ? b.x - pb.w - 1 : b.x + b.w + 1; pb.vx = 0;
        return;
      }
      pb.y = b.y - pb.h; pb.vy = Math.min(pb.vy, 0); pb.onGround = true;
      // apoyo continuo: en el siguiente paso TileWorld.move mantiene onGround sin oscilar (ver Body.supportY)
      pb.supportY = b.y;
      return;
    }
    // por los lados: no se atraviesa
    if (p.cx < this.cx) { pb.x = b.x - pb.w; } else { pb.x = b.x + b.w; }
    pb.vx = 0;
  }

  onStomp(_p: Player) { /* ver collide */ }
  onTouch(_p: Player) { /* ver collide */ }
  kill(_fromX: number) { /* indestructible */ }
}
