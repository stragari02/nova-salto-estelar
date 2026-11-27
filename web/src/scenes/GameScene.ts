import Phaser from 'phaser';
import { TILE, VIEW_W, VIEW_H, SCORES, PLAYER, START_LIVES, LOOP, CAMERA } from '../config';
import { TileWorld, T, isBumpable, isSolid, overlap } from '../physics/TileWorld';
import { TimedTiles, MotorEnv, geyserPhase, autoScrollSpeed, autoScrollX, scrollBounds } from '../physics/Mechanics';
import { Trap, buildTraps, trapHit, applyTrapTiles, laserPhase, spikesPhase, barBalls } from '../physics/Traps';
import { Prensa } from '../entities/Prensa';
import { Controls } from '../input/Controls';
import { setTouchMode } from '../input/Touch';
import { Player, Power } from '../entities/Player';
import { Enemy, Chatarrin, Blindo, Garfio, Bolido } from '../entities/Enemies';
import { Pua, Medusa, Mecano, Ovni, Cannon, Zorg, Gloop, Parpadeo, Cabezon, Lagarton, Raptoide, Camaleon, Projectile, ensureEnemyFx } from '../entities/NewEnemies';
import { PowerUp, Plasma, PowerKind, Eco } from '../entities/Items';
import { Portal } from '../entities/Portal';
import { Boss, bossFor } from '../entities/Boss';
import { Sfx } from '../audio/Sfx';
import { Music, trackForTheme } from '../audio/Music';
import { shake } from '../data/settings';
import { getLevel, LevelData } from '../data/levels';
import { load, persist, levelRecord, hasUpgrade } from '../data/save';
import { getRun, getAttempt, clearAttempt, newRun, RunState, AttemptState } from '../data/run';
import { TILE_GROUND_FILL } from '../art/TextureFactory';
import { txt, panel, spaceBackground, skyStreaks, achievementToasts } from '../ui/ui';
import { checkAchievements, noteSecret } from '../data/achievements';

const CHAR_TILE: Record<string, T> = {
  G: T.Ground, B: T.Brick, '?': T.BoxCoin, M: T.BoxPower, U: T.BoxLife, K: T.BoxMulti,
  S: T.Solid, '=': T.Platform, '[': T.SiloTop, '{': T.SiloBody,
  J: T.Bounce, L: T.Lava,
  // mecánicas de cada mundo
  '~': T.Water, A: T.Quicksand, V: T.Geyser, c: T.Cloud, C: T.Crumble, '<': T.ConvL, '>': T.ConvR,
  H: T.Hidden,   // secreto: bloque oculto con vida extra
};
/** Ancho de una sala bonus (tiles): una pantalla. */
const ROOM_W = 25;
/** Jefes en el mapa ASCII. */
const CARDS = ['star', 'planet', 'rocket'];
/** Último reto: el Castillo del Rey Gremlin. Al superarlo se ve el final del juego. */
const FINAL_LEVEL = '8-C';
/** Campo de fuerza: duración (s) y radio de la burbuja (px). */
const SHIELD_TIME = 5;
const SHIELD_R = 40;

interface Fragment { img: Phaser.GameObjects.Image; idx: number; x: number; y: number; taken: boolean }

export class GameScene extends Phaser.Scene {
  world!: TileWorld;
  player!: Player;
  state: 'play' | 'paused' | 'clear' | 'over' = 'play';
  stats = load().stats;

  private level!: LevelData;
  private run!: RunState;
  private attempt!: AttemptState;
  private controls!: Controls;
  private layer!: Phaser.Tilemaps.TilemapLayer;
  enemies: Enemy[] = [];
  private powerups: PowerUp[] = [];
  private plasmas: Plasma[] = [];
  private coins = new Map<number, Phaser.GameObjects.Image>();
  private fragments: Fragment[] = [];
  private multi = new Map<number, { count: number; t: number }>();
  private camX = 0;
  private lookAhead = 0;
  private timeLeft = 300;
  private start = { x: 0, y: 0 };
  private beacon: { img: Phaser.GameObjects.Image; x: number; y: number } | null = null;
  private portal: Portal | null = null;
  private cardIdx = 0; private cardT = 0;
  /** Jefe del nivel (si hay): el portal está oculto hasta derrotarlo. */
  private boss: Boss | null = null;
  private portalLocked = false;
  private bossUi: { name: Phaser.GameObjects.Text; bar: Phaser.GameObjects.Graphics } | null = null;
  /** Enemigos creados durante la actualización (disparos, refuerzos): se añaden al empezar el siguiente paso. */
  private pendingEnemies: Enemy[] = [];
  private tilesKey = 'tiles';
  /** Secretos: ancho del nivel (px), sala bonus a su derecha, silos que la conectan y Portal de salto. */
  private mainW = 0;
  private room: { x0: number; entry: [number, number]; exit: [number, number]; roomExit: [number, number] | null; drop: [number, number] } | null = null;
  private inRoom = false;
  private pipe: { phase: 'down' | 'up'; t: number; to: 'room' | 'main' } | null = null;
  private warp: { x: number; foot: number; to: string; parts: Phaser.GameObjects.GameObject[]; swirl: Phaser.GameObjects.Image } | null = null;
  private siloHint: Phaser.GameObjects.Text | null = null;
  /** ECO, el robot compañero (poder 2) */
  private eco!: Eco;
  /** Campo de fuerza: segundos restantes, burbuja y barra de tiempo */
  private shieldT = 0;
  private shieldSprite!: Phaser.GameObjects.Image;
  private shieldBar!: Phaser.GameObjects.Graphics;
  private bg!: (x: number, t: number) => void;
  private streaks!: (dt: number) => void;
  private fx!: { spark: Phaser.GameObjects.Particles.ParticleEmitter; dust: Phaser.GameObjects.Particles.ParticleEmitter; debris: Phaser.GameObjects.Particles.ParticleEmitter };
  private hud!: {
    score: Phaser.GameObjects.Text; coins: Phaser.GameObjects.Text; lives: Phaser.GameObjects.Text;
    time: Phaser.GameObjects.Text; frags: Phaser.GameObjects.Image[]; pm: Phaser.GameObjects.Graphics; pBadge: Phaser.GameObjects.Text;
    pwIcon: Phaser.GameObjects.Image; pwX2: Phaser.GameObjects.Text;
  };
  private hudCache = { score: -1, coins: -1, lives: -1, time: -1, pm: -1, pw: -1 };
  private pauseUi: Phaser.GameObjects.Container | null = null;
  private keyQ!: Phaser.Input.Keyboard.Key;

  constructor() { super('Game'); }

  init(data: { levelId: string }) {
    this.level = getLevel(data.levelId)!;
    this.state = 'play';
    this.enemies = []; this.powerups = []; this.plasmas = [];
    this.coins = new Map(); this.fragments = []; this.multi = new Map();
    this.beacon = null; this.portal = null; this.pauseUi = null;
    this.boss = null; this.portalLocked = false; this.bossUi = null; this.pendingEnemies = [];
    this.playerGone = false; this.clearT = 0; this.clearStage = 0; this.camX = 0; this.lookAhead = 0;
    this.room = null; this.inRoom = false; this.pipe = null; this.warp = null; this.siloHint = null; this.freezeT = 0;
    this.hudCache = { score: -1, coins: -1, lives: -1, time: -1, pm: -1, pw: -1 };
    this.stats = load().stats;
  }

  create() {
    this.run = getRun(this);
    this.attempt = getAttempt(this, this.level.id);
    this.controls = new Controls(this);
    setTouchMode('game');
    this.keyQ = this.input.keyboard!.addKey('Q');
    this.timeLeft = this.level.time;
    this.cameras.main.setBackgroundColor('#0b0a2e');
    // Fondo con la temática del mundo (Pradera Lunar: valle lunar con la Tierra en el cielo)
    this.bg = spaceBackground(this, VIEW_W, VIEW_H, { theme: this.level.theme });
    // Estrellas fugaces y cometas, menos frecuentes que en la pantalla de inicio
    this.streaks = skyStreaks(this, VIEW_W, [6, 14], 4);
    this.buildLevel();

    // Reaparición en la baliza intermedia
    let sx = this.start.x, sy = this.start.y;
    if (this.attempt.checkpoint && this.beacon) {
      sx = this.beacon.x; sy = this.beacon.y;
      this.beacon.img.setTexture('beacon-on');
    }
    this.player = new Player(this, sx, sy, this.run.power);
    this.eco = new Eco(this);
    this.shieldT = 0;
    this.shieldSprite = this.add.image(0, 0, 'campo-0').setDepth(22).setVisible(false);
    this.shieldBar = this.add.graphics().setScrollFactor(0).setDepth(101);
    this.magnet = hasUpgrade('iman');
    // Campo de fuerza al empezar: comprado en la Estación de Kai (5 s) o mejora «Campo de entrada» (3 s)
    if (this.run.startShield) { this.run.startShield = false; this.startShield(); }
    else if (hasUpgrade('campo')) this.startShield(3);
    this.camX = Phaser.Math.Clamp(sx - VIEW_W * 0.4, 0, this.mainW - VIEW_W);
    this.autoScroll = null;
    if (this.level.kind === 'nave') {
      const maxX = this.mainW - VIEW_W;
      const stop =this.boss ? Phaser.Math.Clamp(this.boss.cx - TILE * 14, 0, maxX) : maxX;
      if (stop > this.camX) this.autoScroll = { speed: autoScrollSpeed(this.level.difficulty ?? 5), stop, camX0: this.camX, t: 0 };
    }

    this.fx = {
      spark: this.add.particles(0, 0, 'spark', { speed: { min: 60, max: 220 }, lifespan: 450, scale: { start: 1.2, end: 0 }, alpha: { start: 1, end: 0 }, blendMode: 'ADD', emitting: false }).setDepth(30),
      dust: this.add.particles(0, 0, 'spark', { speed: { min: 10, max: 60 }, angle: { min: 200, max: 340 }, lifespan: 380, scale: { start: 0.9, end: 0 }, alpha: { start: 0.6, end: 0 }, tint: 0xd8c8ff, emitting: false }).setDepth(19),
      debris: this.add.particles(0, 0, 'debris', { speed: { min: 180, max: 320 }, angle: { min: 220, max: 320 }, gravityY: 1500, lifespan: 1100, rotate: { start: 0, end: 540 }, scale: { start: 1, end: 0.6 }, emitting: false }).setDepth(30),
    };
    this.buildHud();
    // Entrada suave: construir el nivel cuesta ~60 ms en el primer frame; si el fundido empezara ya,
    // ese salto se comería parte de la animación (se vería a tirones). La pantalla empieza oscura
    // y el fundido arranca dos frames después, cuando el juego ya va fluido.
    const cover = this.add.rectangle(0, 0, VIEW_W, VIEW_H, 0x07061a).setOrigin(0).setScrollFactor(0).setDepth(1000);
    this.entryCover = cover;
    this.events.once('update', () => this.events.once('update', () => {
      this.tweens.add({ targets: cover, alpha: 0, duration: 220, ease: 'Sine.out', onComplete: () => { cover.destroy(); this.entryCover = null; } });
    }));
    this.showBanner();
    this.hintQueue = []; this.hintBusy = false; this.hintScanT = 0;
    // primera pista: correr (tras el cartel del nivel)
    this.time.delayedCall(1900, () => this.hint('correr', 'Mantén X o Shift (botón B) para correr: saltarás más lejos'));
    Music.play(trackForTheme(this.level.theme));
    // al volver del menú de Opciones (abierto desde la pausa) la música sigue baja
    const onResume = () => { if (this.state === 'paused') Music.duck(true); };
    this.events.on('resume', onResume);
    this.events.once('shutdown', () => this.events.off('resume', onResume));
  }

