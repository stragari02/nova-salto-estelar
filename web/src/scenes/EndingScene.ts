import Phaser from 'phaser';
import { VIEW_W, VIEW_H } from '../config';
import { Controls } from '../input/Controls';
import { setTouchMode } from '../input/Touch';
import { Sfx } from '../audio/Sfx';
import { Music } from '../audio/Music';
import { load, persist, totalFragments } from '../data/save';
import { allNodes } from '../data/levels';
import { txt, spaceBackground, skyStreaks } from '../ui/ui';
import { RS } from '../render';

/**
 * Final del juego (tras vencer al Rey Gremlin por primera vez; también se puede volver a ver desde Opciones).
 *  1. Epílogo: frases que aparecen una a una mientras Nova vuela de vuelta a casa.
 *  2. Créditos que suben, con el reparto (personajes) y el resumen de la partida.
 * Enter / Z: acelerar · Esc: saltar al final.
 */
const STORY = [
  'El Rey Gremlin ha caído.',
  'Sin la energía del Núcleo, su ejército de robots se apaga uno a uno.',
  'Las luces de los 8 mundos vuelven a encenderse.',
  'Nova enciende su mochila propulsora…',
  '…y pone rumbo a casa.',
];

type Line = { t: 'title' | 'head' | 'text' | 'gap' | 'img'; s?: string; key?: string; scale?: number };
const CREDITS: Line[] = [
  { t: 'title', s: 'NOVA' }, { t: 'text', s: 'S A L T O   E S T E L A R' }, { t: 'gap' },
  { t: 'head', s: 'Diseño y dirección' }, { t: 'text', s: 'Ariel Arteaga' }, { t: 'gap' },
  { t: 'head', s: 'Programación, arte y música' }, { t: 'text', s: 'Ariel Arteaga con Claude (Anthropic)' }, { t: 'gap' },
  { t: 'head', s: 'Motor' }, { t: 'text', s: 'Phaser 3 · TypeScript · Vite' }, { t: 'gap' },
  { t: 'head', s: 'Sonido' }, { t: 'text', s: 'Música y efectos sintetizados en tiempo real con WebAudio' }, { t: 'gap' },
  { t: 'head', s: 'Reparto' },
  { t: 'img', key: 'nova-b-idle' }, { t: 'text', s: 'Nova — astronauta exploradora' },
  { t: 'img', key: 'eco2-0' }, { t: 'text', s: 'ECO — robot compañero' },
  { t: 'img', key: 'chatarrin-float0' }, { t: 'text', s: 'Chatarrín' },
  { t: 'img', key: 'blindo-walk0' }, { t: 'text', s: 'Blindo' },
  { t: 'img', key: 'garfio-open0' }, { t: 'text', s: 'Garfio' },
  { t: 'img', key: 'bolido-0' }, { t: 'text', s: 'Bólido' },
  { t: 'img', key: 'boss-guardian-0', scale: 1.1 }, { t: 'text', s: 'El Guardián' },
  { t: 'img', key: 'boss-rodillo-pie', scale: 1.1 }, { t: 'text', s: 'El Rodillo' },
  { t: 'img', key: 'boss-martillo-pie', scale: 1.1 }, { t: 'text', s: 'El Martillo' },
  { t: 'img', key: 'boss-espectro-flota', scale: 1.1 }, { t: 'text', s: 'El Espectro' },
  { t: 'img', key: 'boss-capitan-0', scale: 1.1 }, { t: 'text', s: 'El Capitán' },
  { t: 'img', key: 'boss-almirante-vuelo', scale: 1.1 }, { t: 'text', s: 'El Almirante Jet' },
  { t: 'img', key: 'boss-tanque-0', scale: 1.1 }, { t: 'text', s: 'El Comandante Tanque' },
  { t: 'img', key: 'boss-rey-0', scale: 1.1 }, { t: 'text', s: 'El Rey Gremlin' }, { t: 'gap' },
  { t: 'head', s: 'Inspirado en' }, { t: 'text', s: 'los grandes juegos de plataformas clásicos' }, { t: 'gap' },
];

export class EndingScene extends Phaser.Scene {
  private controls!: Controls;
  private bg!: (x: number, t: number) => void;
  private streaks!: (dt: number) => void;
  private scroll = 0;
  private phase: 'story' | 'credits' | 'end' = 'story';
  private credits!: Phaser.GameObjects.Container;
  private creditsH = 0;
  private hero!: Phaser.GameObjects.Image;
  private leaving = false;
  private storyTexts: Phaser.GameObjects.Text[] = [];

  constructor() { super('Ending'); }

