import Phaser from 'phaser';
import { VIEW_W, VIEW_H } from '../config';
import { Controls } from '../input/Controls';
import { setTouchMode } from '../input/Touch';
import { Sfx } from '../audio/Sfx';
import { Music } from '../audio/Music';
import { shake } from '../data/settings';
import { WORLDS, NodeData, getLevel, findNode } from '../data/levels';
import { load, persist, levelRecord, timeChallengeDone, nodeUnlocked, recentAchievements, recentCards, wallet } from '../data/save';
import { getRun } from '../data/run';
import { txt, panel } from '../ui/ui';
import { MAP_W, MAP_H, drawMapBg } from '../art/MapArt';
import { bossFor, BOSS_NAMES } from '../entities/Boss';

type Pt = { x: number; y: number };
interface MapNode {
  data: NodeData; world: number; index: number; depth: number; x: number; y: number; img: Phaser.GameObjects.Image;
  label: Phaser.GameObjects.Text; lock: Phaser.GameObjects.Image | null; color: number;
  /** Desbloqueado desde la última visita al mapa: se anima al entrar */
  fresh: boolean;
  /** Senderos que llegan a este reto (para dibujarlos poco a poco al desbloquearlo) */
  inTrails: Pt[][];
}

const TYPE_LABEL: Record<string, string> = { nivel: 'Nivel', fortaleza: 'Fortaleza', nave: 'Nave Gremlin', castillo: 'Castillo final' };
const NODE_TEX: Record<string, string> = { nivel: 'mapn-level', fortaleza: 'mapn-fort', nave: 'mapn-ship', castillo: 'mapn-castle' };
const TILE_COLORS: Record<string, number> = {
  G: 0xa8a4c6,B: 0x6a7ee0, '?': 0xffc21f, M: 0xffc21f, U: 0xffc21f, K: 0x6a7ee0, S: 0xc0c8e8, '=': 0x5ff5e0,
  J: 0xff7ad8, '[': 0x6a4ccf, ']': 0x6a4ccf, '{': 0x4a3a8a, '}': 0x4a3a8a, o: 0xffe680, '*': 0xff7af0,
  e: 0xd872ff, g: 0x8ef25a, w: 0xffffff, p: 0xff6ab0, F: 0x7ff6ff, R: 0x4cff7a, P: 0xff8a3d,
  L: 0xff6a2a, X: 0xff2b6a, Y: 0xff2b6a, Z: 0xff2b6a, b: 0xff7ab0,
  '~': 0x4aa0ff, A: 0xe08a50, V: 0xffb040, c: 0xfff0c8, C: 0xb08050, '<': 0xff8a3a, '>': 0xff8a3a,
};
/** Jefe que espera al final de un reto (según el mundo, como en el juego). */
function bossName(nd: NodeData, world: number): string {
  if (nd.type === 'nivel') return '';
  const ch = nd.type === 'fortaleza' ? 'X' : nd.type === 'nave' ? 'Y' : 'Z';
  return BOSS_NAMES[bossFor(ch, world, getLevel(nd.level)?.name ?? nd.name)];
}

// Distribución de la pantalla
const TOP_H = 32;                       // barra superior
const MAP_X = (VIEW_W - MAP_W) / 2, MAP_Y = 44;   // sección de retos del mundo
const CARD_Y = MAP_Y + MAP_H + 8;       // ficha del reto seleccionado
const NODE_TOP = MAP_Y + 74, NODE_BOT = MAP_Y + MAP_H - 30;
/** Nova camina por los senderos a esta velocidad (px/s). */
const WALK_SPEED = 300;

export class WorldMapScene extends Phaser.Scene {
  private controls!: Controls;
  private nodes: MapNode[] = [];
  private sel = 0;
  private camX = 0;
  private camWorld = -1;
  private camTween: Phaser.Tweens.Tween | null = null;
  private stars!: Phaser.GameObjects.TileSprite;
  private marker!: Phaser.GameObjects.Image;
  private markerBob!: Phaser.Tweens.Tween;
  private markerY = 0;
  private card!: {
    name: Phaser.GameObjects.Text; type: Phaser.GameObjects.Text; req: Phaser.GameObjects.Text; worldTitle: Phaser.GameObjects.Text;
    info: Phaser.GameObjects.Text[]; logs: Phaser.GameObjects.Text[]; logTimes: Phaser.GameObjects.Text[];
    cards: Phaser.GameObjects.Image[]; cardsLabel: Phaser.GameObjects.Text;
    thumb: Phaser.GameObjects.Graphics; soon: Phaser.GameObjects.Text;
  };
  private leaving = false;
  /** Ancho de cada mundo en pantallas (el Núcleo, con 12 columnas de retos, ocupa dos) y su posición x. */
  private screens: number[] = [];
  private worldX: number[] = [];
  /** Senderos entre retos (puntos de a → b) para que Nova camine por ellos. */
  private paths = new Map<string, Pt[]>();
  private walk: Phaser.Tweens.Tween | null = null;
  /** Mientras se anima un desbloqueo o un mundo completado no se acepta entrada. */
  private busy = false;
  private sparks!: Phaser.GameObjects.Particles.ParticleEmitter;

