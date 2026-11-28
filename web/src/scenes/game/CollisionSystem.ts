// Colisiones entre entidades de un nivel (extraído de GameScene):
//  · Nova contra enemigos (pisotón, coraza del jefe, Prensa, daño) y contra la burbuja del campo de fuerza
//  · corazas en movimiento, plasma y enemigos que se chocan entre sí
// No asigna memoria por paso: la lista de «caminantes» se reutiliza.
import { SCORES } from '../../config';
import { overlap } from '../../physics/TileWorld';
import { Sfx } from '../../audio/Sfx';
import { Enemy, Blindo, Garfio, Bolido } from '../../entities/Enemies';
import { Lagarton, Projectile } from '../../entities/NewEnemies';
import { Prensa } from '../../entities/Prensa';
import { Boss } from '../../entities/Boss';
import type { GameScene } from '../GameScene';

/** Radio de la burbuja del campo de fuerza (px). */
export const SHIELD_R = 40;
/** Instante congelado al pisar a un enemigo (s): da contundencia al golpe. */
const STOMP_STOP = 0.045;
/** Parte superior del enemigo (fracción de su altura) donde una caída cuenta como pisotón. */
const STOMP_WINDOW = 0.6;
/**
 * Hitbox justa: el contacto con un enemigo (daño, ser atrapada, patear una cápsula) exige que Nova se
 * meta al menos estos px en su cuerpo por cada lado. El pisotón sigue usando la caja completa.
 */
const TOUCH_MARGIN = 3.5;

/** ¿Se solapan las cajas, quitando a la primera un margen m por cada lado? */
function overlapInset(a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }, m: number) {
  return a.x + m < b.x + b.w && a.x + a.w - m > b.x && a.y + m < b.y + b.h && a.y + a.h - m > b.y;
}

export class CollisionSystem {
  /** Enemigos que caminan y se dan la vuelta al chocar entre sí (se rellena en cada paso, sin crear arrays). */
  private readonly walkers: Enemy[] = [];

  constructor(private readonly scene: GameScene) {}

  /**
   * Nova contra los enemigos. Devuelve false si Nova murió en el choque (el resto del paso no sigue).
   * prevBottom = pies de Nova antes de moverse en este sub-paso (para saber si cae desde arriba).
   */
  player(prevBottom: number): boolean {
    const s = this.scene, p = s.player, pb = p.body;
    // el apoyo sobre la Prensa solo dura mientras ella lo confirme en este paso
    pb.supportY = undefined;
    for (const e of s.enemies) {
      if (!e.active || e.dying || e.removed) continue;
      if (e instanceof Prensa) { if (!p.grabbed) e.collide(p, prevBottom); continue; }
      if (e.harmless || p.grabbed) continue;
      if (!overlap(pb, e.body)) continue;
      // Pisotón: bajando y con los pies en el 60 % superior del enemigo (o viniendo de encima de él).
      // Tiene prioridad sobre el daño por contacto: caer en diagonal sobre la cabeza aplasta, no hiere.
      const fromAbove = pb.vy > 0 && (prevBottom <= e.body.y + 12 || p.bottom < e.body.y + e.body.h * STOMP_WINDOW);
      // rebote alto si se mantiene el salto o se pulsó justo antes de pisar (buffer de salto)
      const high = s.controls.jump || p.jumpBuf > 0;
      if (fromAbove && e instanceof Boss && e.armored && !e.defeated) {
        // coraza (el Tanque con la escotilla cerrada): rebota sin hacerle nada
        e.onStomp(p); p.bounce(high); pb.y = Math.min(pb.y, e.body.y - pb.h);
        s.hitStop(STOMP_STOP * 0.6);
      } else if (fromAbove && e.stompable) {
        e.onStomp(p);
        p.bounce(high);
        const n = Math.min(p.stompCombo++, SCORES.stomp.length - 1);
        s.addScore(SCORES.stomp[n], e.cx, e.body.y);
        if (n === SCORES.stomp.length - 1) s.addLife();
        s.puff(e.cx, e.body.y, 0xfff6a0);
        s.hitStop(STOMP_STOP);
      } else if (overlapInset(pb, e.body, TOUCH_MARGIN)) {
        // contacto lateral o desde abajo: solo cuenta si los cuerpos se solapan de verdad (no al rozar el borde)
        e.onTouch(p);
      }
      if (p.dead) return false;
    }
    return true;
  }

