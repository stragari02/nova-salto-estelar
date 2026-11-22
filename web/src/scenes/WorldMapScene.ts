import Phaser from 'phaser';
import { VIEW_W, VIEW_H } from '../config';
import { Controls } from '../input/Controls';
import { Sfx } from '../audio/Sfx';
import { WORLDS, NodeData, getLevel } from '../data/levels';
import { load, levelRecord, timeChallengeDone } from '../data/save';
import { getRun } from '../data/run';
import { txt, panel } from '../ui/ui';

interface MapNode { data: NodeData; world: number; index: number; x: number; y: number; img: Phaser.GameObjects.Image }

const TYPE_LABEL: Record<string, string> = { nivel: 'Nivel', fortaleza: 'Fortaleza', nave: 'Nave Gremlin', castillo: 'Castillo final' };
const TILE_COLORS: Record<string, number> = {
  G: 0x3ee6a8, B: 0x6a7ee0, '?': 0xffc21f, M: 0xffc21f, U: 0xffc21f, K: 0x6a7ee0, S: 0xc0c8e8, '=': 0x5ff5e0,
  J: 0xff7ad8, '[': 0x6a4ccf, ']': 0x6a4ccf, '{': 0x4a3a8a, '}': 0x4a3a8a, o: 0xffe680, '*': 0xff7af0,
  e: 0xd872ff, g: 0x8ef25a, w: 0xffffff, p: 0xff6ab0, F: 0x7ff6ff, R: 0x4cff7a, P: 0xff8a3d,
};

export class WorldMapScene extends Phaser.Scene {
  private controls!: Controls;
  private nodes: MapNode[] = [];
  private sel = 0;
  private camX = 0;
  private marker!: Phaser.GameObjects.Image;
  private card!: { name: Phaser.GameObjects.Text; type: Phaser.GameObjects.Text; info: Phaser.GameObjects.Text[]; thumb: Phaser.GameObjects.Graphics; soon: Phaser.GameObjects.Text; worldTitle: Phaser.GameObjects.Text };
  private unlocked = new Set<string>();
  private leaving = false;
  private keys!: { q: Phaser.Input.Keyboard.Key; e: Phaser.Input.Keyboard.Key; pgup: Phaser.Input.Keyboard.Key; pgdn: Phaser.Input.Keyboard.Key };

  constructor() { super('WorldMap'); }

  create() {
    this.leaving = false;
    this.nodes = [];
    this.controls = new Controls(this);
    const K = Phaser.Input.Keyboard.KeyCodes;
    this.keys = this.input.keyboard!.addKeys({ q: K.Q, e: K.E, pgup: K.PAGE_UP, pgdn: K.PAGE_DOWN }) as typeof this.keys;
    const save = load();
    this.unlocked = new Set(save.unlocked);

    this.add.image(0, 0, 'bg-sky').setOrigin(0).setScrollFactor(0).setDepth(-100);
    this.add.tileSprite(0, 0, VIEW_W, VIEW_H, 'bg-stars').setOrigin(0).setScrollFactor(0.1, 0).setDepth(-99);

    WORLDS.forEach((w, wi) => this.buildWorld(wi));

    const lastIdx = this.nodes.findIndex(n => n.data.id === save.lastNode);
    this.sel = lastIdx >= 0 ? lastIdx : 0;
    this.camX = this.worldScroll(this.nodes[this.sel].world);

    this.marker = this.add.image(0, 0, 'nova-s-idle').setOrigin(0.5, 1).setDepth(20).setScale(1.3);
    this.tweens.add({ targets: this.marker, scaleY: 1.4, duration: 400, yoyo: true, repeat: -1, ease: 'Sine.inOut' });

    this.buildTopBar();
    this.buildCard();
    this.select(this.sel, false);
    this.cameras.main.fadeIn(300, 7, 6, 26);
  }

  private worldScroll(wi: number) { return wi * VIEW_W; }

