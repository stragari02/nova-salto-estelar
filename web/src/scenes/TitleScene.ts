import Phaser from 'phaser';
import { VIEW_W, VIEW_H } from '../config';
import { Controls } from '../input/Controls';
import { setTouchMode } from '../input/Touch';
import { Sfx, toggleMute, muted } from '../audio/Sfx';
import { Music } from '../audio/Music';
import { load } from '../data/save';
import { allNodes, getLevel } from '../data/levels';
import { challengesDone, timeChallengeDone } from '../data/save';
import { txt, panel, spaceBackground, skyStreaks } from '../ui/ui';

export class TitleScene extends Phaser.Scene {
  private controls!: Controls;
  private bg!: (x: number, t: number) => void;
  private scroll = 0;
  private hero!: Phaser.GameObjects.Image;
  private leaving = false;
  private muteText!: Phaser.GameObjects.Text;
  private logo!: Phaser.GameObjects.Text;
  private glowT = 0;
  /** Planetas que cruzan el cielo de derecha a izquierda (cuando uno se acerca a la izquierda, aparece otro). */
  private planets: { img: Phaser.GameObjects.Image; speed: number; baseY: number; phase: number }[] = [];
  /** Ciclo de planetas que cruzan el fondo, en este orden y en bucle (con su tamaño relativo). */
  private planetKinds: [string, number][] = [['bg-jupiter', 1.0], ['bg-mars', 0.9], ['bg-neptune', 0.95], ['bg-earth', 0.95]];
  private nextPlanet = 0;
  /** Estrellas fugaces y cometas (ver skyStreaks en ui.ts). */
  private streaks!: (dt: number) => void;

  constructor() { super('Title'); }

