import Phaser from 'phaser';
import { VIEW_W, VIEW_H } from '../config';
import { Controls } from '../input/Controls';
import { Sfx, toggleMute } from '../audio/Sfx';
import { load } from '../data/save';
import { allNodes, getLevel } from '../data/levels';
import { challengesDone, timeChallengeDone } from '../data/save';
import { txt, panel, spaceBackground } from '../ui/ui';

export class TitleScene extends Phaser.Scene {
  private controls!: Controls;
  private bg!: (x: number, t: number) => void;
  private scroll = 0;
  private hero!: Phaser.GameObjects.Image;
  private leaving = false;
  private muteText!: Phaser.GameObjects.Text;

  constructor() { super('Title'); }

  create() {
    this.leaving = false;
    this.controls = new Controls(this);
    this.bg = spaceBackground(this, VIEW_W, VIEW_H);

    // Logo
    const logo = txt(this, VIEW_W / 2, 62, 'NOVA', 84, '#ffffff', { strokeThickness: 10, stroke: '#1d0f4a' }).setOrigin(0.5);
    logo.setShadow(0, 0, '#7ff6ff', 24, true, true);
    const sub = txt(this, VIEW_W / 2, 122, 'S A L T O   E S T E L A R', 22, '#ffc21f').setOrigin(0.5);
    this.tweens.add({ targets: logo, scale: 1.04, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    void sub;

    // Heroína flotando
    this.hero = this.add.image(VIEW_W / 2, 250, 'nova-b-jump').setScale(1.6);
    this.tweens.add({ targets: this.hero, y: 232, angle: 6, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    for (let i = 0; i < 6; i++) {
      const c = this.add.image(VIEW_W / 2 - 110 + i * 44, 330 + Math.sin(i) * 10, 'coin');
      this.tweens.add({ targets: c, y: c.y - 8, scaleX: -1, duration: 700 + i * 60, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }

    this.buildStats();
    this.buildTutorial();

    const press = txt(this, VIEW_W / 2, 470, 'Pulsa ENTER para jugar', 28, '#ffffff').setOrigin(0.5);
    this.tweens.add({ targets: press, alpha: 0.35, duration: 700, yoyo: true, repeat: -1 });
    this.muteText = txt(this, VIEW_W / 2, 512, 'M: sonido activado', 14, '#b8b0e0').setOrigin(0.5);

    this.input.keyboard!.on('keydown-M', () => this.muteText.setText(toggleMute() ? 'M: sonido silenciado' : 'M: sonido activado'));
    this.input.on('pointerdown', () => this.go());
    this.cameras.main.fadeIn(400, 7, 6, 26);
  }

  private buildStats() {
    const s = load();
    const nodes = allNodes();
    const challenges = nodes.reduce((n, nd) => n + challengesDone(nd.id), 0);
    const timeTrials = nodes.filter(nd => timeChallengeDone(nd.id, getLevel(nd.level)?.parTime)).length;
    const frags = Object.values(s.levels).reduce((n, r) => n + r.fragments.filter(Boolean).length, 0);
    const mins = Math.floor(s.stats.playTime / 60);
    const time = mins >= 60 ? `${Math.floor(mins / 60)} h ${mins % 60} min` : `${mins} min`;
    const x = 28, y = 160, w = 280;
    panel(this, x, y, w, 270);
    txt(this, x + 20, y + 14, 'ESTADÍSTICAS', 20, '#7ff6ff');
    const rows: [string, string][] = [
      ['Niveles completados', `${s.stats.levelsCleared} / ${nodes.length}`],
      ['Retos logrados', `${challenges} / ${nodes.length * 2}`],
      ['Contrarreloj (opcional)', `${timeTrials} / ${nodes.length}`],
      ['Fragmentos estelares', `${frags} / ${nodes.length * 3}`],
      ['Astrocitos', String(s.stats.coins)],
      ['Enemigos derrotados', String(s.stats.enemies)],
      ['Bloques rotos', String(s.stats.bricks)],
      ['Saltos', String(s.stats.jumps)],
      ['Caídas', String(s.stats.deaths)],
      ['Tiempo jugado', time],
    ];
    rows.forEach(([k, v], i) => {
      const optional = k.includes('opcional');
      txt(this, x + 20, y + 48 + i * 21, k, 15, optional ? '#ffc21f' : '#d8d0ff', { strokeThickness: 0 });
      txt(this, x + w - 20, y + 48 + i * 21, v, 15, '#ffffff', { strokeThickness: 0 }).setOrigin(1, 0);
    });
  }

  private buildTutorial() {
    const w = 300, x = VIEW_W - 28 - w, y = 160;
    panel(this, x, y, w, 270);
    txt(this, x + 20, y + 14, 'TUTORIAL RÁPIDO', 20, '#ffc21f');
    const lines = [
      '← →   Moverse',
      'Z / Espacio   Saltar (mantén = más alto)',
      'X / Shift   Correr · Disparar plasma',
      '↓   Agacharse (potenciada)',
      'Esc / P   Pausa',
      '',
      '• Pisa Esporas y Gremlins.',
      '• Patea la coraza del Gremlin.',
      '• Golpea las cajas ? desde abajo.',
      '• Corre para llenar el impulso ▶▶▶ P',
      '• Busca los 3 fragmentos ★ por nivel.',
    ];
    lines.forEach((l, i) => txt(this, x + 20, y + 48 + i * 19.5, l, 13.5, i < 5 ? '#ffffff' : '#d8d0ff', { strokeThickness: 0 }));
  }

  private go() {
    if (this.leaving) return;
    this.leaving = true;
    Sfx.unlock(); Sfx.select();
    this.cameras.main.fadeOut(300, 7, 6, 26);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('WorldMap'));
  }

  update(time: number, delta: number) {
    this.controls.update();
    this.scroll += delta * 0.06;
    this.bg(this.scroll, time);
    if (this.controls.confirmPressed) this.go();
  }
}