  private buildWorld(wi: number) {
    const w = WORLDS[wi];
    const ox = wi * VIEW_W;
    const col = Phaser.Display.Color.HexStringToColor(w.color).color;
    // "Planeta" de fondo del mundo
    const g = this.add.graphics().setDepth(-50);
    g.fillStyle(col, 0.08); g.fillCircle(ox + VIEW_W / 2, 230, 330);
    g.fillStyle(col, 0.1); g.fillCircle(ox + VIEW_W / 2, 230, 250);
    g.fillStyle(0x100c30, 0.55); g.fillRoundedRect(ox + 40, 90, VIEW_W - 80, 230, 30);
    g.lineStyle(2, col, 0.5); g.strokeRoundedRect(ox + 40, 90, VIEW_W - 80, 230, 30);
    txt(this, ox + 64, 100, `MUNDO ${w.id}`, 16, w.color);
    txt(this, ox + 64, 118, w.name, 26);
    txt(this, ox + VIEW_W - 64, 108, `${w.nodes.length} retos`, 16, '#b8b0e0').setOrigin(1, 0);

    // Nodos sobre un camino ondulado
    const n = w.nodes.length;
    const x0 = ox + 100, x1 = ox + VIEW_W - 100;
    const pts = w.nodes.map((_, i) => ({
      x: n === 1 ? (x0 + x1) / 2 : x0 + ((x1 - x0) * i) / (n - 1),
      y: 230 + Math.sin(i * 1.25 + wi) * 40,
    }));
    const path = this.add.graphics().setDepth(-10);
    path.lineStyle(6, 0xffffff, 0.18);
    path.beginPath(); pts.forEach((p, i) => (i ? path.lineTo(p.x, p.y) : path.moveTo(p.x, p.y))); path.strokePath();
    path.lineStyle(2, col, 0.7);
    path.beginPath(); pts.forEach((p, i) => (i ? path.lineTo(p.x, p.y) : path.moveTo(p.x, p.y))); path.strokePath();

    w.nodes.forEach((nd, i) => {
      const { x, y } = pts[i];
      const img = this.add.image(x, y, this.nodeTexture(nd)).setInteractive({ useHandCursor: true });
      const idx = this.nodes.length;
      img.on('pointerdown', () => { if (this.sel === idx) this.play(); else this.select(idx); });
      if (!this.unlocked.has(nd.id)) this.add.image(x, y, 'lock').setDepth(1);
      const label = nd.type === 'nivel' ? nd.id.split('-')[1] : nd.type === 'fortaleza' ? 'F' : nd.type === 'castillo' ? '♛' : '✈';
      txt(this, x, y + 30, label, 14, '#ffffff').setOrigin(0.5, 0);
      // Estrellas de retos logrados
      const rec = levelRecord(nd.id);
      const lv = getLevel(nd.level);
      // Estrellas = retos obligatorios; moneda dorada = contrarreloj (opcional)
      [rec.cleared, rec.fragments.every(Boolean)].forEach((d, k) => { if (d) this.add.image(x - 8 + k * 12, y - 28, 'fragment').setScale(0.32); });
      if (timeChallengeDone(nd.id, lv?.parTime)) this.add.image(x + 17, y - 28, 'coin').setScale(0.4);
      this.nodes.push({ data: nd, world: wi, index: i, x, y, img });
    });
  }

  private nodeTexture(nd: NodeData) {
    if (!this.unlocked.has(nd.id)) return 'node-locked';
    if (levelRecord(nd.id).cleared) return 'node-done';
    if (nd.type === 'fortaleza') return 'node-fort';
    if (nd.type === 'nave' || nd.type === 'castillo') return 'node-ship';
    return 'node-level';
  }

  private buildTopBar() {
    const r = getRun(this);
    panel(this, 12, 10, VIEW_W - 24, 46, 0.6).setScrollFactor(0).setDepth(100);
    const t = (x: number, s: string, col = '#ffffff') => txt(this, x, 21, s, 18, col).setScrollFactor(0).setDepth(101);
    t(28, 'MAPA ESTELAR', '#7ff6ff');
    t(180, `Vidas ×${r.lives}`);
    t(285, `Astrocitos ×${r.coins}`);
    t(435, `Puntos ${String(r.score).padStart(7, '0')}`);
    r.cards.forEach((k, i) => this.add.image(615 + i * 26, 33, `card-${k}`).setScale(0.4).setScrollFactor(0).setDepth(101));
    txt(this, VIEW_W - 28, 24, '←→ elegir · Q/E mundo · Enter jugar', 13, '#b8b0e0', { strokeThickness: 0 })
      .setOrigin(1, 0).setScrollFactor(0).setDepth(101);
  }

  private buildCard() {
    const D = 100, y = 334;
    panel(this, 20, y, VIEW_W - 40, VIEW_H - y - 14, 0.88).setScrollFactor(0).setDepth(D);
    const thumb = this.add.graphics().setScrollFactor(0).setDepth(D + 1);
    const soon = txt(this, VIEW_W / 2, y + 48, '', 18, '#b8b0e0').setOrigin(0.5).setScrollFactor(0).setDepth(D + 2);
    const worldTitle = txt(this, 44, y + 104, '', 14, '#7ff6ff').setScrollFactor(0).setDepth(D + 1);
    const name = txt(this, 44, y + 122, '', 28).setScrollFactor(0).setDepth(D + 1);
    const type = txt(this, 44, y + 160, '', 16, '#ffc21f').setScrollFactor(0).setDepth(D + 1);
    const info = [0, 1, 2, 3].map(i => txt(this, 470, y + 104 + i * 22, '', 16, '#ffffff', { strokeThickness: 0 }).setScrollFactor(0).setDepth(D + 1));
    this.card = { name, type, info, thumb, soon, worldTitle };
  }