  create() {
    this.leaving = false;
    this.phase = 'story';
    this.controls = new Controls(this);
    setTouchMode('title');
    const s = load();
    s.endingSeen = true;
    persist();
    Music.play('ending');

    this.bg = spaceBackground(this, VIEW_W, VIEW_H, { planet: false });
    this.streaks = skyStreaks(this, VIEW_W, [0.8, 2.5], 0.5);
    // La Tierra se acerca poco a poco: Nova vuelve a casa
    const earth = this.add.image(VIEW_W * 0.78, 150, 'bg-earth').setDepth(-90).setScale(0.6);
    this.tweens.add({ targets: earth, scale: 1.4, x: VIEW_W * 0.7, duration: 30000, ease: 'Sine.inOut' });
    this.hero = this.add.image(VIEW_W * 0.28, 330, 'nova-title').setDepth(5);
    this.tweens.add({ targets: this.hero, y: 314, duration: 1500, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.cameras.main.fadeIn(900, 255, 255, 255);

    // 1. Epílogo
    this.storyTexts = [];
    STORY.forEach((line, i) => {
      const t = txt(this, VIEW_W / 2, 440, line, 24, '#ffffff').setOrigin(0.5).setAlpha(0).setDepth(10);
      this.storyTexts.push(t);
      const at = 1200 + i * 3200;
      this.tweens.add({ targets: t, alpha: 1, delay: at, duration: 700 });
      this.tweens.add({ targets: t, alpha: 0, delay: at + 2500, duration: 600 });
    });
    this.time.delayedCall(1200 + STORY.length * 3200, () => this.startCredits());
    this.buildCredits();
    this.add.text(VIEW_W - 16, VIEW_H - 14, 'Enter: más rápido · Esc: saltar', { fontFamily: 'sans-serif', fontSize: '12px', color: '#8a84b8', resolution: RS })
      .setOrigin(1, 1).setDepth(20);
  }

  private buildCredits() {
    const c = this.add.container(VIEW_W / 2, VIEW_H + 20).setDepth(10).setVisible(false);
    let y = 0;
    for (const l of CREDITS) {
      if (l.t === 'gap') { y += 34; continue; }
      if (l.t === 'img') {
        if (!this.textures.exists(l.key!)) continue;
        const img = this.add.image(0, y, l.key!).setOrigin(0.5, 0).setScale(l.scale ?? 1.6);
        c.add(img); y += img.displayHeight + 6; continue;
      }
      const size = l.t === 'title' ? 64 : l.t === 'head' ? 18 : 20;
      const col = l.t === 'title' ? '#ffffff' : l.t === 'head' ? '#7ff6ff' : '#ffffff';
      // el margen deja sitio al resplandor del título para que no se corte en un rectángulo
      const t = txt(this, 0, y, l.s!, size, col, l.t === 'title' ? { padding: { x: 40, y: 28 } } : {}).setOrigin(0.5, 0);
      if (l.t === 'title') { t.setShadow(0, 0, '#7ff6ff', 20, true, true); t.y -= 28; }
      c.add(t); y += t.height + (l.t === 'head' ? 2 : 8) - (l.t === 'title' ? 56 : 0);
    }
    // Resumen de la partida
    const s = load();
    const nodes = allNodes();
    const mins = Math.floor(s.stats.playTime / 60);
    const rows = [
      'Tu viaje',
      `Retos completados  ${s.stats.levelsCleared} / ${nodes.length}`,
      `Fragmentos estelares  ${totalFragments()} / ${nodes.length * 3}`,
      `Astrocitos  ${s.stats.coins}   ·   Enemigos  ${s.stats.enemies}`,
      `Caídas  ${s.stats.deaths}   ·   Tiempo  ${Math.floor(mins / 60)} h ${mins % 60} min`,
    ];
    rows.forEach((r, i) => { const t = txt(this, 0, y, r, i ? 18 : 22, i ? '#ffc21f' : '#7ff6ff').setOrigin(0.5, 0); c.add(t); y += t.height + 6; });
    y += 120;
    const thanks = txt(this, 0, y, '¡Gracias por jugar!', 34, '#4cff7a').setOrigin(0.5, 0);
    c.add(thanks);
    this.creditsH = y + thanks.height;
    this.credits = c;
  }

  private startCredits() {
    if (this.phase !== 'story') return;
    this.phase = 'credits';
    this.storyTexts.forEach(t => { this.tweens.killTweensOf(t); t.destroy(); });
    this.storyTexts = [];
    this.credits.setVisible(true);
    this.tweens.add({ targets: this.hero, x: VIEW_W * 0.16, alpha: 0.5, duration: 1200 });
  }

  private finish() {
    if (this.leaving) return;
    this.leaving = true;
    Sfx.select();
    Music.stop(1);
    this.cameras.main.fadeOut(800, 7, 6, 26);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Title'));
  }

  update(time: number, delta: number) {
    const dt = Math.min(delta / 1000, 1 / 30);
    this.controls.update();
    this.scroll += delta * 0.08;
    this.bg(this.scroll, time);
    this.streaks(dt);
    const fast = this.controls.confirmPressed || this.controls.jump;
    if (this.controls.backPressed) {
      if (this.phase === 'story') this.startCredits();
      else if (this.phase === 'credits') this.credits.y = -this.creditsH + VIEW_H / 2;
    }
    if (this.phase === 'credits') {
      this.credits.y -= (fast ? 180 : 38) * dt;
      // el «¡Gracias por jugar!» se queda en el centro y termina
      if (this.credits.y <= -this.creditsH + VIEW_H / 2) {
        this.credits.y = -this.creditsH + VIEW_H / 2;
        this.phase = 'end';
        const t = txt(this, VIEW_W / 2, VIEW_H - 60, 'Pulsa Enter', 18, '#b8b0e0').setOrigin(0.5).setDepth(20);
        this.tweens.add({ targets: t, alpha: 0.3, duration: 700, yoyo: true, repeat: -1 });
      }
    } else if (this.phase === 'end' && this.controls.confirmPressed) this.finish();
  }
}