  constructor() { super('WorldMap'); }

  create() {
    this.leaving = false;
    this.busy = false;
    this.walk = null;
    this.nodes = [];
    this.paths = new Map();
    this.controls = new Controls(this);
    setTouchMode('map');
    Music.play('map');
    // al volver de la Estación de Kai tras comprar, se redibuja (vidas y astrocitos)
    const onResume = () => { if (this.registry.get('shopBought')) { this.registry.set('shopBought', false); this.scene.restart(); } };
    this.events.on('resume', onResume);
    this.events.once('shutdown', () => this.events.off('resume', onResume));
    const save = load();

    // Qué hay que celebrar desde la última visita (la primera vez con mapa animado no se anima lo ya abierto)
    const unlockedNow = WORLDS.flatMap(w => w.nodes).filter(n => nodeUnlocked(n.requires, n.id)).map(n => n.id);
    const doneNow = WORLDS.filter(w => w.nodes.every(n => levelRecord(n.id).cleared)).map(w => w.id);
    if (!save.seenUnlocked) { save.seenUnlocked = unlockedNow; save.seenWorlds = doneNow; persist(); }
    const seen = new Set(save.seenUnlocked);
    const fresh = new Set(unlockedNow.filter(id => !seen.has(id)));
    const newWorlds = doneNow.filter(id => !(save.seenWorlds ?? []).includes(id));

    this.add.image(0, 0, 'bg-sky').setOrigin(0).setScrollFactor(0).setDepth(-100).setDisplaySize(VIEW_W, VIEW_H);
    // Estrellas fijas a la pantalla; el parallax se hace desplazando la textura (no se acaban al cambiar de mundo)
    this.stars = this.add.tileSprite(0, 0, VIEW_W, VIEW_H, 'bg-stars').setOrigin(0).setScrollFactor(0).setDepth(-99);
    this.camTween = null;
    this.camWorld = -1;
    this.sparks = this.add.particles(0, 0, 'spark', { speed: { min: 60, max: 240 }, lifespan: 700, scale: { start: 1.3, end: 0 }, alpha: { start: 1, end: 0 }, blendMode: 'ADD', emitting: false }).setDepth(30);

    // Columnas de cada mundo → ancho en pantallas
    let acc = 0;
    this.screens = WORLDS.map(w => (Math.max(...this.depths(w.nodes).values()) + 1 > 10 ? 2 : 1));
    this.worldX = this.screens.map(s => { const x = acc; acc += s * VIEW_W; return x; });
    WORLDS.forEach((_, wi) => this.buildWorld(wi, fresh));

    const lastIdx = this.nodes.findIndex(n => n.data.id === save.lastNode);
    this.sel = lastIdx >= 0 ? lastIdx : 0;
    this.camWorld = this.nodes[this.sel].world;
    this.camX = this.scrollFor(this.nodes[this.sel]);

    // Textura propia a tamaño real y sin escalar (nítida); flota suavemente en lugar de estirarse
    const key = this.textures.exists('nova-map') ? 'nova-map' : 'nova-s-idle';
    this.marker = this.add.image(0, 0, key).setOrigin(0.5, 1).setDepth(20);
    this.markerBob = this.tweens.addCounter({ from: 0, to: 1, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.inOut' });

    this.buildTopBar();
    this.buildCard();
    this.select(this.sel, false, false);
    this.cameras.main.fadeIn(300, 7, 6, 26);

    // Celebraciones: primero los mundos completados, luego cada reto recién desbloqueado
    if (newWorlds.length || fresh.size) {
      this.busy = true;
      this.time.delayedCall(450, () => this.celebrate(newWorlds, this.nodes.filter(n => n.fresh)));
    }
  }

  /** x de la cámara para ver un reto (en los mundos anchos, centrado en él sin salirse del mundo). */
  private scrollFor(n: MapNode) {
    const x0 = this.worldX[n.world], extra = (this.screens[n.world] - 1) * VIEW_W;
    return Phaser.Math.Clamp(Math.round(n.x - VIEW_W / 2), x0, x0 + extra);
  }

  // ---------------------------------------------------------------- mundo
  /** Columna de cada reto: un paso más que el más lejano de sus requisitos (dentro del mismo mundo). */
  private depths(nodes: NodeData[]) {
    const d = new Map<string, number>();
    for (const n of nodes) {
      const inWorld = n.requires.filter(r => d.has(r));
      d.set(n.id, inWorld.length ? Math.max(...inWorld.map(r => d.get(r)!)) + 1 : 0);
    }
    return d;
  }

  private buildWorld(wi: number, fresh: Set<string>) {
    const w = WORLDS[wi];
    const ox = this.worldX[wi];
    const panelW = MAP_W + (this.screens[wi] - 1) * VIEW_W;
    const col = Phaser.Display.Color.HexStringToColor(w.color).color;

    // Fondo temático del mundo (Pradera Lunar = suelo lunar con cráteres, etc.); los mundos anchos lo repiten en espejo
    let bgKey = `map-bg-${w.theme}`;
    if (this.screens[wi] > 1) { bgKey += `-w${panelW}`; drawMapBg(this, w.theme, wi, panelW, bgKey); }
    this.add.image(ox + MAP_X, MAP_Y, bgKey).setOrigin(0).setDepth(-50);
    const frame = this.add.graphics().setDepth(-49);
    frame.lineStyle(2, col, 0.6); frame.strokeRoundedRect(ox + MAP_X, MAP_Y, panelW, MAP_H, 26);
    txt(this, ox + MAP_X + 22, MAP_Y + 8, `MUNDO ${w.id}`, 13, w.color);
    txt(this, ox + MAP_X + 22, MAP_Y + 23, w.name, 22);
    const done = w.nodes.filter(n => levelRecord(n.id).cleared).length;
    txt(this, ox + MAP_X + panelW - 22, MAP_Y + 10, `${w.nodes.length} retos`, 13, '#d8d0ff').setOrigin(1, 0);
    txt(this, ox + MAP_X + panelW - 22, MAP_Y + 27, `${done} completados`, 13, done ? '#4cff7a' : '#b8b0e0').setOrigin(1, 0);

    // Posiciones: columnas según los requisitos; los retos de una misma columna se reparten en vertical
    const depth = this.depths(w.nodes);
    const D = Math.max(...depth.values()) + 1;
    const x0 = ox + MAP_X + 70, x1 = ox + MAP_X + panelW - 70;
    const cy = (NODE_TOP + NODE_BOT) / 2;
    const pos = new Map<string, Pt>();
    for (let d = 0; d < D; d++) {
      const colNodes = w.nodes.filter(n => depth.get(n.id) === d);
      const k = colNodes.length;
      const gap = k === 2 ? 104 : (NODE_BOT - NODE_TOP) / Math.max(1, k - 1);
      colNodes.forEach((n, j) => pos.set(n.id, {
        x: D === 1 ? (x0 + x1) / 2 : x0 + ((x1 - x0) * d) / (D - 1),
        y: k === 1 ? cy + Math.sin(d * 1.3 + wi) * 34 : cy + (j - (k - 1) / 2) * gap,
      }));
    }

    // Caminos: senderos de puntos de cada requisito a su reto (más brillantes si ya se puede pasar).
    // Los que llevan a un reto recién desbloqueado se dibujan apagados y se encienden en la animación.
    const trails = this.add.graphics().setDepth(-10);
    const inTrails = new Map<string, Pt[][]>();
    for (const n of w.nodes) {
      const b = pos.get(n.id)!;
      for (const r of n.requires) {
        const a = pos.get(r);
        if (!a) continue;
        const pts = this.curve(a, b, depth.get(n.id)! - depth.get(r)!, cy);
        this.paths.set(`${r}>${n.id}`, pts);
        const open = levelRecord(r).cleared && !fresh.has(n.id);
        this.dots(trails, pts, open ? col : 0xd8d0ff, open ? 0.95 : 0.4);
        if (fresh.has(n.id) && levelRecord(r).cleared) inTrails.set(n.id, [...(inTrails.get(n.id) ?? []), pts]);
      }
    }
    // Entrada desde el mundo anterior
    const first = w.nodes[0];
    if (wi > 0) {
      const b = pos.get(first.id)!;
      const pts = this.curve({ x: ox + MAP_X + 8, y: b.y }, b, 1, cy);
      const open = levelRecord(first.requires[0]).cleared;
      this.dots(trails, pts, open && !fresh.has(first.id) ? col : 0xd8d0ff, 0.6);
      if (open && fresh.has(first.id)) inTrails.set(first.id, [...(inTrails.get(first.id) ?? []), pts]);
    }

    w.nodes.forEach((nd, i) => {
      const { x, y } = pos.get(nd.id)!;
      const isFresh = fresh.has(nd.id);
      const unlocked = nodeUnlocked(nd.requires, nd.id) && !isFresh;   // los recién abiertos se ven cerrados hasta su animación
      const rec = levelRecord(nd.id);
      const idx = this.nodes.length;
      // Reto disponible: anillo que late alrededor
      if (unlocked && !rec.cleared) this.ring(x, y, col);
      const img = this.add.image(x, y, NODE_TEX[nd.type]).setInteractive({ useHandCursor: true });
      let lock: Phaser.GameObjects.Image | null = null;
      if (!unlocked) { img.setTint(0x8a84aa).setAlpha(0.6); lock = this.add.image(x + 14, y + 8, 'lock').setScale(0.8).setDepth(1); }
      if (rec.cleared) this.add.image(x + 12, y - 4, 'map-flag').setOrigin(0.15, 1).setDepth(2);
      img.on('pointerdown', () => { if (this.busy) return; if (this.sel === idx) this.play(); else this.select(idx); });
      const labelS = nd.type === 'nivel' ? nd.id : nd.type === 'fortaleza' ? 'Fortaleza' : nd.type === 'castillo' ? '♛ Castillo' : '✈ Nave';
      const label = txt(this, x, y + 20, labelS, 11, unlocked ? '#ffffff' : '#a8a0c8').setOrigin(0.5, 0).setDepth(3);
      // Retos con jefe (fortalezas, naves, castillo): marca de peligro
      if (nd.type !== 'nivel') this.add.image(x + 20, y - 24, 'map-danger').setDepth(3);
      // Retos logrados: estrellas (obligatorios) y moneda (contrarreloj opcional)
      const lv = getLevel(nd.level);
      [rec.cleared, rec.fragments.every(Boolean)].forEach((d, k) => { if (d) this.add.image(x - 22 + k * 11, y - 18, 'fragment').setScale(0.28).setDepth(3); });
      if (timeChallengeDone(nd.id, lv?.parTime)) this.add.image(x - 22 + 22, y - 18, 'coin').setScale(0.34).setDepth(3);
      this.nodes.push({ data: nd, world: wi, index: i, depth: depth.get(nd.id)!, x, y, img, label, lock, color: col, fresh: isFresh, inTrails: inTrails.get(nd.id) ?? [] });
    });
  }

  private ring(x: number, y: number, col: number) {
    const ring = this.add.ellipse(x, y + 4, 66, 38).setStrokeStyle(3, col, 0.9).setDepth(-1);
    this.tweens.add({ targets: ring, scale: 1.18, alpha: 0.2, duration: 900, repeat: -1, ease: 'Sine.out' });
  }

  /** Sendero con una ligera curva (los que saltan columnas se arquean hacia fuera), como lista de puntos. */
  private curve(a: Pt, b: Pt, span: number, cy: number): Pt[] {
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    const bow = span > 1 ? (my <= cy ? -1 : 1) * 46 * (span - 1) : (b.y - a.y) * 0.15;
    const c = new Phaser.Curves.QuadraticBezier(new Phaser.Math.Vector2(a.x, a.y), new Phaser.Math.Vector2(mx, my + bow), new Phaser.Math.Vector2(b.x, b.y));
    return c.getSpacedPoints(Math.max(4, Math.round(c.getLength() / 10))).map(p => ({ x: p.x, y: p.y }));
  }
  private dots(g: Phaser.GameObjects.Graphics, pts: Pt[], color: number, alpha: number) {
    for (const p of pts) { g.fillStyle(0x07061a, 0.5 * alpha); g.fillCircle(p.x + 1, p.y + 1.5, 3.4); }
    for (const p of pts) { g.fillStyle(color, alpha); g.fillCircle(p.x, p.y, 2.6); }
  }

  // ---------------------------------------------------------------- celebraciones (mapa animado)
  private celebrate(worlds: number[], fresh: MapNode[]) {
    const save = load();
    const next = () => {
      const wId = worlds.shift();
      if (wId !== undefined) { this.worldDone(wId, next); return; }
      const n = fresh.shift();
      if (!n) { this.busy = false; return; }
      // un reto de otro mundo (el primero del mundo siguiente): Nova va hasta allí antes de abrirlo
      if (n.world !== this.nodes[this.sel].world) { this.select(this.nodes.indexOf(n), false); this.time.delayedCall(900, () => this.unlockAnim(n, next)); }
      else this.unlockAnim(n, next);
    };
    save.seenUnlocked = [...new Set([...(save.seenUnlocked ?? []), ...fresh.map(n => n.data.id)])];
    save.seenWorlds = [...new Set([...(save.seenWorlds ?? []), ...worlds])];
    persist();
    next();
  }

  /** «¡Mundo completado!»: cartel y fuegos artificiales sobre el mapa. */
  private worldDone(id: number, then: () => void) {
    const w = WORLDS[id - 1];
    const cx = VIEW_W / 2, cy = MAP_Y + MAP_H / 2;
    const p = panel(this, cx - 250, cy - 52, 500, 104, 0.92, Phaser.Display.Color.HexStringToColor(w.color).color).setScrollFactor(0).setDepth(150).setAlpha(0);
    const t1 = txt(this, cx, cy - 18, `¡MUNDO ${w.id} COMPLETADO!`, 30, w.color).setOrigin(0.5).setScrollFactor(0).setDepth(151).setAlpha(0);
    const t2 = txt(this, cx, cy + 22, `${w.name}: todos los retos superados`, 15).setOrigin(0.5).setScrollFactor(0).setDepth(151).setAlpha(0);
    this.tweens.add({ targets: [p, t1, t2], alpha: 1, duration: 250 });
    this.tweens.add({ targets: t1, scale: { from: 0.6, to: 1 }, duration: 450, ease: 'Back.out' });
    Sfx.clear();
    for (let k = 0; k < 7; k++) this.time.delayedCall(150 + k * 260, () => {
      const x = this.camX + 120 + Math.random() * (VIEW_W - 240), y = MAP_Y + 40 + Math.random() * (MAP_H - 80);
      this.sparks.setParticleTint([0xffe08a, 0x7ff6ff, 0xff7ab0, 0x4cff7a][k % 4]);
      this.sparks.explode(28, x, y);
      Sfx.portalLight(k);
    });
    this.time.delayedCall(2400, () => this.tweens.add({ targets: [p, t1, t2], alpha: 0, duration: 300, onComplete: () => { p.destroy(); t1.destroy(); t2.destroy(); then(); } }));
  }

  /** Reto recién desbloqueado: el sendero se enciende hasta él, el candado salta y el reto se ilumina. */
  private unlockAnim(n: MapNode, then: () => void) {
    const g = this.add.graphics().setDepth(-9);
    const all = n.inTrails;
    const total = Math.max(1, ...all.map(p => p.length));
    const dur = 420;
    let drawn = 0;
    const tw = this.tweens.addCounter({
      from: 0, to: total, duration: all.length ? dur : 1,
      onUpdate: t => {
        const k = Math.floor(t.getValue() ?? 0);
        for (; drawn <= k && drawn < total; drawn++) for (const pts of all) {
          const p = pts[Math.min(drawn, pts.length - 1)];
          g.fillStyle(0x07061a, 0.48); g.fillCircle(p.x + 1, p.y + 1.5, 3.4);
          g.fillStyle(n.color, 0.95); g.fillCircle(p.x, p.y, 2.6);
        }
      },
      onComplete: () => {
        // candado fuera
        if (n.lock) {
          const lk = n.lock;
          this.tweens.add({ targets: lk, y: lk.y - 26, angle: 40, alpha: 0, scale: 1.3, duration: 380, ease: 'Quad.out', onComplete: () => lk.destroy() });
          n.lock = null;
        }
        n.img.clearTint().setAlpha(1);
        this.tweens.add({ targets: n.img, scale: { from: 1.35, to: 1 }, duration: 420, ease: 'Back.out' });
        n.label.setColor('#ffffff');
        this.sparks.setParticleTint(0xffe08a); this.sparks.explode(18, n.x, n.y);
        this.ring(n.x, n.y, n.color);
        Sfx.powerup();
        n.fresh = false;
        if (this.nodes[this.sel] === n) this.select(this.sel, false, false);   // refresca la ficha
        this.time.delayedCall(500, then);
      },
    });
    void tw;
  }

  // ---------------------------------------------------------------- barra superior
  private buildTopBar() {
    const r = getRun(this);
    panel(this, 12, 6, VIEW_W - 24, TOP_H, 0.6).setScrollFactor(0).setDepth(100);
    const y = 6 + TOP_H / 2;
    const t = (x: number, s: string, col = '#ffffff') => txt(this, x, y, s, 15, col).setOrigin(0, 0.5).setScrollFactor(0).setDepth(101);
    t(28, 'MAPA ESTELAR', '#7ff6ff');
    t(160, `Vidas ×${r.lives}`);
    t(255, `Astrocitos ×${wallet()}`);
    t(385, `Puntos ${String(r.score).padStart(7, '0')}`);
    r.cards.forEach((k, i) => this.add.image(548 + i * 22, y, `card-${k}`).setScale(0.32).setScrollFactor(0).setDepth(101));
    txt(this, VIEW_W - 28, y, '←↑↓→ elegir · Q/E mundo · Enter jugar · T tienda · O opciones', 12, '#b8b0e0', { strokeThickness: 0 })
      .setOrigin(1, 0.5).setScrollFactor(0).setDepth(101);
  }

  // ---------------------------------------------------------------- ficha del reto
  private buildCard() {
    const D = 100, y = CARD_Y, h = VIEW_H - y - 6;
    const fix = <T extends Phaser.GameObjects.Components.ScrollFactor & Phaser.GameObjects.Components.Depth>(o: T, d = D + 1) => { o.setScrollFactor(0); o.setDepth(d); return o; };
    fix(panel(this, 16, y, VIEW_W - 32, h, 0.88), D);
    const thumb = fix(this.add.graphics());
    const soon = fix(txt(this, VIEW_W / 2, y + 34, '', 14, '#b8b0e0').setOrigin(0.5), D + 2);
    const top = y + 70;
    // separadores de las tres columnas
    const sep = fix(this.add.graphics());
    sep.lineStyle(1, 0x7ff6ff, 0.25); sep.lineBetween(340, top, 340, y + h - 10); sep.lineBetween(640, top, 640, y + h - 10);
    // 1) reto: mundo, nombre, tipo y requisitos
    const worldTitle = fix(txt(this, 36, top, '', 11, '#7ff6ff'));
    const name = fix(txt(this, 36, top + 14, '', 18));
    const type = fix(txt(this, 36, top + 38, '', 12, '#ffc21f'));
    const req = fix(txt(this, 36, top + 56, '', 11, '#d8d0ff', { strokeThickness: 0, wordWrap: { width: 290 } }));
    // 2) retos del nivel
    fix(txt(this, 356, top, 'RETOS', 11, '#7ff6ff'));
    const info = [0, 1, 2, 3].map(i => fix(txt(this, 356, top + 18 + i * 19, '', 12.5, '#ffffff', { strokeThickness: 0 })));
    // 3) últimos 3 logros conseguidos en este reto
    fix(txt(this, 656, top, 'ÚLTIMOS LOGROS', 11, '#ffc21f'));
    const logs = [0, 1, 2].map(i => fix(txt(this, 656, top + 18 + i * 25, '', 12, '#ffffff', { strokeThickness: 0 })));
    const logTimes = [0, 1, 2].map(i => fix(txt(this, 924, top + 20 + i * 25, '', 10.5, '#8a84aa', { strokeThickness: 0 }).setOrigin(1, 0)));
    // tarjetas ganadas al cruzar el portal (cuadradas, la más reciente a la izquierda)
    const cardsLabel = fix(txt(this, 656, top + 104, 'TARJETAS', 11, '#7ff6ff'));
    const cards = [0, 1, 2, 3, 4].map(i => fix(this.add.image(752 + i * 34, top + 110, 'card-star').setScale(0.62).setVisible(false)));
    this.card = { name, type, req, worldTitle, info, logs, logTimes, thumb, soon, cards, cardsLabel };
  }

  private drawThumb(nd: NodeData, unlocked: boolean) {
    const g = this.card.thumb; g.clear();
    const lv = getLevel(nd.level);
    const X = 32, Y = CARD_Y + 8, maxW = VIEW_W - 64, H = 54;
    g.fillStyle(0x07061a, 0.9); g.fillRoundedRect(X, Y, maxW, H, 8);
    if (!lv) { this.card.soon.setText(unlocked ? 'Próximamente: este nivel aún no está construido' : '🔒 Cumple los requisitos para desbloquear este reto'); return; }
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

  /** Elige un reto. Dentro del mismo mundo, Nova camina hasta él por el sendero (walk = false: aparece allí). */
  private select(i: number, sound = true, walk = true) {
    const prev = this.nodes[this.sel];
    this.sel = Phaser.Math.Clamp(i, 0, this.nodes.length - 1);
    const n = this.nodes[this.sel];
    if (sound) Sfx.move();
    const to = { x: Math.round(n.x), y: Math.round(n.y - 6) };
    if (walk && prev && prev !== n && prev.world === n.world) this.walkTo(prev, n, to);
    else { this.walk?.stop(); this.walk = null; this.marker.setTexture('nova-map').setPosition(to.x, to.y); this.markerY = to.y; }
    if (n.world !== this.camWorld || this.screens[n.world] > 1) this.slideTo(n);
    const w = WORLDS[n.world];
    const lv = getLevel(n.data.level);
    const rec = levelRecord(n.data.id);
    const unlocked = nodeUnlocked(n.data.requires, n.data.id) && !n.fresh;
    const c = this.card;
    c.worldTitle.setText(`MUNDO ${w.id} · ${w.name.toUpperCase()}`);
    c.name.setText(`${n.data.id}  ${n.data.name}`);
    // Tipo · dificultad (1-10, en 5 puntos) · jefe
    const dif = lv?.difficulty ?? 1;
    const dots = '●'.repeat(Math.ceil(dif / 2)) + '○'.repeat(5 - Math.ceil(dif / 2));
    const boss = bossName(n.data, w.id);
    c.type.setText(`${TYPE_LABEL[n.data.type]}  ·  ${dots}${boss ? `  ·  Jefe: ${boss}` : ''}`);
    c.type.setColor(n.data.type === 'nivel' ? '#ffc21f' : '#ff7ab0');
    // Requisitos: ✔ cumplido · ○ pendiente
    if (!n.data.requires.length) {
      c.req.setText('Punto de partida: sin requisitos').setColor('#4cff7a');
    } else {
      const parts = n.data.requires.map(id => `${levelRecord(id).cleared ? '✔' : '○'} ${id} ${findNode(id)?.name ?? ''}`);
      const warp = load().warps?.includes(n.data.id) ? '  ·  ✦ abierto por un atajo' : '';
      c.req.setText(`Requiere: ${parts.join('  ·  ')}${warp}`).setColor(unlocked ? '#4cff7a' : '#ffb36a');
    }
    // Retos del nivel
    const fr = rec.fragments.filter(Boolean).length;
    const par = lv?.parTime;
    const mark = (b: boolean) => (b ? '✔' : '○');
    const timeOk = timeChallengeDone(n.data.id, par);
    c.info[0].setText(`${mark(rec.cleared)}  Completar el nivel`).setColor(rec.cleared ? '#4cff7a' : '#ffffff');
    c.info[1].setText(`${mark(fr === 3)}  Fragmentos estelares ${fr}/3`).setColor(fr === 3 ? '#4cff7a' : '#ffffff');
    c.info[2].setText(`${timeOk ? '★' : '○'}  Opcional: contrarreloj${par ? ` < ${par} s` : ''}`).setColor(timeOk ? '#ffc21f' : '#b8b0e0');
    c.info[3].setText(rec.bestTime !== null ? `Mejor tiempo ${rec.bestTime} s · Récord ${rec.bestScore}` : '').setColor('#d8d0ff');
    // Últimos logros
    const logs = recentAchievements(n.data.id, 3);
    c.logs.forEach((t, k) => t.setText(logs[k] ? `• ${logs[k].text}` : k === 0 ? 'Aún no hay logros en este reto' : '').setColor(logs[k] ? '#ffffff' : '#8a84aa'));
    c.logTimes.forEach((t, k) => t.setText(logs[k] ? this.ago(logs[k].t) : ''));
    const won = recentCards(n.data.id, c.cards.length);
    c.cards.forEach((img, k) => { img.setVisible(!!won[k]); if (won[k]) img.setTexture(`card-${won[k]}`); });
    c.cardsLabel.setText(won.length ? 'TARJETAS' : 'TARJETAS  —').setColor(won.length ? '#7ff6ff' : '#8a84aa');
    this.drawThumb(n.data, unlocked);
  }

  /** Nova camina del reto a al b: por su sendero si lo hay (en cualquier sentido); si no, en línea recta. */
  private walkTo(a: MapNode, b: MapNode, to: Pt) {
    const from = { x: this.marker.x, y: this.walk ? this.marker.y : this.markerY };
    let pts: Pt[] | undefined;
    if (!this.walk) {
      pts = this.paths.get(`${a.data.id}>${b.data.id}`) ?? this.paths.get(`${b.data.id}>${a.data.id}`)?.slice().reverse();
      if (pts) pts = pts.map(p => ({ x: p.x, y: p.y - 6 }));
    }
    this.walk?.stop();
    if (!pts) pts = [from, to];
    pts = [from, ...pts.slice(1, -1), to];
    // longitudes acumuladas
    const acc = [0];
    for (let k = 1; k < pts.length; k++) acc.push(acc[k - 1] + Math.hypot(pts[k].x - pts[k - 1].x, pts[k].y - pts[k - 1].y));
    const L = acc[acc.length - 1];
    if (L < 2) { this.marker.setPosition(to.x, to.y); this.markerY = to.y; this.walk = null; return; }
    this.walk = this.tweens.addCounter({
      from: 0, to: L, duration: Math.min(900, (L / WALK_SPEED) * 1000), ease: 'Sine.inOut',
      onUpdate: t => {
        const d = t.getValue() ?? 0;
        let k = 1; while (k < acc.length - 1 && acc[k] < d) k++;
        const f = (d - acc[k - 1]) / Math.max(0.001, acc[k] - acc[k - 1]);
        const x = pts![k - 1].x + (pts![k].x - pts![k - 1].x) * f, y = pts![k - 1].y + (pts![k].y - pts![k - 1].y) * f;
        if (Math.abs(x - this.marker.x) > 0.3) this.marker.setFlipX(x < this.marker.x);
        this.marker.setPosition(Math.round(x), Math.round(y));
        const fr = `nova-map-walk${Math.floor(d / 12) % 4}`;
        if (this.textures.exists(fr)) this.marker.setTexture(fr);
      },
      onComplete: () => { this.walk = null; this.marker.setTexture('nova-map').setFlipX(false).setPosition(to.x, to.y); this.markerY = to.y; },
    });
  }

  /** Desliza la cámara hasta el reto (otro mundo, o dentro de un mundo ancho) con aceleración y frenado suaves. */
  private slideTo(n: MapNode) {
    const to = this.scrollFor(n);
    this.camWorld = n.world;
    if (Math.abs(to - this.camX) < 1) return;
    this.camTween?.stop();
    const dist = Math.abs(to - this.camX) / VIEW_W;
    this.camTween = this.tweens.add({
      targets: this, camX: to,
      duration: 450 + Math.min(dist, 4) * 180,
      ease: 'Sine.InOut',
      onComplete: () => { this.camTween = null; },
    });
  }

  private ago(t: number) {
    const m = Math.floor((Date.now() - t) / 60000);
    if (m < 1) return 'ahora';
    if (m < 60) return `hace ${m} min`;
    if (m < 60 * 24) return `hace ${Math.floor(m / 60)} h`;
    return new Date(t).toLocaleDateString('es');
  }

  /** Mueve la selección al reto más cercano en esa dirección; en los bordes pasa al mundo vecino. */
  private move(dx: number, dy: number) {
    const cur = this.nodes[this.sel];
    let best = -1, bestScore = Infinity;
    this.nodes.forEach((n, i) => {
      if (n.world !== cur.world || i === this.sel) return;
      const vx = n.x - cur.x, vy = n.y - cur.y;
      const along = vx * dx + vy * dy;
      if (along <= 4) return;
      const score = along + Math.abs(vx * dy - vy * dx) * 2;
      if (score < bestScore) { bestScore = score; best = i; }
    });
    if (best >= 0) { this.select(best); return; }
    if (dx) this.jumpWorld(dx);
  }

  private jumpWorld(dw: number) {
    const cur = this.nodes[this.sel].world;
    const w = Phaser.Math.Clamp(cur + dw, 0, WORLDS.length - 1);
    if (w === cur) return;
    const inW = this.nodes.map((n, i) => ({ n, i })).filter(o => o.n.world === w);
    this.select((dw > 0 ? inW[0] : inW[inW.length - 1]).i);
  }

  private play() {
    if (this.leaving) return;
    const n = this.nodes[this.sel];
    if (!nodeUnlocked(n.data.requires, n.data.id) || n.fresh || !getLevel(n.data.level)) {
      Sfx.bump();
      shake(this.cameras.main, 120, 0.004);
      return;
    }
    this.leaving = true;
    Sfx.select();
    this.walk?.stop(); this.walk = null;
    this.marker.setTexture('nova-map').setFlipX(false).setPosition(Math.round(n.x), Math.round(n.y - 6));
    const s = load(); s.lastNode = n.data.id;
    // salida rápida (≈0,2 s); el nivel entra con su propio fundido suave
    this.tweens.add({ targets: this.marker, y: this.marker.y - 24, alpha: 0, duration: 200, ease: 'Quad.in' });
    this.cameras.main.fadeOut(220, 7, 6, 26);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Game', { levelId: n.data.level }));
  }

  update(_t: number) {
    this.controls.update();
    if (!this.leaving && !this.busy) {
      const c = this.controls;
      if (c.rightPressed) this.move(1, 0);
      if (c.leftPressed) this.move(-1, 0);
      if (c.downPressed) this.move(0, 1);
      if (c.upPressed) this.move(0, -1);
      if (c.nextWorldPressed) this.jumpWorld(1);
      if (c.prevWorldPressed) this.jumpWorld(-1);
      if (c.confirmPressed) this.play();
      if (c.shopPressed) {
        Sfx.select();
        this.scene.launch('Shop');
        this.scene.pause();
        return;
      }
      if (c.optionsPressed) {
        Sfx.select();
        this.scene.launch('Options', { from: this.scene.key });
        this.scene.pause();
        return;
      }
      if (c.backPressed) {
        this.leaving = true;
        this.cameras.main.fadeOut(300, 7, 6, 26);
        this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Title'));
      }
    }
    // Nova flota arriba y abajo en píxeles enteros (así no se emborrona); al caminar no
    if (!this.leaving && !this.walk) this.marker.y = this.markerY - Math.round(this.markerBob.getValue()! * 4);
    // Scroll lateral (camX lo anima slideTo) y parallax de las estrellas
    this.cameras.main.scrollX = this.camX;
    this.stars.tilePositionX = this.camX * 0.12 + _t * 0.002;
  }
}