  private drawThumb(nd: NodeData) {
    const g = this.card.thumb; g.clear();
    const lv = getLevel(nd.level);
    const X = 40, Y = 348, maxW = VIEW_W - 80, H = 70;
    g.fillStyle(0x07061a, 0.9); g.fillRoundedRect(X, Y, maxW, H, 8);
    if (!lv) { this.card.soon.setText(this.unlocked.has(nd.id) ? 'Próximamente: este nivel aún no está construido' : '🔒 Completa el reto anterior para desbloquear'); return; }
    this.card.soon.setText('');
    const rows = lv.rows, cols = Math.max(...rows.map(r => r.length));
    const s = Math.min(maxW / cols, (H - 6) / rows.length);
    const ox = X + (maxW - cols * s) / 2, oy = Y + (H - rows.length * s) / 2;
    g.fillStyle(0x2a1a6a, 1); g.fillRect(ox, oy, cols * s, rows.length * s);
    for (let yy = 0; yy < rows.length; yy++) {
      const row = rows[yy];
      for (let xx = 0; xx < row.length; xx++) {
        const c = TILE_COLORS[row[xx]];
        if (c === undefined) continue;
        g.fillStyle(c, 1);
        const small = 'oe gwp*'.includes(row[xx]);
        g.fillRect(ox + xx * s + (small ? s * 0.2 : 0), oy + yy * s + (small ? s * 0.2 : 0), small ? s * 0.6 : s, small ? s * 0.6 : s);
      }
    }
  }

  private select(i: number, sound = true) {
    this.sel = Phaser.Math.Clamp(i, 0, this.nodes.length - 1);
    const n = this.nodes[this.sel];
    if (sound) Sfx.move();
    this.marker.setPosition(n.x, n.y - 14);
    const w = WORLDS[n.world];
    const lv = getLevel(n.data.level);
    const rec = levelRecord(n.data.id);
    const locked = !this.unlocked.has(n.data.id);
    this.card.worldTitle.setText(`MUNDO ${w.id} · ${w.name.toUpperCase()}`);
    this.card.name.setText(`${n.data.id}  ${n.data.name}`);
    this.card.type.setText(`${TYPE_LABEL[n.data.type]}${locked ? '  ·  Bloqueado' : ''}`);
    const fr = rec.fragments.filter(Boolean).length;
    const par = lv?.parTime;
    const mark = (b: boolean) => (b ? '✔' : '○');
    this.card.info[0].setText(`${mark(rec.cleared)}  Reto 1: Completar el nivel`);
    this.card.info[1].setText(`${mark(fr === 3)}  Reto 2: Fragmentos estelares ${fr}/3`);
    const timeOk = timeChallengeDone(n.data.id, par);
    this.card.info[2].setText(`${timeOk ? '★' : '○'}  Opcional: contrarreloj, menos de ${par ?? '??'} s`);
    this.card.info[3].setText(rec.bestTime !== null ? `Mejor tiempo: ${rec.bestTime} s · Récord: ${rec.bestScore}` : '');
    this.card.info.forEach((t, k) => t.setColor(k < 2 && t.text.startsWith('✔') ? '#4cff7a' : '#ffffff'));
    this.card.info[2].setColor(timeOk ? '#ffc21f' : '#b8b0e0');
    this.drawThumb(n.data);
  }

  private play() {
    if (this.leaving) return;
    const n = this.nodes[this.sel];
    if (!this.unlocked.has(n.data.id) || !getLevel(n.data.level)) {
      Sfx.bump();
      this.cameras.main.shake(120, 0.004);
      return;
    }
    this.leaving = true;
    Sfx.select();
    const s = load(); s.lastNode = n.data.id;
    this.tweens.add({ targets: this.marker, y: this.marker.y - 30, alpha: 0, duration: 300 });
    this.cameras.main.fadeOut(350, 7, 6, 26);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Game', { levelId: n.data.level }));
  }

  update(_t: number, delta: number) {
    const dt = Math.min(delta / 1000, 1 / 30);
    this.controls.update();
    if (!this.leaving) {
      const c = this.controls;
      if (c.rightPressed) this.select(this.sel + 1);
      if (c.leftPressed) this.select(this.sel - 1);
      const cur = this.nodes[this.sel].world;
      const jump = (dw: number) => {
        const w = Phaser.Math.Clamp(cur + dw, 0, WORLDS.length - 1);
        const idx = this.nodes.findIndex(n => n.world === w);
        if (idx >= 0 && w !== cur) this.select(idx);
      };
      if (Phaser.Input.Keyboard.JustDown(this.keys.e) || Phaser.Input.Keyboard.JustDown(this.keys.pgdn) || c.downPressed) jump(1);
      if (Phaser.Input.Keyboard.JustDown(this.keys.q) || Phaser.Input.Keyboard.JustDown(this.keys.pgup) || c.upPressed) jump(-1);
      if (c.confirmPressed) this.play();
      if (c.backPressed) {
        this.leaving = true;
        this.cameras.main.fadeOut(300, 7, 6, 26);
        this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Title'));
      }
    }
    // Scroll lateral suave hacia el mundo seleccionado
    const target = this.worldScroll(this.nodes[this.sel].world);
    this.camX += (target - this.camX) * (1 - Math.exp(-dt * 7));
    this.cameras.main.scrollX = this.camX;
  }
}