  /** Campo de fuerza activo: destruye a los enemigos que tocan la burbuja (a los jefes solo los empuja). */
  shield() {
    const s = this.scene, p = s.player, pb = p.body, pcy = pb.y + pb.h / 2;
    for (const e of s.enemies) {
      if (!e.active || e.dying || e.removed || e.harmless || e.indestructible) continue;
      if (e instanceof Garfio && !e.exposed) continue;
      const dx = e.cx - p.cx, dy = e.body.y + e.body.h / 2 - pcy;
      if (Math.hypot(dx, dy) < SHIELD_R + Math.min(e.body.w, e.body.h) / 2) {
        // Jefes: el campo solo protege a Nova (no les quita vida); el jefe rebota hacia atrás
        if (e instanceof Boss) { e.knock(Math.sign(dx || 1)); continue; }
        e.kill(p.cx);
        s.addScore(200, e.cx, e.body.y);
        s.fx.spark.setParticleTint(0x2fa8ff); s.fx.spark.explode(12, e.cx, e.body.y + e.body.h / 2);
        Sfx.kick();
      }
    }
  }

  /** Corazas en movimiento, enemigos que se chocan entre sí y plasma contra enemigos. */
  entities() {
    const s = this.scene, enemies = s.enemies;

    // Corazas en movimiento vs enemigos
    for (const sh of enemies) {
      if (!(sh instanceof Blindo) || !sh.isMovingShell || sh.dying) continue;
      for (const e of enemies) {
        if (e === sh || e.dying || e.removed || !e.active || e.indestructible) continue;
        if (!overlap(sh.body, e.body)) continue;
        if (e instanceof Garfio && !e.exposed) continue;
        // el escudo del Lagartón para la cápsula: rebota
        if (e instanceof Lagarton && e.blocks(sh.cx)) { sh.dir = -sh.dir; sh.body.x += sh.dir * 6; Sfx.bump(); continue; }
        e.kill(sh.cx);
        const n = Math.min(sh.combo++, SCORES.stomp.length - 1);
        s.addScore(SCORES.stomp[n] + SCORES.shellKill - 100, e.cx, e.body.y);
        s.puff(e.cx, e.body.y + 10);
        Sfx.kick();
        if (e instanceof Blindo && e.isMovingShell) sh.kill(e.cx);
      }
    }

    // Enemigos que se chocan entre sí: se dan la vuelta.
    // Barrido por X (sweep and prune): se ordenan por su borde izquierdo y cada uno solo se compara con
    // los siguientes mientras se solapen en X (en vez de todos contra todos). Solo hay unos pocos activos
    // a la vez (los cercanos a la pantalla), así que una ordenación por inserción, sin memoria extra, basta.
    const w = this.walkers;
    w.length = 0;
    for (const e of enemies) {
      if (e.active && !e.dying && !e.isMovingShell && !e.harmless && !e.noWalkerCollide
        && !(e instanceof Garfio) && !(e instanceof Bolido) && !(e instanceof Projectile)) w.push(e);
    }
    for (let i = 1; i < w.length; i++) {
      const e = w[i], x = e.body.x;
      let j = i - 1;
      while (j >= 0 && w[j].body.x > x) { w[j + 1] = w[j]; j--; }
      w[j + 1] = e;
    }
    for (let i = 0; i < w.length; i++) {
      const a = w[i], aRight = a.body.x + a.body.w;
      for (let j = i + 1; j < w.length && w[j].body.x < aRight; j++) {
        const b = w[j];
        if (overlap(a.body, b.body)) {
          if (a.cx < b.cx) { a.dir = -1; b.dir = 1; } else { a.dir = 1; b.dir = -1; }
        }
      }
    }
    w.length = 0;   // no retener referencias a enemigos ya eliminados

    // Plasma vs enemigos
    for (const pl of s.plasmas) {
      for (const e of enemies) {
        if (pl.removed || e.dying || e.removed || !e.active) continue;
        if (e instanceof Garfio && !e.exposed) continue;
        if (!overlap(pl.body, e.body)) continue;
        // el escudo del Lagartón para el plasma por delante
        if (e.indestructible || (e instanceof Lagarton && e.blocks(pl.body.x))) { pl.explode(); Sfx.bump(); continue; }
        e.kill(pl.body.x); s.addScore(200, e.cx, e.body.y); pl.explode(); Sfx.kick();
      }
    }
  }
}
