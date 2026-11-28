import Phaser from 'phaser';
import { VIEW_W, VIEW_H } from '../config';
import { Controls } from '../input/Controls';
import { setTouchMode } from '../input/Touch';
import { Sfx, toggleMute, muted } from '../audio/Sfx';
import { Music } from '../audio/Music';
import { load, SLOTS, currentSlot, setSlot, peekSlot } from '../data/save';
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
    this.slotUi = null;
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
    this.input.on('pointerdown', (_p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => { if (!over.includes(opts) && !this.slotUi) this.go(); });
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
    txt(this, x + 20, y + 14, `ESTADÍSTICAS · PARTIDA ${currentSlot()}`, 18, '#7ff6ff');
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
      'A D / ← →   Moverse',
      'W / ↑ / Espacio   Saltar (mantén: alto)',
      'C   Correr      X   Disparar plasma',
      'S / ↓   Agacharse (potenciada)',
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

  // ---------------------------------------------------------------- partidas guardadas (backlog P3-22)
  private slotUi: { objs: Phaser.GameObjects.GameObject[]; cursor: Phaser.GameObjects.Graphics; sel: number } | null = null;

  /** Enter: primero se elige la partida (3 ranuras); con la ranura elegida, al mapa. */
  private go() {
    if (this.leaving) return;
    Sfx.unlock(); Sfx.select();
    if (!this.slotUi) { this.openSlots(); return; }
    const n = this.slotUi.sel + 1;
    if (n !== currentSlot()) { setSlot(n); this.registry.remove('run'); }
    this.leaving = true;
    this.cameras.main.fadeOut(300, 7, 6, 26);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('WorldMap'));
  }

  private openSlots() {
    const W = 560, H = 300, x = VIEW_W / 2 - W / 2, y = VIEW_H / 2 - H / 2 + 20, D = 300;
    const objs: Phaser.GameObjects.GameObject[] = [];
    objs.push(this.add.rectangle(0, 0, VIEW_W, VIEW_H, 0x07061a, 0.7).setOrigin(0).setDepth(D).setInteractive());
    objs.push(panel(this, x, y, W, H, 0.96).setDepth(D));
    objs.push(txt(this, VIEW_W / 2, y + 30, 'ELIGE PARTIDA', 26, '#7ff6ff').setOrigin(0.5).setDepth(D + 1));
    const cursor = this.add.graphics().setDepth(D + 1);
    objs.push(cursor);
    const total = allNodes().length;
    for (let i = 0; i < SLOTS; i++) {
      const sy = y + 62 + i * 66;
      const s = peekSlot(i + 1);
      const frags = s ? Object.values(s.levels).reduce((n, r) => n + r.fragments.filter(Boolean).length, 0) : 0;
      const mins = s ? Math.floor(s.stats.playTime / 60) : 0;
      const time = mins >= 60 ? `${Math.floor(mins / 60)} h ${mins % 60} min` : `${mins} min`;
      objs.push(txt(this, x + 34, sy + 10, `PARTIDA ${i + 1}`, 19, '#ffc21f').setDepth(D + 2));
      const detail = s && (s.stats.levelsCleared || s.stats.playTime > 5)
        ? `${s.stats.levelsCleared} / ${total} niveles  ·  ${frags} ★  ·  ${time}${(s.achievements ?? []).length ? `  ·  🏆 ${(s.achievements ?? []).length}` : ''}`
        : 'Vacía: empezar desde el principio';
      objs.push(txt(this, x + 34, sy + 34, detail, 14, s ? '#ffffff' : '#a8a0c8', { strokeThickness: 0 }).setDepth(D + 2));
      const zone = this.add.zone(x + 16, sy, W - 32, 60).setOrigin(0).setDepth(D + 3).setInteractive({ useHandCursor: true });
      zone.on('pointerdown', () => { if (this.slotUi?.sel === i) this.go(); else this.pickSlot(i); });
      objs.push(zone);
    }
    objs.push(txt(this, VIEW_W / 2, y + H - 20, '↑ ↓ elegir   Enter jugar   Esc volver', 13, '#b8b0e0', { strokeThickness: 0 }).setOrigin(0.5).setDepth(D + 1));
    this.slotUi = { objs, cursor, sel: currentSlot() - 1 };
    this.pickSlot(this.slotUi.sel, false);
  }

  private pickSlot(i: number, sound = true) {
    if (!this.slotUi) return;
    this.slotUi.sel = (i + SLOTS) % SLOTS;
    if (sound) Sfx.move();
    const y = VIEW_H / 2 - 150 + 20 + 62 + this.slotUi.sel * 66;
    const g = this.slotUi.cursor; g.clear();
    g.fillStyle(0x7ff6ff, 0.12); g.fillRoundedRect(VIEW_W / 2 - 264, y, 528, 60, 12);
    g.lineStyle(2, 0x7ff6ff, 0.7); g.strokeRoundedRect(VIEW_W / 2 - 264, y, 528, 60, 12);
  }

  private closeSlots() {
    this.slotUi?.objs.forEach(o => o.destroy());
    this.slotUi = null;
    Sfx.select();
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
    if (this.slotUi) {
      const c = this.controls;
      if (c.downPressed) this.pickSlot(this.slotUi.sel + 1);
      else if (c.upPressed) this.pickSlot(this.slotUi.sel - 1);
      else if (c.backPressed || c.pausePressed) this.closeSlots();
      else if (c.confirmPressed) this.go();
      return;
    }
    if (this.controls.optionsPressed) this.openOptions();
    else if (this.controls.confirmPressed) this.go();
  }
}