  // ---------------------------------------------------------------- construcción del nivel
  private buildLevel() {
    let rows = this.level.rows;
    const W0 = Math.max(...rows.map(r => r.length));
    this.mainW = W0 * TILE;
    // Sala bonus secreta: se coloca a la derecha del nivel, tras una columna sólida (la cámara no la enseña)
    const bn = this.level.bonus;
    if (bn && bn.rows.length === rows.length) {
      const x0 = W0 + 1;
      rows = rows.map((r, y) => r.padEnd(W0, ' ') + 'S' + bn.rows[y].padEnd(ROOM_W, 'S').slice(0, ROOM_W));
      let roomExit: [number, number] | null = null;
      bn.rows.forEach((r, y) => { const i = r.indexOf('['); if (i >= 0 && !roomExit) roomExit = [x0 + i, y]; });
      const firstAir = bn.rows.findIndex((r, y) => y > 0 && r[3] === ' ');
      this.room = { x0: x0 * TILE, entry: bn.entry, exit: bn.exit, roomExit, drop: [x0 + 3, Math.max(0, firstAir)] };
    }
    const H = rows.length, W = Math.max(...rows.map(r => r.length));
    this.world = new TileWorld(W, H);
    const map = this.make.tilemap({ tileWidth: TILE, tileHeight: TILE, width: W, height: H });
    // Tileset del tema (suelo de arena, hielo, metal…); la Pradera Lunar usa el base
    this.tilesKey = this.textures.exists(`tiles-${this.level.theme}`) ? `tiles-${this.level.theme}` : 'tiles';
    const ts = map.addTilesetImage('tiles', this.tilesKey, TILE, TILE, 0, 0)!;
    this.layer = map.createBlankLayer('main', ts)!.setDepth(10);
    // Agua y arena movediza se dibujan DELANTE de Nova (se ve sumergida / hundiéndose)
    this.frontLayer = map.createBlankLayer('front', ts)!.setDepth(24);
    // Mecánicas del mundo
    this.geysers = [];
    this.cannons = []; this.hiddenTiles = [];
    ensureEnemyFx(this);
    this.timedSprites = new Map();
    this.timed = new TimedTiles(this.world, (tx, ty, st) => this.onTimedTile(tx, ty, st));
    this.mechEnv = {
      slippery: this.level.theme === 'hielo',
      time: 0,
      stepOn: (tx, ty) => this.timed.stepOn(tx, ty),
    };

    let fragIdx = 0;
    const prensas: [number, number][] = [];
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const ch = rows[y][x] ?? ' ';
        const t = CHAR_TILE[ch];
        if (t !== undefined) { this.world.set(x, y, t); continue; }
        const px = x * TILE + TILE / 2, foot = (y + 1) * TILE;
        switch (ch) {
          case 'o': this.coins.set(y * W + x, this.add.image(px, y * TILE + TILE / 2, 'coin').setDepth(12)); break;
          case '*': {
            const idx = fragIdx++;
            const taken = this.attempt.fragments[idx];
            const img = this.add.image(px, y * TILE + TILE / 2, 'fragment').setDepth(12).setAlpha(taken ? 0.25 : 1);
            this.tweens.add({ targets: img, y: img.y - 5, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
            this.fragments.push({ img, idx, x: x * TILE, y: y * TILE, taken });
            break;
          }
          case 'e': this.enemies.push(new Chatarrin(this, px, foot)); break;
          case 'g': this.enemies.push(new Blindo(this, px, foot)); break;
          case 'w': this.enemies.push(new Blindo(this, px, foot, true)); break;
          case 'b': this.enemies.push(new Bolido(this, px, foot - 8)); break;
          case 'p': this.enemies.push(new Garfio(this, x * TILE + TILE / 2, (y + 1) * TILE)); break; // sobre el silo de esa columna
          // enemigos nuevos (arte/enemigos, hojas 08 y 09)
          case 'u': this.enemies.push(new Pua(this, px, foot)); break;
          case 'm': this.world.set(x, y, T.Water); this.enemies.push(new Medusa(this, px, foot)); break;   // su casilla también es agua
          case 'k': this.enemies.push(new Mecano(this, px, foot)); break;
          case 'v': this.enemies.push(new Ovni(this, px, foot)); break;
          case 'z': this.enemies.push(new Zorg(this, px, foot)); break;
          case 'j': this.enemies.push(new Gloop(this, px, foot)); break;
          case 't': this.enemies.push(new Parpadeo(this, px, foot)); break;
          case 'q': this.enemies.push(new Cabezon(this, px, foot)); break;
          case 'l': this.enemies.push(new Lagarton(this, px, foot)); break;
          case 'r': this.enemies.push(new Raptoide(this, px, foot)); break;
          case 'y': this.enemies.push(new Camaleon(this, px, foot)); break;
          case 'h': {
            // Blindo colgado: el cable sale del primer techo sólido por encima
            let cy = y; while (cy > 0 && !isSolid(CHAR_TILE[rows[cy - 1][x] ?? ' '] ?? T.Empty)) cy--;
            this.enemies.push(new Blindo(this, px, foot, false, cy * TILE));
            break;
          }
          case 'W': prensas.push([x, y]); break;   // Prensa Meteoro (se crea al final: necesita el suelo de debajo)
          case 'n':
            // Cañón de Bólidos: 2 tiles sólidos e invisibles (se ve el sprite)
            this.world.set(x, y, T.Solid); this.world.set(x, y - 1, T.Solid);
            this.hiddenTiles.push([x, y], [x, y - 1]);
            this.cannons.push(new Cannon(this, px, foot, (this.level.difficulty ?? 1) >= 8));
            break;
          case 'P': this.start = { x: px, y: foot }; break;
          case 'R': this.beacon = { img: this.add.image(px, foot, 'beacon-off').setOrigin(0.5, 1).setDepth(8), x: px, y: foot }; break;
          case 'F': this.portal = new Portal(this, px, foot); break;
          case '&': if (this.level.bonus?.warp) this.makeWarp(px, foot, this.level.bonus.warp); break;
          case 'X': case 'Y': case 'Z':
            this.boss = new Boss(this, px, foot, bossFor(ch, parseInt(this.level.id, 10) || 1, this.level.name), parseInt(this.level.id, 10) || 1);
            this.enemies.push(this.boss);
            break;
        }
      }
    }
    if (this.boss && this.portal) { this.portal.setHidden(true); this.portalLocked = true; }
    for (const [x, y] of prensas) this.enemies.push(new Prensa(this, x, y));
    // Trampas de fortaleza: los pinchos son suelo; el pivote de la barra, un bloque (se dibuja con su sprite)
    applyTrapTiles(this.world, rows, T.Ground, T.Solid);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (rows[y][x] === 'O') this.hiddenTiles.push([x, y]);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) this.renderTile(x, y);
    for (const [x, y] of this.hiddenTiles) this.layer.removeTileAt(x, y);
    this.setupTraps(rows);
    // Géiseres: chorro de vapor encima de cada uno (se ve al avisar y en la erupción)
    if (!this.textures.exists('geyser-jet')) {
      const g = this.make.graphics({}, false);
      for (let i = 0; i < 24; i++) { g.fillStyle(i % 3 ? 0xffffff : 0xffe2b0, 0.55 - i * 0.018); g.fillEllipse(16, 150 - i * 6, 30 - i * 0.5, 26); }
      g.fillStyle(0xffb040, 0.6); g.fillEllipse(16, 152, 20, 14);
      g.generateTexture('geyser-jet', 32, 160); g.destroy();
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (this.world.get(x, y) === T.Geyser) {
      const jet = this.add.image(x * TILE + TILE / 2, y * TILE + 6, 'geyser-jet').setOrigin(0.5, 1).setDepth(9).setVisible(false).setScale(1, 0.1);
      this.geysers.push({ tx: x, x: x * TILE + TILE / 2, jet });
    }
    // Silos: el tile solo da la colisión (1 tile); el dibujo es una imagen algo más ancha, centrada en su columna
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const t = this.world.get(x, y);
      if (t === T.SiloTop || t === T.SiloBody) {
        this.add.image(x * TILE + TILE / 2, y * TILE, t === T.SiloTop ? 'silo-top' : 'silo-body').setOrigin(0.5, 0).setDepth(10);
      }
    }
  }

  private tileFrame(x: number, y: number): number {
    const t = this.world.get(x, y);
    if (t === T.Ground && y > 0 && this.world.get(x, y - 1) === T.Ground) return TILE_GROUND_FILL;
    return t;
  }

  private renderTile(x: number, y: number) {
    const t = this.world.get(x, y);
    if (t === T.Water || t === T.Quicksand) {
      this.layer.removeTileAt(x, y);
      const tile = this.frontLayer.putTileAt(t, x, y);
      if (t === T.Water) tile.setAlpha(0.62);
      return;
    }
    if (t === T.Empty || t === T.Hidden) this.layer.removeTileAt(x, y);
    else this.layer.putTileAt(this.tileFrame(x, y), x, y);
  }

  // ---------------------------------------------------------------- trampas de fortaleza
  private setupTraps(rows: string[]) {
    this.traps = buildTraps(rows, this.level.difficulty ?? 5);
    this.trapGfx = [];
    this.laserBeams = this.add.graphics().setDepth(13);
    for (const t of this.traps) {
      const imgs: Phaser.GameObjects.Image[] = [];
      if (t.kind === 'laser') {
        imgs.push(this.add.image(t.x, t.y1 + 8, 'laser-apagado').setOrigin(0.5, 1).setDepth(12));
        imgs.push(this.add.image(t.x, t.y0 - 8, 'laser-apagado').setOrigin(0.5, 1).setFlipY(true).setDepth(12));
      } else if (t.kind === 'spikes') {
        imgs.push(this.add.image(t.tx * TILE + TILE / 2, t.ty * TILE + 2, 'pinchos-dentro').setOrigin(0.5, 1).setDepth(11));
      } else {
        imgs.push(this.add.image(t.cx, t.cy + TILE / 2, 'barra-pivote').setOrigin(0.5, 1).setDepth(11));
        for (let i = 0; i < t.n; i++) imgs.push(this.add.image(t.cx, t.cy, 'barra-bola').setOrigin(0.5, 0.5).setDepth(13));
      }
      this.trapGfx.push({ t, imgs });
    }
  }

  /** Dibuja las trampas según el reloj del nivel (las mismas funciones que deciden si hacen daño). */
  private updateTraps() {
    if (!this.trapGfx.length) return;
    const time = this.mechEnv.time, g = this.laserBeams;
    g.clear();
    for (const { t, imgs } of this.trapGfx) {
      const x = t.kind === 'laser' ? t.x : t.kind === 'spikes' ? t.tx * TILE : t.cx;
      if (!this.isOnScreen(x, 160)) continue;
      if (t.kind === 'laser') {
        const ph = laserPhase(t, time), key = ['laser-apagado', 'laser-aviso', 'laser-encendido'][ph];
        imgs.forEach(im => im.setTexture(key));
        if (ph === 1 && Math.floor(time * 12) % 2 === 0) { g.fillStyle(0xff2f6d, 0.7); g.fillRect(t.x - 1.5, t.y0, 3, t.y1 - t.y0); }
        if (ph === 2) {
          g.fillStyle(0xff2f6d, 0.25); g.fillRect(t.x - 9, t.y0, 18, t.y1 - t.y0);
          g.fillStyle(0xff2f6d, 0.9); g.fillRect(t.x - 5, t.y0, 10, t.y1 - t.y0);
          g.fillStyle(0xffffff, 0.9); g.fillRect(t.x - 1.5, t.y0, 3, t.y1 - t.y0);
        }
      } else if (t.kind === 'spikes') {
        imgs[0].setTexture(['pinchos-dentro', 'pinchos-asoman', 'pinchos-fuera'][spikesPhase(t, time)]);
      } else {
        barBalls(t, time).forEach(([bx, by], i) => imgs[i + 1].setPosition(bx, by));
      }
    }
  }

  // ---------------------------------------------------------------- mecánicas del mundo  /** Nubes y bloques que se derrumban: tiemblan, desaparecen y vuelven (ver TimedTiles). */
  private onTimedTile(tx: number, ty: number, st: 'shake' | 'gone' | 'back') {
    const k = ty * this.world.cols + tx;
    const px = tx * TILE + TILE / 2, py = ty * TILE + TILE / 2;
    if (st === 'shake') {
      const kind = this.world.get(tx, ty);
      this.layer.removeTileAt(tx, ty);
      const img = this.add.image(px, py, this.tilesKey, String(kind)).setDepth(10);
      this.tweens.add({ targets: img, x: px + 1.5, duration: 45, yoyo: true, repeat: -1 });
      this.timedSprites.set(k, img);
      if (kind === T.Crumble) Sfx.bump();
    } else if (st === 'gone') {
      const img = this.timedSprites.get(k);
      if (img) {
        this.tweens.killTweensOf(img);
        this.tweens.add({ targets: img, y: py + 60, alpha: 0, duration: 380, ease: 'Quad.in', onComplete: () => img.destroy() });
        this.timedSprites.delete(k);
      }
      this.puff(px, py, 0xfff0d0);
    } else {
      this.renderTile(tx, ty);
      const tile = this.layer.getTileAt(tx, ty);
      if (tile) { tile.setAlpha(0); this.tweens.addCounter({ from: 0, to: 1, duration: 300, onUpdate: tw => tile.setAlpha(tw.getValue() ?? 1) }); }
    }
  }

  /** Brazada en el agua: burbujas. */
  swimStroke(x: number, y: number) {
    this.fx.dust.setParticleTint(0xbfe8ff);
    this.fx.dust.explode(4, x, y + 6);
    this.fx.dust.setParticleTint(0xd8c8ff);
  }

  /** Un géiser lanza a Nova. */
  geyserLaunch(x: number, y: number) {
    Sfx.bounce();
    this.fx.spark.setParticleTint(0xffc070); this.fx.spark.explode(14, x, y);
  }

  /** Columnas de vapor de los géiseres: aviso (vapor bajo) y erupción (chorro alto). */
  private updateGeysers() {
    for (const gz of this.geysers) {
      if (!this.isOnScreen(gz.x, 64)) { gz.jet.setVisible(false); continue; }
      const ph = geyserPhase(this.mechEnv.time, gz.tx);
      if (ph === 0) { gz.jet.setVisible(false); continue; }
      gz.jet.setVisible(true);
      const target = ph === 2 ? 1 : 0.18;
      gz.jet.scaleY += (target - gz.jet.scaleY) * 0.35;
      gz.jet.setAlpha(ph === 2 ? 0.85 : 0.55);
      gz.jet.scaleX = 1 + Math.sin(this.time.now * 0.03 + gz.tx) * 0.12;
    }
  }

  // ---------------------------------------------------------------- HUD
  private buildHud() {
    const d = 100;
    panel(this, 12, 10, VIEW_W - 24, 50, 0.6).setScrollFactor(0).setDepth(d);
    const w = (x: number, s: string, size = 20, col = '#ffffff') => txt(this, x, 22, s, size, col).setScrollFactor(0).setDepth(d + 1);
    w(28, `MUNDO ${this.level.id}`, 18, '#7ff6ff');
    this.add.image(176, 35, 'nova-s-idle').setScrollFactor(0).setDepth(d + 1).setScale(0.8);
    const lives = w(192, '');
    this.add.image(268, 35, 'coin').setScrollFactor(0).setDepth(d + 1).setScale(0.8);
    const coins = w(282, '');
    const score = w(360, '');
    // Power-up activo (backlog P3-18): Traje de combate, ECO o ECO ×2
    const pwBox = this.add.graphics().setScrollFactor(0).setDepth(d + 1);
    pwBox.fillStyle(0x07061a, 0.7); pwBox.fillRoundedRect(470, 17, 36, 36, 8);
    pwBox.lineStyle(1.5, 0x7ff6ff, 0.45); pwBox.strokeRoundedRect(470, 17, 36, 36, 8);
    const pwIcon = this.add.image(488, 50, 'pu-crystal-0').setOrigin(0.5, 1).setScrollFactor(0).setDepth(d + 2).setVisible(false);
    const pwX2 = txt(this, 505, 46, '×2', 12, '#ffe08a').setOrigin(1, 0.5).setScrollFactor(0).setDepth(d + 3).setVisible(false);
    const frags = [0, 1, 2].map(i => this.add.image(530 + i * 30, 35, 'fragment-empty').setScrollFactor(0).setDepth(d + 1).setScale(0.7));
    const pm = this.add.graphics().setScrollFactor(0).setDepth(d + 1);
    const pBadge = txt(this, 784, 22, 'P', 18, '#5a5480').setScrollFactor(0).setDepth(d + 1);
    w(818, '⏱', 18);
    const time = w(846, '');
    this.hud = { score, coins, lives, time, frags, pm, pBadge, pwIcon, pwX2 };
    this.refreshFragHud();
  }

  private refreshFragHud() {
    this.fragments.forEach(f => this.hud.frags[f.idx]?.setTexture(this.attempt.fragments[f.idx] ? 'fragment' : 'fragment-empty'));
  }

  private updateHud() {
    const c = this.hudCache, r = this.run;
    if (c.score !== r.score) { c.score = r.score; this.hud.score.setText(String(r.score).padStart(7, '0')); }
    if (c.coins !== r.coins) { c.coins = r.coins; this.hud.coins.setText(`×${String(r.coins).padStart(2, '0')}`); }
    if (c.lives !== r.lives) { c.lives = r.lives; this.hud.lives.setText(`×${r.lives}`); }
    // power-up activo: 0 nada · 1 Traje · 2 ECO · 3 ECO ×2
    const pw = this.player.power === 2 ? (this.run.ecoDouble ? 3 : 2) : this.player.power;
    if (c.pw !== pw) {
      const grow = pw > c.pw && c.pw >= 0;
      c.pw = pw;
      const ic = this.hud.pwIcon;
      ic.setVisible(pw > 0);
      if (pw > 0) {
        ic.setTexture(pw === 1 ? 'pu-crystal-0' : pw === 2 ? 'eco-0' : 'eco2-0');
        const s = 28 / Math.max(ic.frame.realWidth, ic.frame.realHeight);
        ic.setScale(s);
        if (grow) this.tweens.add({ targets: ic, scale: { from: s * 1.6, to: s }, duration: 380, ease: 'Back.out' });
      }
      this.hud.pwX2.setVisible(pw === 3);
    }
    const t = Math.max(0, Math.ceil(this.timeLeft));
    if (c.time !== t) { c.time = t; this.hud.time.setText(String(t)); this.hud.time.setColor(t <= 60 ? '#ff6a8a' : '#ffffff'); }
    const segs = Math.floor(this.player.pMeter * 6 + 0.001);
    const full = this.player.pMeter >= 1;
    const pmKey = full ? 10 + (Math.floor(this.time.now / 120) % 2) : segs;
    if (c.pm !== pmKey) {
      c.pm = pmKey;
      const g = this.hud.pm; g.clear();
      for (let i = 0; i < 6; i++) {
        g.fillStyle(i < segs ? 0xffc21f : 0x3a3470, 1);
        const x = 640 + i * 22;
        g.fillTriangle(x, 26, x + 14, 35, x, 44);
      }
      this.hud.pBadge.setColor(full ? (pmKey === 10 ? '#ffffff' : '#ff8a3d') : '#5a5480');
    }
  }

  private showBanner() {
    const g = panel(this, VIEW_W / 2 - 200, 200, 400, 110, 0.85).setScrollFactor(0).setDepth(200);
    const a = txt(this, VIEW_W / 2, 230, `MUNDO ${this.level.id}`, 22, '#7ff6ff').setOrigin(0.5).setScrollFactor(0).setDepth(201);
    const b = txt(this, VIEW_W / 2, 270, this.level.name, 32).setOrigin(0.5).setScrollFactor(0).setDepth(201);
    this.tweens.add({ targets: [g, a, b], alpha: 0, delay: 1300, duration: 400, onComplete: () => { g.destroy(); a.destroy(); b.destroy(); } });
  }

  // ---------------------------------------------------------------- API usada por las entidades
  /** Añade un enemigo creado en tiempo de juego (disparos, refuerzos de un jefe). */
  spawnEnemy(e: Enemy) { e.active = true; this.pendingEnemies.push(e); }

  private touchesLava(x: number, y: number, w: number, h: number) {
    const l = Math.floor(x / TILE), r = Math.floor((x + w) / TILE);
    const t = Math.floor(y / TILE), b = Math.floor((y + h) / TILE);
    for (let ty = t; ty <= b; ty++) for (let tx = l; tx <= r; tx++) if (this.world.get(tx, ty) === T.Lava) return true;
    return false;
  }

  /** El jefe despertó: aparece su nombre y su barra de vida. */
  onBossWake(b: Boss) {
    Sfx.bossWake();
    Music.play('boss');
    shake(this.cameras.main, 250, 0.005);
    const name = txt(this, VIEW_W / 2, 72, b.stats.name.toUpperCase(), 16, '#ff7ab0').setOrigin(0.5).setScrollFactor(0).setDepth(101);
    const bar = this.add.graphics().setScrollFactor(0).setDepth(101);
    this.bossUi = { name, bar };
    this.bossHpChanged(b);
  }

  bossHpChanged(b: Boss) {
    if (!this.bossUi) return;
    const g = this.bossUi.bar; g.clear();
    const n = b.stats.hp, w = 26, x0 = VIEW_W / 2 - (n * (w + 6) - 6) / 2;
    for (let i = 0; i < n; i++) {
      g.fillStyle(0x100c30, 0.8); g.fillRoundedRect(x0 + i * (w + 6) - 1, 86, w + 2, 10, 4);
      g.fillStyle(i < b.hp ? 0xff2b6a : 0x3a3470, 1); g.fillRoundedRect(x0 + i * (w + 6), 87, w, 8, 3);
    }
  }

  /** Jefe derrotado: puntos, se quita su barra y aparece el Portal Estelar. */
  onBossDefeated(b: Boss) {
    const sv = load(); sv.bosses = (sv.bosses ?? 0) + 1; persist();
    this.checkAch();
    this.addScore(5000, b.cx, b.body.y);
    this.bossUi?.name.destroy(); this.bossUi?.bar.destroy(); this.bossUi = null;
    this.boss = null;
    Music.stop(1.2);
    if (this.portal && this.portalLocked) {
      this.portalLocked = false;
      this.portal.reveal();
      Sfx.powerup();
      this.cameras.main.flash(300, 255, 200, 230);
    }
  }
  isOnScreen(x: number, margin = 0) { return x > this.camX - margin && x < this.camX + VIEW_W + margin; }

  dust(x: number, y: number) { this.fx.dust.explode(3, x, y - 2); }
  puff(x: number, y: number, tint = 0xffffff) { this.fx.spark.setParticleTint(tint); this.fx.spark.explode(10, x, y); }

  /** Nova rebotó en un Cristal de rebote: destello y sonido. */
  crystalBounce(x: number, y: number) {
    this.fx.spark.setParticleTint(0x7ff6ff); this.fx.spark.explode(12, x, y);
    this.fx.spark.setParticleTint(0xff7ad8); this.fx.spark.explode(6, x, y);
    Sfx.bounce();
  }

  /** Las patas de Blindo saltan en pedazos (piezas violetas + chispas). */
  legBurst(x: number, y: number) {
    this.fx.debris.setParticleTint(0x8f63ff);
    this.fx.debris.explode(6, x, y);
    this.fx.debris.setParticleTint(0xffffff);
    this.puff(x, y, 0xffb34a);
    shake(this.cameras.main, 60, 0.002);
  }

  addScore(n: number, x?: number, y?: number) {
    this.run.score += n;
    if (x !== undefined && y !== undefined) {
      const t = txt(this, x, y, String(n), 16).setOrigin(0.5).setDepth(50);
      this.tweens.add({ targets: t, y: y - 40, alpha: 0, duration: 700, ease: 'Cubic.out', onComplete: () => t.destroy() });
    }
  }

  addCoin() {
    this.run.coins++;
    this.stats.coins++;
    this.run.score += SCORES.coin;
    Sfx.coin();
    if (this.run.coins >= 100) { this.run.coins -= 100; this.addLife(); }
  }

  addLife(x?: number, y?: number) {
    this.run.lives++;
    Sfx.oneup();
    if (x !== undefined && y !== undefined) {
      const t = txt(this, x, y, '1UP', 18, '#4cff7a').setOrigin(0.5).setDepth(50);
      this.tweens.add({ targets: t, y: y - 50, alpha: 0, duration: 900, onComplete: () => t.destroy() });
    }
  }

  spawnPlasma(p: Player) {
    // ECO mejorado (×2): dos plasmas a la vez, uno por arriba y otro por abajo, y el doble en pantalla
    const double = !!this.run.ecoDouble;
    const max = PLAYER.maxPlasma * (double ? 2 : 1);
    if (this.plasmas.filter(s => !s.removed).length > max - (double ? 2 : 1)) return;
    // con ECO el disparo sale de su brazo; si aún no está a la vista, del pecho de Nova
    const m = this.eco.visible ? this.eco.muzzle(p.facing) : { x: p.cx + p.facing * 14, y: p.body.y + p.body.h * 0.4 };
    if (double) {
      this.plasmas.push(new Plasma(this, m.x, m.y - 5, p.facing, -300));
      this.plasmas.push(new Plasma(this, m.x, m.y + 4, p.facing, 120));
    } else {
      this.plasmas.push(new Plasma(this, m.x, m.y, p.facing));
    }
    this.eco.shoot();
    Sfx.plasma();
  }

  // ---------------------------------------------------------------- Traje de combate y Campo de fuerza
  /** Las piezas de la armadura vuelan desde fuera y se acoplan al cuerpo de Nova (durante la transformación). */
  private armorAssemble(p: Player) {
    const f = p.facing;
    // destino de cada pieza relativo a los pies de Nova grande (mirando a la derecha)
    const parts: [string, number, number, boolean?][] = [
      ['pieza-rodilla', 3, -15], ['pieza-rodilla', -4, -15], ['pieza-guante', 10, -28], ['pieza-guante', -9, -26],
      ['pieza-peto', 4, -38], ['pieza-hombro', -3, -45], ['pieza-casco', 6, -54],
    ];
    Sfx.armor();
    parts.forEach(([key, dx, dy], i) => {
      if (!this.textures.exists(key)) return;
      const a = (i / parts.length) * Math.PI * 2 + Math.random() * 0.5, r = 70 + Math.random() * 20;
      const tx = p.cx + dx * f, ty = p.bottom + dy;
      const img = this.add.image(tx + Math.cos(a) * r, ty + Math.sin(a) * r * 0.7, key).setDepth(30).setFlipX(f < 0).setAlpha(0);
      this.tweens.add({
        targets: img, x: tx, y: ty, alpha: 1, duration: 380, delay: i * 35, ease: 'Cubic.in',
        onComplete: () => {
          this.fx.spark.setParticleTint(0x7ff6ff); this.fx.spark.explode(5, tx, ty);
          this.tweens.add({ targets: img, alpha: 0, duration: 140, onComplete: () => img.destroy() });
        },
      });
    });
    this.time.delayedCall(560, () => {
      const fl = this.add.image(p.cx, p.bottom - 36, 'spark').setDepth(31).setBlendMode(Phaser.BlendModes.ADD).setTint(0x9af6ff).setScale(1);
      this.tweens.add({ targets: fl, scale: 7, alpha: 0, duration: 320, onComplete: () => fl.destroy() });
    });
  }

  /** Campo de fuerza activo: Nova no recibe daño y destruye a los enemigos que chocan con la burbuja. */
  get shieldActive() { return this.shieldT > 0; }

  private shieldMax = SHIELD_TIME;
  private startShield(secs = SHIELD_TIME) {
    this.shieldT = secs; this.shieldMax = secs;
    Sfx.shield();
    const s = this.shieldSprite;
    s.setVisible(true).setScale(0.2).setAlpha(1);
    this.tweens.add({ targets: s, scale: 1, duration: 200, ease: 'Back.out' });
  }

  /** Burbuja: sigue a Nova, anima sus paneles, parpadea el último segundo y dibuja la barra de tiempo. */
  private updateShield() {
    const s = this.shieldSprite, g = this.shieldBar, p = this.player;
    g.clear();
    if (this.shieldT <= 0 || p.dead) { if (s.visible) { s.setVisible(false); if (!p.dead) Sfx.shrink(); } this.shieldT = 0; return; }
    s.setPosition(Math.round(p.cx), Math.round(p.body.y + p.body.h / 2));
    const last = this.shieldT < 1;
    s.setTexture(last ? 'campo-fin' : `campo-${Math.floor(this.time.now / 90) % 4}`);
    s.setVisible(!last || Math.floor(this.shieldT * 10) % 2 === 0);
    // barra de tiempo bajo el HUD
    const w = 140, x = VIEW_W / 2 - w / 2, y = 66;
    g.fillStyle(0x100c30, 0.8); g.fillRoundedRect(x - 2, y - 2, w + 4, 10, 4);
    g.fillStyle(0x2fa8ff, 1); g.fillRoundedRect(x, y, w * (this.shieldT / this.shieldMax), 6, 3);
  }

  private shieldHits(p: Player) {
    const pb = p.body, pcy = pb.y + pb.h / 2;
    for (const e of this.enemies) {
      if (!e.active || e.dying || e.removed || e.harmless || e.indestructible) continue;
      if (e instanceof Garfio && !e.exposed) continue;
      const dx = e.cx - p.cx, dy = e.body.y + e.body.h / 2 - pcy;
      if (Math.hypot(dx, dy) < SHIELD_R + Math.min(e.body.w, e.body.h) / 2) {
        // Jefes: el campo solo protege a Nova (no les quita vida); el jefe rebota hacia atrás
        if (e instanceof Boss) { e.knock(Math.sign(dx || 1)); continue; }
        e.kill(p.cx);
        this.addScore(200, e.cx, e.body.y);
        this.fx.spark.setParticleTint(0x2fa8ff); this.fx.spark.explode(12, e.cx, e.body.y + e.body.h / 2);
        Sfx.kick();
      }
    }
  }

  /** Un bloque fue golpeado desde abajo (por la cabeza de Nova o por una coraza). */
  bumpTile(tx: number, ty: number, strong: boolean) {
    // Bloque oculto: aparece como caja de vida extra (secreto)
    if (this.world.get(tx, ty) === T.Hidden) { this.world.set(tx, ty, T.BoxLife); this.secretFound(tx * TILE + TILE / 2, ty * TILE); }
    const t = this.world.get(tx, ty);
    if (!isBumpable(t)) { Sfx.bump(); return; }
    this.hitAbove(tx, ty);
    const cx = tx * TILE + TILE / 2, cy = ty * TILE;
    switch (t) {
      case T.Brick:
        if (strong) {
          this.world.set(tx, ty, T.Empty);
          this.renderTile(tx, ty);
          this.fx.debris.explode(4, cx, cy + TILE / 2);
          this.addScore(SCORES.brick);
          this.stats.bricks++;
          Sfx.breakBrick();
          shake(this.cameras.main, 60, 0.002);
        } else { this.bounceTile(tx, ty, T.Brick); Sfx.bump(); }
        return;
      case T.BoxCoin:
        this.coinPop(cx, cy); this.addCoin();
        this.bounceTile(tx, ty, T.Used);
        return;
      case T.BoxMulti: {
        const k = ty * this.world.cols + tx;
        const m = this.multi.get(k) ?? { count: 0, t: this.time.now };
        m.count++;
        this.multi.set(k, m);
        this.coinPop(cx, cy); this.addCoin();
        const done = m.count >= 10 || this.time.now - m.t > 4000;
        this.bounceTile(tx, ty, done ? T.Used : T.BoxMulti);
        return;
      }
      case T.BoxPower:
      case T.BoxLife: {
        // Caja ?: Nova pequeña → siempre el Traje de combate; con el traje → al azar ECO o Campo de fuerza (50 %)
        const pw = this.player.power;
        const kind: PowerKind = t === T.BoxLife ? 'oneup' : pw === 0 ? 'crystal' : Math.random() < 0.5 ? 'flower' : 'shield';
        this.bounceTile(tx, ty, T.Used);
        this.time.delayedCall(120, () => {
          const dir = this.player.cx < cx ? 1 : -1;
          this.powerups.push(new PowerUp(this, kind, tx, ty - 1, dir));
          Sfx.appear();
        });
        return;
      }
    }
  }

  private bounceTile(tx: number, ty: number, newT: T) {
    this.world.set(tx, ty, newT);
    this.layer.removeTileAt(tx, ty);
    const img = this.add.image(tx * TILE + TILE / 2, ty * TILE + TILE / 2, this.tilesKey, newT).setDepth(11);
    this.tweens.add({
      targets: img, y: img.y - 12, duration: 70, yoyo: true, ease: 'Quad.out',
      onComplete: () => { img.destroy(); this.renderTile(tx, ty); },
    });
  }

  private coinPop(x: number, y: number) {
    const c = this.add.image(x, y, 'coin').setDepth(12);
    this.tweens.add({ targets: c, y: y - 70, scaleX: { from: 1, to: -1 }, duration: 300, ease: 'Quad.out', yoyo: true, onComplete: () => { this.puff(x, y - 10, 0xffd84c); c.destroy(); } });
    this.addScore(SCORES.coin, x, y - 20);
    this.run.score -= SCORES.coin; // addCoin ya suma los puntos
  }

  /** Efecto sobre lo que esté encima de un bloque golpeado. */
  private hitAbove(tx: number, ty: number) {
    const top = ty * TILE, l = tx * TILE, r = l + TILE;
    for (const e of this.enemies) {
      if (!e.active || e.dying || e.removed || e instanceof Garfio || e instanceof Bolido) continue;
      const b = e.body;
      if (Math.abs(b.y + b.h - top) < 6 && b.x + b.w > l && b.x < r) { e.kill(tx * TILE + TILE / 2); this.addScore(SCORES.stomp[0], e.cx, b.y); }
    }
    for (const p of this.powerups) {
      const b = p.body;
      if (!p.emerging && Math.abs(b.y + b.h - top) < 6 && b.x + b.w > l && b.x < r) p.hop();
    }
    const k = (ty - 1) * this.world.cols + tx;
    const coin = this.coins.get(k);
    if (coin) { this.coins.delete(k); this.coinPop(coin.x, coin.y); coin.destroy(); this.addCoin(); }
  }

  // ---------------------------------------------------------------- bucle principal
  update(time: number, deltaMs: number) {
    const dt = Math.min(deltaMs / 1000, LOOP.dtMaximo);
    this.controls.update();
    this.stats.playTime += dt;

    if (this.state === 'paused') { this.updatePause(); return; }
    if (this.pipe) { this.updatePipe(dt); this.updateCamera(dt); this.updateHud(); return; }
    if (this.freezeT > 0) { this.freezeT -= dt; this.updateCamera(0); this.updateHud(); return; }
    if (this.state === 'play' && this.controls.pausePressed && !this.player.dead) { this.openPause(); return; }

    // Animación global de las monedas (giran todas a la vez, como en los clásicos)
    const spin = Math.cos(time * 0.005);
    const sx = Math.max(0.15, Math.abs(spin));
    for (const c of this.coins.values()) c.scaleX = sx;

    const p = this.player;
    // Física en sub-pasos de como máximo 1/120 s: el salto mide lo mismo a 30, 60 o 144 FPS.
    const n = Math.max(1, Math.ceil(dt / LOOP.pasoFisicaMax - 1e-6));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      if (i > 0) {
        // Las pulsaciones ("recién pulsado") solo cuentan en el primer sub-paso.
        this.controls.jumpPressed = false;
        this.controls.runPressed = false;
      }
      const prevBottom = p.bottom;
      this.mechEnv.time += h;
      if (!this.playerGone) p.update(h, this.controls);
      if (!p.dead && !this.playerGone && this.traps.length && trapHit(this.traps, this.mechEnv.time, p.body)) p.hurt();
      // Nave: la pantalla avanza sola; el borde izquierdo empuja a Nova (y la aplasta contra un muro)
      if (this.autoScroll && this.camX < this.autoScroll.stop && this.state === 'play' && !p.dead && !p.grabbed && scrollBounds(this.world, p.body, this.camX, VIEW_W)) p.die();
      const frozen = p.transformT > 0 || p.dead;
      if (!frozen) {
        if (this.state === 'play') {
          this.timeLeft -= h;
          this.attempt.elapsed += h;
          if (this.timeLeft <= 0) { this.timeLeft = 0; p.die(); }
        }
        this.updateEntities(h, prevBottom);
      }
      if (this.state !== 'play' && this.state !== 'clear') break;
    }

    // Nubes / bloques que se derrumban (no vuelven mientras alguien ocupe su sitio) y géiseres
    this.timed.update(dt, (tx, ty) => overlap(p.body, { x: tx * TILE, y: ty * TILE, w: TILE, h: TILE }));
    if (this.state === 'play' && !p.dead && p.transformT <= 0) for (const cn of this.cannons) cn.update(dt);
    this.updateGeysers();
    this.updateTraps();
    this.updateSecrets(dt);
    this.updateHints(dt);
    // logros que dependen de contadores (robots, bloques, astrocitos): se miran cada 2 s
    this.achT -= dt;
    if (this.achT <= 0) { this.achT = 2; this.checkAch(); }

    if (p.dead && p.deadT > 2.8 && this.state === 'play') this.onDeath();
    if (this.state === 'clear') this.updateClear(dt);
    // Portal Estelar: luces, giro del anillo y superficie de agua
    if (this.portal && !p.dead && !this.portalLocked) this.portal.update(dt, p.cx);

    // ECO (robot compañero) y burbuja del campo de fuerza; si Nova pierde a ECO, pierde también la mejora
    if (p.power !== 2) this.run.ecoDouble = false;
    this.eco.double = !!this.run.ecoDouble;
    this.eco.update(dt, p);
    this.updateShield();

    this.updateCamera(dt);
    this.updateHud();
  }

  private updateEntities(dt: number, prevBottom: number) {
    const p = this.player;
    const camR = this.camX + VIEW_W;
    if (this.pendingEnemies.length) { this.enemies.push(...this.pendingEnemies); this.pendingEnemies = []; }

    // Activación de enemigos cercanos
    for (const e of this.enemies) {
      if (!e.active && !e.removed && e.body.x < camR + 64 && e.body.x > this.camX - 160) e.active = true;
      if (e.active && !e.removed) {
        e.update(dt);
        if (e.body.x < this.camX - VIEW_W * 1.2 && !e.dying) e.remove();
      }
    }
    this.enemies = this.enemies.filter(e => !e.removed);

    for (const u of this.powerups) u.update(dt);
    this.powerups = this.powerups.filter(u => !u.removed);
    for (const s of this.plasmas) s.update(dt);
    this.plasmas = this.plasmas.filter(s => !s.removed);

    if (p.dead) return;
    const pb = p.body;

    // Lava: tocarla es mortal (se mira un poco dentro del cuerpo para no morir por rozar el borde)
    if (this.touchesLava(pb.x + 4, pb.y + 6, pb.w - 8, pb.h - 6)) {
      this.fx.spark.setParticleTint(0xff8a2a); this.fx.spark.explode(18, p.cx, p.bottom);
      p.die();
      return;
    }

    // Campo de fuerza: dura SHIELD_TIME segundos y destruye a los enemigos que tocan la burbuja
    if (this.shieldT > 0) { this.shieldT -= dt; this.shieldHits(p); }

    // Jugador vs enemigos
    for (const e of this.enemies) {
      if (!e.active || e.dying || e.removed) continue;
      if (e instanceof Prensa) { if (!p.grabbed) e.collide(p, prevBottom); continue; }
      if (e.harmless || p.grabbed) continue;
      if (!overlap(pb, e.body)) continue;
      const fromAbove = pb.vy > 0 && (prevBottom <= e.body.y + 10 || p.bottom < e.body.y + e.body.h * 0.45);
      if (fromAbove && e instanceof Boss && e.armored && !e.defeated) {
        // coraza (el Tanque con la escotilla cerrada): rebota sin hacerle nada
        e.onStomp(p); p.bounce(this.controls.jump); pb.y = Math.min(pb.y, e.body.y - pb.h);
      } else if (fromAbove && e.stompable) {
        e.onStomp(p);
        p.bounce(this.controls.jump);
        const n = Math.min(p.stompCombo++, SCORES.stomp.length - 1);
        this.addScore(SCORES.stomp[n], e.cx, e.body.y);
        if (n === SCORES.stomp.length - 1) this.addLife();
        this.puff(e.cx, e.body.y, 0xfff6a0);
      } else {
        e.onTouch(p);
      }
      if (p.dead) return;
    }

    // Corazas en movimiento vs enemigos
    for (const s of this.enemies) {
      if (!(s instanceof Blindo) || !s.isMovingShell || s.dying) continue;
      for (const e of this.enemies) {
        if (e === s || e.dying || e.removed || !e.active || e.indestructible) continue;
        if (overlap(s.body, e.body)) {
          if (e instanceof Garfio && !e.exposed) continue;
          // el escudo del Lagartón para la cápsula: rebota
          if (e instanceof Lagarton && e.blocks(s.cx)) { s.dir = -s.dir; s.body.x += s.dir * 6; Sfx.bump(); continue; }
          e.kill(s.cx);
          const n = Math.min(s.combo++, SCORES.stomp.length - 1);
          this.addScore(SCORES.stomp[n] + SCORES.shellKill - 100, e.cx, e.body.y);
          this.puff(e.cx, e.body.y + 10);
          Sfx.kick();
          if (e instanceof Blindo && e.isMovingShell) s.kill(e.cx);
        }
      }
    }

    // Enemigos que se chocan entre sí: se dan la vuelta
    const walkers = this.enemies.filter(e => e.active && !e.dying && !e.isMovingShell && !e.harmless && !e.noWalkerCollide && !(e instanceof Garfio) && !(e instanceof Bolido) && !(e instanceof Projectile));
    for (let i = 0; i < walkers.length; i++) {
      for (let j = i + 1; j < walkers.length; j++) {
        const a = walkers[i], b = walkers[j];
        if (overlap(a.body, b.body)) {
          if (a.cx < b.cx) { a.dir = -1; b.dir = 1; } else { a.dir = 1; b.dir = -1; }
        }
      }
    }

    // Plasma vs enemigos
    for (const s of this.plasmas) {
      for (const e of this.enemies) {
        if (s.removed || e.dying || e.removed || !e.active) continue;
        if (e instanceof Garfio && !e.exposed) continue;
        if (overlap(s.body, e.body)) {
          // el escudo del Lagartón para el plasma por delante
          if (e.indestructible || (e instanceof Lagarton && e.blocks(s.body.x))) { s.explode(); Sfx.bump(); continue; }
          e.kill(s.body.x); this.addScore(200, e.cx, e.body.y); s.explode(); Sfx.kick();
        }
      }
    }

    // Power-ups
    for (const u of this.powerups) {
      if (u.emerging || !overlap(pb, u.body)) continue;
      u.remove();
      this.stats.powerups++;
      if (u.kind === 'oneup') { this.addLife(u.body.x, u.body.y); continue; }
      if (u.kind === 'shield') { this.startShield(); this.addScore(SCORES.powerup, u.body.x, u.body.y); continue; }
      // Segundo ECO: no acompaña a Nova; mejora al que ya la acompaña, que pasa a disparar doble
      if (u.kind === 'flower' && p.power === 2) {
        if (!this.run.ecoDouble) {
          this.run.ecoDouble = true;
          Sfx.powerup();
          this.fx.spark.setParticleTint(0x7ff6ff); this.fx.spark.explode(20, u.body.x + u.body.w / 2, u.body.y);
          const t = txt(this, p.cx, p.body.y - 20, 'ECO ×2', 18, '#7ff6ff').setOrigin(0.5).setDepth(50);
          this.tweens.add({ targets: t, y: t.y - 40, alpha: 0, duration: 1000, onComplete: () => t.destroy() });
        } else Sfx.coin();
        this.addScore(SCORES.powerup, u.body.x, u.body.y);
        continue;
      }
      const target: Power = u.kind === 'crystal' ? (p.power === 0 ? 1 : p.power) : 2;
      if (target !== p.power) {
        const assemble = u.kind === 'crystal' && p.power === 0;
        p.setPower(target, true, assemble);
        if (assemble) this.armorAssemble(p); else Sfx.powerup();
      } else Sfx.coin();
      this.addScore(SCORES.powerup, u.body.x, u.body.y);
    }

    // Monedas (solo se revisan los tiles que toca el jugador)
    const l = Math.floor(pb.x / TILE), r = Math.floor((pb.x + pb.w) / TILE);
    const t = Math.floor(pb.y / TILE), bt = Math.floor((pb.y + pb.h) / TILE);
    for (let ty = t; ty <= bt; ty++) for (let tx = l; tx <= r; tx++) {
      const k = ty * this.world.cols + tx;
      const c = this.coins.get(k);
      if (c) { this.coins.delete(k); this.puff(c.x, c.y, 0xffd84c); c.destroy(); this.addCoin(); }
    }
    // Imán: los astrocitos a menos de 3 tiles vuelan hacia Nova
    if (this.magnet) {
      const cy = pb.y + pb.h / 2, R = TILE * 3;
      for (const [k, c] of this.coins) {
        const dx = p.cx - c.x, dy = cy - c.y;
        if (Math.abs(dx) > R || Math.abs(dy) > R) continue;
        const d = Math.hypot(dx, dy);
        if (d > R) continue;
        if (d < 14) { this.coins.delete(k); this.puff(c.x, c.y, 0xffd84c); c.destroy(); this.addCoin(); continue; }
        const v = Math.min(d, 520 * dt);
        c.x += dx / d * v; c.y += dy / d * v;
      }
    }

    // Fragmentos estelares
    for (const f of this.fragments) {
      if (f.taken) continue;
      if (overlap(pb, { x: f.x + 4, y: f.y + 4, w: TILE - 8, h: TILE - 8 })) {
        f.taken = true;
        this.attempt.fragments[f.idx] = true;
        Sfx.fragment();
        this.addScore(SCORES.fragment, f.img.x, f.img.y);
        this.fx.spark.setParticleTint(0xff7af0); this.fx.spark.explode(24, f.img.x, f.img.y);
        this.tweens.add({ targets: f.img, scale: 2, alpha: 0, duration: 400 });
        this.refreshFragHud();
      }
    }

    // Baliza intermedia
    if (this.beacon && !this.attempt.checkpoint && !this.inRoom && p.cx > this.beacon.x) {
      this.attempt.checkpoint = true;
      this.beacon.img.setTexture('beacon-on');
      this.fx.spark.setParticleTint(0x4cff7a); this.fx.spark.explode(16, this.beacon.x, this.beacon.y - 62);
      Sfx.checkpoint();
    }

    // Ruleta del portal
    if (this.portal && this.state === 'play' && !this.portalLocked) {
      this.cardT += dt;
      if (this.cardT > 0.12) { this.cardT = 0; this.cardIdx = (this.cardIdx + 1) % 3; this.portal.card.setTexture(`card-${CARDS[this.cardIdx]}`); }
      if (p.cx > this.portal.x - 18 && !this.inRoom) this.startClear();
    }
  }

  private updateCamera(dt: number) {
    const p = this.player;
    const targetLook = Phaser.Math.Clamp(p.body.vx * CAMERA.anticipacionFactor, -CAMERA.anticipacionMax, CAMERA.anticipacionMax);
    this.lookAhead += (targetLook - this.lookAhead) * (1 - Math.exp(-dt * CAMERA.anticipacionSuavizado));
    const target = p.cx - VIEW_W * CAMERA.posicionX + this.lookAhead;
    const as = this.autoScroll;
    if (as && this.camX < as.stop) {
      if (this.state === 'play' && !p.dead && p.transformT <= 0) as.t += dt;
      this.camX = autoScrollX(as.t, as.camX0, as.speed, as.stop);
    } else {
      if (!p.dead) this.camX += (target - this.camX) * (1 - Math.exp(-dt * CAMERA.seguimiento));
      if (as) this.camX = Math.max(this.camX, as.stop);   // ya en la arena: no se vuelve atrás
    }
    // en la sala bonus la cámara se queda fija en ella; fuera, nunca la enseña
    this.camX = this.inRoom && this.room ? this.room.x0 : Phaser.Math.Clamp(this.camX, 0, this.mainW - VIEW_W);
    const cam = this.cameras.main;
    cam.scrollX = this.camX;
    cam.scrollY = Math.max(0, this.world.pixelH - VIEW_H);
    this.bg(this.camX, this.time.now);
    this.streaks(dt);
  }

  // ---------------------------------------------------------------- daño y muerte (backlog P3-20)
  /** Instante congelado: el juego se detiene un momento para que el golpe se note. */
  private freezeT = 0;
  hitStop(s: number) { this.freezeT = Math.max(this.freezeT, s); }

  /** Nova pierde el Traje (salen volando sus piezas) o a ECO (se apaga y cae). */
  onPlayerHurt(from: number) {
    const p = this.player;
    this.hitStop(0.12);
    p.sprite.setTintFill(0xffffff);
    this.time.delayedCall(120, () => p.sprite.clearTint());
    const x = p.cx, y = p.body.y + p.body.h * 0.4;
    if (from === 1) {
      ['pieza-peto', 'pieza-hombro', 'pieza-guante', 'pieza-rodilla'].forEach((k, i) => {
        if (!this.textures.exists(k)) return;
        const img = this.add.image(x, y, k).setDepth(26);
        const dx = (i % 2 ? 1 : -1) * (40 + i * 18);
        this.tweens.add({ targets: img, x: x + dx, angle: dx * 6, duration: 700, ease: 'Quad.out' });
        this.tweens.add({ targets: img, y: { from: y, to: y + 120 }, alpha: 0, duration: 700, ease: 'Back.in' });
        this.time.delayedCall(720, () => img.destroy());
      });
    } else if (this.textures.exists('eco-0')) {
      const img = this.add.image(x - 20 * (p.facing || 1), y - 10, 'eco-0').setDepth(26).setTint(0x8a84aa);
      this.tweens.add({ targets: img, y: y + 140, angle: 160, alpha: 0, duration: 900, ease: 'Quad.in', onComplete: () => img.destroy() });
    }
    this.fx.spark.setParticleTint(0xffffff); this.fx.spark.explode(12, x, y);
  }

  /** Muerte: destello, viñeta oscura y chispas; la música ya se cortó. */
  onPlayerDie() {
    const p = this.player;
    this.cameras.main.flash(160, 255, 80, 110);
    shake(this.cameras.main, 260, 0.01);
    this.fx.spark.setParticleTint(0xff6a8a); this.fx.spark.explode(22, p.cx, p.body.y + p.body.h / 2);
    const v = this.add.rectangle(0, 0, VIEW_W, VIEW_H, 0x07061a, 1).setOrigin(0).setScrollFactor(0).setDepth(19).setAlpha(0);
    this.tweens.add({ targets: v, alpha: 0.45, duration: 400 });
  }

  // ---------------------------------------------------------------- ayudas la primera vez (backlog P3-19)
  private hintQueue: [string, string][] = [];
  private hintBusy = false;
  private hintScanT = 0;
  /** Muestra una pista breve arriba, solo la primera vez (se guarda en save.hints). */
  private hint(id: string, text: string) {
    const s = load();
    if (s.hints?.includes(id) || this.hintQueue.some(([k]) => k === id)) return;
    s.hints = [...(s.hints ?? []), id]; persist();
    this.hintQueue.push([id, text]);
    this.nextHint();
  }
  private nextHint() {
    if (this.hintBusy || !this.hintQueue.length) return;
    const [, text] = this.hintQueue.shift()!;
    this.hintBusy = true;
    // bajo el HUD (y bajo la barra del jefe), lejos del suelo por donde va Nova
    const y = 118, D = 150;
    const t = txt(this, VIEW_W / 2 + 12, y, text, 17, '#ffffff', { align: 'center' }).setOrigin(0.5).setScrollFactor(0).setDepth(D + 1);
    const w = Math.max(360, t.width + 72);
    const g = panel(this, VIEW_W / 2 - w / 2, y - 26, w, 52, 0.88, 0xffe08a).setScrollFactor(0).setDepth(D);
    const icon = txt(this, VIEW_W / 2 - w / 2 + 22, y, '💡', 18).setOrigin(0.5).setScrollFactor(0).setDepth(D + 1);
    const all = [g, t, icon];
    all.forEach(o => o.setAlpha(0));
    this.tweens.add({ targets: all, alpha: 1, duration: 220 });
    this.tweens.add({ targets: all, alpha: 0, delay: 4200, duration: 350, onComplete: () => { all.forEach(o => o.destroy()); this.hintBusy = false; this.nextHint(); } });
  }
  /** Busca lo que merece una pista cerca de Nova (cada 0,25 s). */
  private updateHints(dt: number) {
    const p = this.player;
    if (this.state !== 'play' || p.dead || this.inRoom) return;
    if (p.pMeter >= 1) this.hint('impulso', '¡Impulso al máximo (P)! Ahora el salto llega más alto y más lejos');
    else if (p.pMeter > 0.35) this.hint('impulso0', 'Sigue corriendo sin parar: se llena el impulso ▶▶▶ P');
    this.hintScanT -= dt;
    if (this.hintScanT > 0) return;
    this.hintScanT = 0.25;
    const tx = Math.floor(p.cx / TILE);
    for (let x = tx; x <= tx + 6; x++) for (let y = 0; y < this.world.rows; y++) {
      const t = this.world.get(x, y);
      if (t === T.BoxCoin || t === T.BoxPower || t === T.BoxLife) this.hint('caja', 'Golpea las cajas ? saltando por debajo: dan astrocitos y power-ups');
      else if (t === T.Bounce) this.hint('cristal', 'Cristal de rebote: cae encima y mantén el salto para subir muy alto');
    }
  }

  // ---------------------------------------------------------------- secretos (backlog P2-16)
  /** Destello y sonido al descubrir un secreto. */
  /** Logros globales nuevos: aviso arriba a la derecha (backlog P3-21). */
  private achT = 2;
  private checkAch() {
    const n = checkAchievements();
    if (n.length) { Sfx.fragment(); achievementToasts(this, n, 74); }
  }

  private secretFound(x: number, y: number) {
    noteSecret(`bloque:${this.level.id}`); this.checkAch();
    this.fx.spark.setParticleTint(0xffe08a); this.fx.spark.explode(16, x, y);
    Sfx.fragment();
    const t = txt(this, x, y - 18, '¡SECRETO!', 14, '#ffe08a').setOrigin(0.5).setDepth(60);
    this.tweens.add({ targets: t, y: y - 60, alpha: 0, duration: 1100, ease: 'Cubic.out', onComplete: () => t.destroy() });
  }

  /** Portal de salto (atajo entre mundos) en una sala bonus: el Portal Estelar en dorado, con el mundo de destino. */
  private makeWarp(x: number, foot: number, to: string) {
    const cy = foot - 46;
    const glow = this.add.image(x, cy, 'spark').setDepth(6).setBlendMode(Phaser.BlendModes.ADD).setTint(0xffc21f).setScale(7).setAlpha(0.5);
    const dark = this.add.image(x, cy, 'portal-dark').setDepth(7);
    const swirl = this.add.image(x, cy, 'portal-swirl').setDepth(7).setTint(0xffd84c);
    const front = this.add.image(x, foot, 'portal-front-0').setOrigin(0.5, 1).setDepth(8).setTint(0xffe08a);
    const world = parseInt(to, 10);
    const label = txt(this, x, foot - 116, `ATAJO · MUNDO ${world}`, 14, '#ffe08a').setOrigin(0.5).setDepth(9);
    this.tweens.add({ targets: label, y: label.y - 6, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.tweens.add({ targets: glow, alpha: 0.85, duration: 700, yoyo: true, repeat: -1 });
    this.warp = { x, foot, to, parts: [glow, dark, swirl, front, label], swirl };
  }

  private updateSecrets(dt: number) {
    const p = this.player, r = this.room;
    if (this.warp) this.warp.swirl.rotation += dt * 2.5;
    let onSilo = false;
    if (r && this.state === 'play' && !p.dead && !p.grabbed && p.transformT <= 0) {
      const target = this.inRoom ? r.roomExit : r.entry;
      const u = target && p.body.onGround ? this.world.tileUnder(p.body, [T.SiloTop]) : null;
      if (target && u && u.tx === target[0] && u.ty === target[1] && Math.abs(p.cx - (u.tx * TILE + TILE / 2)) < 12) {
        onSilo = true;
        if (this.controls.down) this.startPipe(this.inRoom ? 'main' : 'room');
      }
    }
    // pista: una flecha sobre Nova cuando está encima de un silo secreto
    if (onSilo && !this.siloHint) {
      this.siloHint = txt(this, 0, 0, '▼', 18, '#ffe08a').setOrigin(0.5).setDepth(60);
      this.tweens.add({ targets: this.siloHint, alpha: 0.35, duration: 400, yoyo: true, repeat: -1 });
    }
    if (!onSilo && this.siloHint) { this.siloHint.destroy(); this.siloHint = null; }
    this.siloHint?.setPosition(p.cx, p.body.y - 16);
    // Portal de salto
    const w = this.warp;
    if (w && this.state === 'play' && !p.dead && Math.abs(p.cx - w.x) < 18 && p.bottom > w.foot - 80) this.doWarp(w.to);
  }

  private startPipe(to: 'room' | 'main') {
    const p = this.player;
    this.pipe = { phase: 'down', t: 0, to };
    p.body.vx = 0; p.body.vy = 0;
    p.body.x = Math.floor(p.cx / TILE) * TILE + TILE / 2 - p.body.w / 2;
    p.sprite.setDepth(9);
    this.siloHint?.destroy(); this.siloHint = null;
    Sfx.shrink();
  }

  /** Entrar o salir de un silo: Nova se hunde en él, la pantalla funde y aparece en el otro lado. */
  private updatePipe(dt: number) {
    const pp = this.pipe!, p = this.player, r = this.room!;
    pp.t += dt;
    const D = 0.6, h = p.body.h;
    const bottom = p.body.y + p.body.h;
    if (pp.phase === 'down') {
      p.sprite.setPosition(p.cx, bottom + Math.min(1, pp.t / D) * h);
      if (pp.t >= D) {
        if (pp.to === 'room') {
          this.inRoom = true;
          noteSecret(`sala:${this.level.id}`); this.checkAch();
          p.body.x = r.drop[0] * TILE + TILE / 2 - p.body.w / 2; p.body.y = (r.drop[1] + 1) * TILE - p.body.h;
          p.sprite.setDepth(20).setPosition(p.cx, p.body.y + p.body.h);
          this.pipe = null;
        } else {
          this.inRoom = false;
          const [ex, ey] = r.exit;
          p.body.x = ex * TILE + TILE / 2 - p.body.w / 2; p.body.y = ey * TILE - p.body.h;
          this.camX = Phaser.Math.Clamp(p.cx - VIEW_W * CAMERA.posicionX, 0, this.mainW - VIEW_W);
          pp.phase = 'up'; pp.t = 0;
          Sfx.shrink();
        }
        this.cameras.main.flash(200, 7, 6, 26);
      }
    } else {
      p.sprite.setPosition(p.cx, bottom + (1 - Math.min(1, pp.t / D)) * h);
      if (pp.t >= D) { p.sprite.setDepth(20); this.pipe = null; }
    }
  }

  /** Atajo entre mundos: el reto de destino queda abierto y el mapa salta a él. */
  private doWarp(to: string) {
    const p = this.player;
    this.state = 'over';
    this.playerGone = true;
    p.body.vx = 0;
    this.tweens.add({ targets: p.sprite, alpha: 0, scale: 0.3, duration: 300 });
    this.fx.spark.setParticleTint(0xffe08a); this.fx.spark.explode(24, p.cx, p.body.y + p.body.h / 2);
    Music.stop(0.3);
    Sfx.portalOpen();
    this.cameras.main.flash(400, 255, 230, 160);
    const s = load();
    s.warps = [...new Set([...(s.warps ?? []), to])];
    s.lastNode = to;
    persist();
    noteSecret(`atajo:${to}`); this.checkAch();
    this.run.power = p.power;
    clearAttempt(this);
    const world = parseInt(to, 10);
    panel(this, VIEW_W / 2 - 230, 180, 460, 110, 0.92, 0xffc21f).setScrollFactor(0).setDepth(200);
    txt(this, VIEW_W / 2, 220, `¡ATAJO AL MUNDO ${world}!`, 30, '#ffe08a').setOrigin(0.5).setScrollFactor(0).setDepth(201);
    txt(this, VIEW_W / 2, 258, 'El reto ya está abierto en el Mapa Estelar', 15, '#ffffff').setOrigin(0.5).setScrollFactor(0).setDepth(201);
    this.time.delayedCall(2200, () => this.toMap());
  }

  // ---------------------------------------------------------------- muerte
  private onDeath() {
    this.state = 'over';
    this.run.lives--;
    // Mejora «Traje de reserva» (90 fragmentos): se vuelve con el traje de combate
    this.run.power = hasUpgrade('reserva') ? 1 : 0;
    this.run.ecoDouble = false;
    this.stats.deaths++;
    if (!levelRecord(this.level.id).cleared) { const sv = load(); sv.levelDeaths = { ...(sv.levelDeaths ?? {}), [this.level.id]: (sv.levelDeaths?.[this.level.id] ?? 0) + 1 }; }
    persist();
    if (this.run.lives <= 0) {
      const g = panel(this, VIEW_W / 2 - 220, 200, 440, 130, 0.9, 0xff4c6d).setScrollFactor(0).setDepth(200);
      const t = txt(this, VIEW_W / 2, 265, 'FIN DE LA PARTIDA', 40, '#ff6a8a').setOrigin(0.5).setScrollFactor(0).setDepth(201);
      void g; void t;
      this.registry.set('run', newRun());
      this.registry.get('run').lives = START_LIVES;
      clearAttempt(this);
      this.time.delayedCall(2600, () => this.toMap());
    } else {
      this.cameras.main.fadeOut(350, 7, 6, 26);
      this.cameras.main.once('camerafadeoutcomplete', () => this.scene.restart({ levelId: this.level.id }));
    }
  }

  private toMap() {
    persist();
    this.cameras.main.fadeOut(300, 7, 6, 26);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('WorldMap'));
  }

  // ---------------------------------------------------------------- pausa
  private entryCover: Phaser.GameObjects.Rectangle | null = null;
  /** Mejora «Imán de astrocitos» (15 fragmentos). */
  private magnet = false;
  /** Naves: la cámara avanza sola hasta la arena del jefe (ver Mechanics.ts → autoScrollX). */
  private autoScroll: { speed: number; stop: number; camX0: number; t: number } | null = null;
  /** Capa delantera (agua, arena movediza) y estado de las mecánicas del mundo. */
  private frontLayer!: Phaser.Tilemaps.TilemapLayer;
  mechEnv!: MotorEnv;
  private timed!: TimedTiles;
  private timedSprites = new Map<number, Phaser.GameObjects.Image>();
  private geysers: { tx: number; x: number; jet: Phaser.GameObjects.Image }[] = [];
  /** Cañones de Bólidos y tiles sólidos que no se dibujan (los del cañón). */
  private cannons: Cannon[] = [];
  private hiddenTiles: [number, number][] = [];
  /** Trampas de reloj (láser, pinchos, barra de plasma) y sus dibujos */
  private traps: Trap[] = [];
  private trapGfx: { t: Trap; imgs: Phaser.GameObjects.Image[] }[] = [];
  private laserBeams!: Phaser.GameObjects.Graphics;
  private pauseSel = 0;
  private pauseItems: { label: string; text: Phaser.GameObjects.Text; act: () => void }[] = [];
  private pauseCursor: Phaser.GameObjects.Graphics | null = null;

  private openPause() {
    this.state = 'paused';
    // si se pausa durante el fundido de entrada, el fundido se completa (si no, quedaría oscuro)
    if (this.entryCover) { this.tweens.killTweensOf(this.entryCover); this.entryCover.destroy(); this.entryCover = null; }
    Sfx.pause();
    Music.duck(true);
    this.tweens.pauseAll();
    const c = this.add.container(0, 0).setScrollFactor(0).setDepth(300);
    const W = 460, X = VIEW_W / 2 - W / 2, Y = 96, H = 360;
    const shade = this.add.rectangle(0, 0, VIEW_W, VIEW_H, 0x07061a, 0.6).setOrigin(0).setInteractive();
    const g = panel(this, X, Y, W, H, 0.94);
    const title = txt(this, VIEW_W / 2, Y + 38, 'PAUSA', 38, '#7ff6ff').setOrigin(0.5);
    // resumen del intento: reto, fragmentos y tiempo
    const frags = `${this.attempt.fragments.filter(Boolean).length} / 3`;
    const name = txt(this, VIEW_W / 2, Y + 78, `${this.level.id} · ${this.level.name}`, 16, '#ffffff', { strokeThickness: 0 }).setOrigin(0.5);
    const par = this.level.parTime ? ` / ${this.level.parTime} s` : '';
    const info = txt(this, VIEW_W / 2, Y + 102, `Fragmentos  ${frags}      Tiempo  ${Math.floor(this.attempt.elapsed)} s${par}`, 15, '#ffc21f', { strokeThickness: 0 }).setOrigin(0.5);
    this.pauseCursor = this.add.graphics();
    c.add([shade, g, title, name, info, this.pauseCursor]);
    const items: [string, () => void][] = [
      ['Continuar', () => this.closePause()],
      ['Reintentar el reto', () => this.leavePause(true)],
      ['Opciones', () => { this.scene.launch('Options', { from: this.scene.key }); this.scene.pause(); }],
      ['Salir al mapa', () => this.leavePause(false)],
    ];
    this.pauseItems = items.map(([label, act], i) => {
      const text = txt(this, VIEW_W / 2, Y + 150 + i * 46, label, 22, i === 3 ? '#ffc21f' : '#ffffff').setOrigin(0.5);
      text.setInteractive({ useHandCursor: true }).on('pointerdown', () => { this.pauseSel = i; act(); });
      c.add(text);
      return { label, text, act };
    });
    c.add(txt(this, VIEW_W / 2, Y + H - 20, '↑ ↓ elegir   Enter aceptar   Esc continuar', 13, '#b8b0e0', { strokeThickness: 0 }).setOrigin(0.5));
    this.pauseSel = 0;
    this.drawPauseCursor();
    this.pauseUi = c;
  }

  private drawPauseCursor() {
    const g = this.pauseCursor; if (!g) return;
    g.clear();
    const t = this.pauseItems[this.pauseSel].text;
    g.fillStyle(0x7ff6ff, 0.14); g.fillRoundedRect(VIEW_W / 2 - 170, t.y - 19, 340, 38, 10);
    g.lineStyle(2, 0x7ff6ff, 0.7); g.strokeRoundedRect(VIEW_W / 2 - 170, t.y - 19, 340, 38, 10);
    this.pauseItems.forEach((it, i) => it.text.setAlpha(i === this.pauseSel ? 1 : 0.7));
  }

  private updatePause() {
    const c = this.controls;
    if (c.pausePressed || c.backPressed) { this.closePause(); return; }
    const n = this.pauseItems.length;
    if (c.downPressed) { this.pauseSel = (this.pauseSel + 1) % n; Sfx.move(); this.drawPauseCursor(); }
    if (c.upPressed) { this.pauseSel = (this.pauseSel + n - 1) % n; Sfx.move(); this.drawPauseCursor(); }
    if (c.confirmPressed) { this.pauseItems[this.pauseSel].act(); return; }
    if (Phaser.Input.Keyboard.JustDown(this.keyQ)) this.leavePause(false);
  }

  /** Sale de la pausa reiniciando el reto (desde el principio) o volviendo al mapa. */
  private leavePause(retry: boolean) {
    Sfx.select();
    this.tweens.resumeAll();
    this.run.power = this.player.power;
    clearAttempt(this);
    this.state = 'over';
    Music.duck(false);
    Music.stop(0.3);
    if (!retry) { this.toMap(); return; }
    this.cameras.main.fadeOut(250, 7, 6, 26);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.restart({ levelId: this.level.id }));
  }

  private closePause() {
    this.state = 'play';
    Music.duck(false);
    this.tweens.resumeAll();
    this.pauseUi?.destroy();
    this.pauseUi = null;
    this.pauseCursor = null;
  }

  // ---------------------------------------------------------------- fin de nivel
  private clearT = 0;
  private clearStage = 0;
  private playerGone = false;
  private resultCard = 'star';

  private startClear() {
    this.state = 'clear';
    this.clearT = 0; this.clearStage = 0;
    this.player.autoWalk = true;
    this.player.invuln = 0;
    this.resultCard = CARDS[this.cardIdx];
    Music.stop(0.25);
    Sfx.clear();
    const card = this.portal!.card;
    this.tweens.killTweensOf(card);
    this.tweens.add({ targets: card, y: card.y - 120, scale: 1.6, alpha: 0, duration: 1100, ease: 'Cubic.out' });
    this.portal!.openNow(); // por si Nova llega antes de encender todas las luces
    this.saveClear();
  }

  private saveClear() {
    const s = load();
    const id = this.level.id;
    const prev = levelRecord(id);
    const time = Math.round(this.attempt.elapsed);
    const rec = {
      cleared: true,
      bestTime: prev.bestTime === null ? time : Math.min(prev.bestTime, time),
      fragments: prev.fragments.map((v, i) => v || this.attempt.fragments[i]) as [boolean, boolean, boolean],
      bestScore: Math.max(prev.bestScore, this.run.score),
      log: [...(prev.log ?? [])],
      // tarjeta ganada al cruzar el portal (se muestran en el mapa, en "Últimos logros")
      cards: [this.resultCard, ...(prev.cards ?? [])].slice(0, 10),
    };
    // Logros nuevos de esta partida (se muestran en el mapa: los 3 últimos de cada reto)
    const now = Date.now();
    const got: string[] = [];
    if (!prev.cleared) got.push('Reto completado');
    rec.fragments.forEach((v, i) => { if (v && !prev.fragments[i]) got.push(`Fragmento ★${i + 1} encontrado`); });
    if (rec.fragments.every(Boolean) && !prev.fragments.every(Boolean)) got.push('¡Los 3 fragmentos!');
    const par = this.level.parTime;
    if (par && time <= par && !(prev.bestTime !== null && prev.bestTime <= par)) got.push(`Contrarreloj superado (${time} s)`);
    else if (prev.bestTime !== null && time < prev.bestTime) got.push(`Nuevo mejor tiempo: ${time} s`);
    if (prev.cleared && this.run.score > prev.bestScore) got.push(`Nuevo récord: ${this.run.score} pts`);
    got.forEach(text => rec.log.unshift({ t: now, text }));
    rec.log = rec.log.slice(0, 12);
    if (!prev.cleared) s.stats.levelsCleared++;
    s.levels[id] = rec;
    // Los retos se desbloquean por requisitos (ver nodeUnlocked); el mapa vuelve a este reto
    if (!s.unlocked.includes(id)) s.unlocked.push(id);
    s.lastNode = id;
    persist();
    this.checkAch();
  }

  private updateClear(dt: number) {
    this.clearT += dt;
    const p = this.player;
    if (this.portal && p.cx >= this.portal.x && !this.playerGone) {
      this.playerGone = true;
      this.tweens.add({ targets: p.sprite, alpha: 0, scale: 0.3, duration: 300 });
      this.fx.spark.setParticleTint(0x7ff6ff); this.fx.spark.explode(20, p.cx, p.body.y + p.body.h / 2);
      this.portal.flash();
    }
    if (this.clearStage === 0 && this.clearT > 1.4) {
      this.clearStage = 1;
      // Bonus de tiempo
      const secs = Math.ceil(this.timeLeft);
      this.tweens.addCounter({
        from: secs, to: 0, duration: Math.min(1500, secs * 8),
        onUpdate: tw => { const v = Math.round(tw.getValue() ?? 0); const d = Math.ceil(this.timeLeft) - v; if (d > 0) { this.run.score += d * SCORES.timeBonus; this.timeLeft = v; } },
        onComplete: () => { this.timeLeft = 0; this.showResults(); },
      });
    }
    if (this.clearStage === 2 && this.controls.confirmPressed) {
      this.clearStage = 3;
      this.run.power = p.power;
      clearAttempt(this);
      // Tras vencer al Rey Gremlin por primera vez: final del juego y créditos
      if (this.level.id === FINAL_LEVEL && !load().endingSeen) {
        persist();
        this.cameras.main.fadeOut(800, 255, 255, 255);
        this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Ending'));
        return;
      }
      this.toMap();
    }
  }

  private showResults() {
    this.clearStage = 2;
    // Cartas
    this.run.cards.push(this.resultCard);
    let bonusText = '';
    if (this.run.cards.length === 3) {
      const [a, b, c] = this.run.cards;
      if (a === b && b === c) {
        const n = a === 'star' ? 5 : a === 'planet' ? 3 : 2;
        this.run.lives += n; Sfx.oneup();
        load().trio = true; persist(); this.checkAch();
        bonusText = `¡3 cartas iguales! +${n} vidas`;
      }
      this.run.cards = [];
    }
    const rec = levelRecord(this.level.id);
    const D = 200;
    const X = VIEW_W / 2;
    panel(this, X - 270, 92, 540, 380, 0.94).setScrollFactor(0).setDepth(D);
    const t = (y: number, s: string, size: number, col = '#ffffff') => txt(this, X, y, s, size, col).setOrigin(0.5).setScrollFactor(0).setDepth(D + 1);
    t(130, '¡NIVEL COMPLETADO!', 34, '#4cff7a');
    t(170, `${this.level.id} · ${this.level.name}`, 20, '#7ff6ff');
    const fr = this.attempt.fragments.filter(Boolean).length;
    const time = Math.round(this.attempt.elapsed);
    const lines: [boolean, string][] = [
      [true, 'Completar el nivel'],
      [fr === 3, `Fragmentos estelares  ${fr}/3`],
    ];
    lines.forEach(([ok, s], i) => {
      txt(this, X - 210, 210 + i * 40, ok ? '✔' : '✖', 24, ok ? '#4cff7a' : '#ff6a8a').setScrollFactor(0).setDepth(D + 1);
      txt(this, X - 175, 212 + i * 40, s, 20).setScrollFactor(0).setDepth(D + 1);
    });
    // Reto opcional: no cuenta como fallo si no se logra
    const timeOk = time <= this.level.parTime;
    txt(this, X - 210, 290, timeOk ? '★' : '○', 24, timeOk ? '#ffc21f' : '#8a84b8').setScrollFactor(0).setDepth(D + 1);
    txt(this, X - 175, 292, `Opcional: contrarreloj  ${time}s / ${this.level.parTime}s`, 20, timeOk ? '#ffc21f' : '#b8b0e0').setScrollFactor(0).setDepth(D + 1);
    t(350, `Puntuación ${this.run.score}   ·   Récord ${rec.bestScore}`, 18, '#ffc21f');
    const icons = this.run.cards.length ? this.run.cards : [];
    icons.forEach((k, i) => this.add.image(X - 40 + i * 50, 392, `card-${k}`).setScale(0.6).setScrollFactor(0).setDepth(D + 1));
    if (bonusText) t(392, bonusText, 20, '#4cff7a');
    const hint = t(440, 'Pulsa Enter para volver al mapa', 18, '#b8b0e0');
    this.tweens.add({ targets: hint, alpha: 0.3, duration: 600, yoyo: true, repeat: -1 });
  }
}