  create() {
    this.leaving = false;
    this.controls = new Controls(this);
    setTouchMode('title');
    this.bg = spaceBackground(this, VIEW_W, VIEW_H, { planet: false });
    this.planets = [];
    this.nextPlanet = 0;
    this.spawnPlanet(VIEW_W * 0.72);   // empieza con Júpiter
    this.streaks = skyStreaks(this, VIEW_W, [1.2, 4.5], 1.5);

    // Logo: el margen (padding) deja sitio al resplandor para que no se corte en los lados.
    // El color del resplandor cambia despacio en ciclo (ver update).
    this.logo = txt(this, VIEW_W / 2, 62, 'NOVA', 84, '#ffffff', { strokeThickness: 10, stroke: '#1d0f4a', padding: { x: 48, y: 32 } }).setOrigin(0.5);
    this.logo.setShadow(0, 0, '#7ff6ff', 24, true, true);
    txt(this, VIEW_W / 2, 122, 'S A L T O   E S T E L A R', 22, '#ffc21f').setOrigin(0.5);

    // Heroína flotando (textura propia a tamaño real: se ve nítida)
    this.hero = this.add.image(VIEW_W / 2, 248, 'nova-title');
    this.tweens.add({ targets: this.hero, y: 232, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    for (let i = 0; i < 6; i++) {
      const c = this.add.image(VIEW_W / 2 - 110 + i * 44, 330 + Math.sin(i) * 10, 'coin');
      this.tweens.add({ targets: c, y: c.y - 8, scaleX: -1, duration: 700 + i * 60, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }

    this.buildStats();
    this.buildTutorial();

    const press = txt(this, VIEW_W / 2, 470, (window.matchMedia?.('(pointer: coarse)').matches ? 'Toca A para jugar' : 'Pulsa ENTER para jugar'), 28, '#ffffff').setOrigin(0.5);
    this.tweens.add({ targets: press, alpha: 0.35, duration: 700, yoyo: true, repeat: -1 });
    this.muteText = txt(this, VIEW_W / 2 - 90, 512, muted ? 'M: sonido silenciado' : 'M: sonido activado', 14, '#b8b0e0').setOrigin(0.5);
    const opts = txt(this, VIEW_W / 2 + 90, 512, 'O: opciones', 14, '#b8b0e0').setOrigin(0.5).setInteractive({ useHandCursor: true });
    opts.on('pointerdown', () => this.openOptions());

    this.input.keyboard!.on('keydown-M', () => this.muteText.setText(toggleMute() ? 'M: sonido silenciado' : 'M: sonido activado'));
    this.input.on('pointerdown', (_p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => { if (!over.includes(opts)) this.go(); });
    Music.play('title');
    // si en Opciones se borró la partida, las estadísticas se vuelven a dibujar
    const onResume = () => { if (this.registry.get('saveReset')) { this.registry.set('saveReset', false); this.scene.restart(); } };
    this.events.on('resume', onResume);
    this.events.once('shutdown', () => this.events.off('resume', onResume));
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
      '• Pisa a Chatarrín y a Blindo.',
      '• Patea la Cápsula de Blindo.',
      '• Golpea las cajas ? desde abajo.',
      '• Corre para llenar el impulso ▶▶▶ P',
      '• Busca los 3 fragmentos ★ por nivel.',
    ];
    lines.forEach((l, i) => txt(this, x + 20, y + 48 + i * 19.5, l, 13.5, i < 5 ? '#ffffff' : '#d8d0ff', { strokeThickness: 0 }));
  }

  private openOptions() {
    if (this.leaving || !this.scene.isActive()) return;
    Sfx.unlock(); Sfx.select();
    this.scene.launch('Options', { from: this.scene.key, allowReset: true });
    this.scene.pause();
  }

  private go() {
    if (this.leaving) return;
    this.leaving = true;
    Sfx.unlock(); Sfx.select();
    this.cameras.main.fadeOut(300, 7, 6, 26);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('WorldMap'));
  }

  // ---------------------------------------------------------------- cielo animado
  /** Crea un planeta en la posición x (fuera de pantalla a la derecha para que vaya apareciendo). */
  private spawnPlanet(x: number) {
    const [key, scale] = this.planetKinds[this.nextPlanet++ % this.planetKinds.length];
    const baseY = 110 + Math.random() * 60;
    const img = this.add.image(x, baseY, key).setDepth(-98).setScale(scale);
    this.planets.push({ img, speed: 9 + Math.random() * 3, baseY, phase: Math.random() * 6 });
  }

  private updatePlanets(dt: number, time: number) {
    for (const p of this.planets) {
      p.img.x -= p.speed * dt;
      p.img.y = p.baseY + Math.sin(time * 0.0004 + p.phase) * 4;
    }
    // cuando el último planeta se acerca a la izquierda, aparece otro por la derecha
    const last = this.planets[this.planets.length - 1];
    if (last && last.img.x < VIEW_W * 0.28) this.spawnPlanet(VIEW_W + 150);
    // los que ya salieron de la pantalla se eliminan
    this.planets = this.planets.filter(p => {
      if (p.img.x < -160) { p.img.destroy(); return false; }
      return true;
    });
  }

  update(time: number, delta: number) {
    const dt = Math.min(delta / 1000, 1 / 30);
    this.controls.update();
    this.scroll += delta * 0.06;
    this.bg(this.scroll, time);
    this.updatePlanets(dt, time);
    // estrellas fugaces y cometas a intervalos aleatorios
    this.streaks(dt);
    // resplandor del título: ciclo lento de colores suaves (≈ 16 s por vuelta)
    this.glowT += dt;
    if (this.glowT > 0.08) {
      this.glowT = 0;
      const hue = (time / 16000) % 1;
      const c = Phaser.Display.Color.HSLToColor(hue, 0.6, 0.72);
      this.logo.setShadow(0, 0, Phaser.Display.Color.RGBToString(c.red, c.green, c.blue), 24, true, true);
    }
    if (this.controls.optionsPressed) this.openOptions();
    else if (this.controls.confirmPressed) this.go();
  }
}
