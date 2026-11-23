// Genera TODO el arte del juego con Canvas 2D al arrancar.
//
// Cada textura tiene una CLAVE (p.ej. 'nova-s-idle'). Si en public/assets/overrides.json
// se declara un PNG con esa clave, se carga el PNG y aquí se omite el dibujo:
// así el arte provisional se reemplaza sin tocar el código del juego.
import Phaser from 'phaser';
import { TILE, VIEW_W, VIEW_H } from '../config';

type Ctx = CanvasRenderingContext2D;
let scene: Phaser.Scene;

function tex(key: string, w: number, h: number, draw: (c: Ctx) => void) {
  if (scene.textures.exists(key)) return; // reemplazado por un PNG
  const t = scene.textures.createCanvas(key, w, h)!;
  draw(t.context);
  t.refresh();
}

function rr(c: Ctx, x: number, y: number, w: number, h: number, r: number) {
  r = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}
function lg(c: Ctx, x0: number, y0: number, x1: number, y1: number, stops: [number, string][]) {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  for (const [o, col] of stops) g.addColorStop(o, col);
  return g;
}
function rg(c: Ctx, x: number, y: number, r: number, stops: [number, string][]) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  for (const [o, col] of stops) g.addColorStop(o, col);
  return g;
}
function circle(c: Ctx, x: number, y: number, r: number, fill: string | CanvasGradient) {
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = fill; c.fill();
}
function rng(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ------------------------------------------------------------------ Nova (astronauta)
interface NovaPal { suit: string; shade: string; accent: string; visorA: string; visorB: string; pack: string }
const PAL_NORMAL: NovaPal = { suit: '#f6f8ff', shade: '#aeb8e6', accent: '#ff8a3d', visorA: '#8af8ff', visorB: '#1d3fd6', pack: '#ff7a2e' };
const PAL_PLASMA: NovaPal = { suit: '#fff3fb', shade: '#d9a8e6', accent: '#b04cff', visorA: '#fff07a', visorB: '#ff3d8f', pack: '#9a3cff' };

type Pose = 'idle' | 'run0' | 'run1' | 'run2' | 'jump' | 'skid' | 'duck' | 'dead';

function drawNova(c: Ctx, W: number, H: number, big: boolean, p: NovaPal, pose: Pose) {
  const s = big ? 1.2 : 1;
  const duck = pose === 'duck';
  // Dimensiones base (se apilan desde abajo)
  const legH = duck ? 4 : big ? 18 : 7;
  const bodyH = duck ? 12 : big ? 20 : 10;
  const hr = 10 * s;
  const cx = W / 2 + (pose === 'skid' ? -1 : 0);
  const legTop = H - legH - 1;
  const bodyTop = legTop - bodyH + 3;
  const headY = bodyTop - hr + 4;
  const bodyW = big ? 18 : 14;
  const legW = big ? 7 : 6;

  c.lineJoin = 'round';
  const outline = '#1a1640';

  if (pose === 'dead') {
    // De frente, brazos arriba
    c.fillStyle = p.suit; rr(c, cx - bodyW / 2, bodyTop, bodyW, bodyH + legH, 5); c.fill();
    c.strokeStyle = outline; c.lineWidth = 1.5; c.stroke();
    c.fillStyle = p.suit;
    rr(c, cx - bodyW / 2 - 6, bodyTop - 8, 5, 12, 2.5); c.fill(); c.stroke();
    rr(c, cx + bodyW / 2 + 1, bodyTop - 8, 5, 12, 2.5); c.fill(); c.stroke();
    circle(c, cx, headY, hr, lg(c, 0, headY - hr, 0, headY + hr, [[0, '#ffffff'], [1, p.shade]]));
    c.strokeStyle = outline; c.stroke();
    rr(c, cx - hr * 0.7, headY - hr * 0.45, hr * 1.4, hr * 0.95, hr * 0.4);
    c.fillStyle = lg(c, 0, headY - hr, 0, headY + hr, [[0, p.visorA], [1, p.visorB]]); c.fill();
    c.strokeStyle = '#ffffff'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(cx - 5, headY - 3); c.lineTo(cx - 1, headY + 1); c.moveTo(cx - 1, headY - 3); c.lineTo(cx - 5, headY + 1);
    c.moveTo(cx + 1, headY - 3); c.lineTo(cx + 5, headY + 1); c.moveTo(cx + 5, headY - 3); c.lineTo(cx + 1, headY + 1); c.stroke();
    return;
  }

  // Desplazamientos de piernas por pose: [trasera dx, trasera dy, delantera dx, delantera dy]
  const legs: Record<string, number[]> = {
    idle: [-3, 0, 3, 0], run0: [-6, -1, 6, 0], run1: [-1, -2, 1, 0], run2: [5, 0, -4, -2],
    jump: [-6, -3, 6, -5], skid: [-5, 0, 7, 0], duck: [-4, 0, 4, 0],
  };
  const [bdx, bdy, fdx, fdy] = legs[pose];

  // Mochila
  c.fillStyle = lg(c, 0, bodyTop, 0, bodyTop + bodyH, [[0, p.pack], [1, '#a33d10']]);
  rr(c, cx - bodyW / 2 - 5, bodyTop - 1, 8, bodyH + 1, 3); c.fill();
  c.strokeStyle = outline; c.lineWidth = 1.5; c.stroke();
  // Llama del propulsor al saltar
  if (pose === 'jump') {
    c.fillStyle = rg(c, cx - bodyW / 2 - 1, bodyTop + bodyH + 4, 6, [[0, '#fff6c0'], [0.5, '#ffb03a'], [1, 'rgba(255,80,40,0)']]);
    c.beginPath(); c.arc(cx - bodyW / 2 - 1, bodyTop + bodyH + 4, 6, 0, Math.PI * 2); c.fill();
  }

  // Pierna trasera
  c.fillStyle = p.shade;
  rr(c, cx - legW / 2 + bdx - 2, legTop + bdy, legW, legH + 1, 2.5); c.fill(); c.strokeStyle = outline; c.stroke();
  c.fillStyle = '#3a3470'; rr(c, cx - legW / 2 + bdx - 3, legTop + bdy + legH - 3, legW + 2, 4, 2); c.fill();

  // Cuerpo
  c.fillStyle = lg(c, cx - bodyW / 2, 0, cx + bodyW / 2, 0, [[0, p.shade], [0.35, p.suit], [1, p.suit]]);
  rr(c, cx - bodyW / 2, bodyTop, bodyW, bodyH, big ? 6 : 4); c.fill(); c.stroke();
  c.fillStyle = p.accent; c.fillRect(cx - bodyW / 2 + 1, bodyTop + bodyH * 0.55, bodyW - 2, big ? 3 : 2);
  if (big) { circle(c, cx + 3, bodyTop + 6, 2.5, '#5ff5e0'); circle(c, cx + 3, bodyTop + 6, 1, '#ffffff'); }

  // Pierna delantera
  c.fillStyle = p.suit;
  rr(c, cx - legW / 2 + fdx + 1, legTop + fdy, legW, legH + 1, 2.5); c.fill(); c.strokeStyle = outline; c.stroke();
  c.fillStyle = '#3a3470'; rr(c, cx - legW / 2 + fdx + 1, legTop + fdy + legH - 3, legW + 2, 4, 2); c.fill();

  // Brazo
  const armSwing: Record<string, number[]> = {
    idle: [2, 2], run0: [-2, 1], run1: [2, 0], run2: [5, 1], jump: [5, -6], skid: [-4, -2], duck: [3, 1],
  };
  const [ax, ay] = armSwing[pose];
  c.fillStyle = p.suit;
  rr(c, cx + ax - 2, bodyTop + 2 + ay, 5, big ? 13 : 8, 2.5); c.fill(); c.strokeStyle = outline; c.stroke();
  circle(c, cx + ax + 0.5, bodyTop + 2 + ay + (big ? 13 : 8), big ? 3 : 2.3, p.accent);

  // Casco
  c.fillStyle = lg(c, 0, headY - hr, 0, headY + hr, [[0, '#ffffff'], [0.7, p.suit], [1, p.shade]]);
  c.beginPath(); c.arc(cx, headY, hr, 0, Math.PI * 2); c.fill(); c.strokeStyle = outline; c.lineWidth = 1.5; c.stroke();
  // Antena
  c.strokeStyle = '#8a92c0'; c.lineWidth = 1.5;
  c.beginPath(); c.moveTo(cx - hr * 0.4, headY - hr + 1); c.lineTo(cx - hr * 0.6, headY - hr - 5); c.stroke();
  circle(c, cx - hr * 0.6, headY - hr - 5.5, 2.2, rg(c, cx - hr * 0.6, headY - hr - 5.5, 3, [[0, '#ffffff'], [1, p.accent]]));
  // Visor
  const vx = cx + hr * 0.18, vw = hr * 1.45, vh = hr * 1.05;
  rr(c, vx - vw / 2 + 2, headY - vh / 2 + 0.5, vw, vh, vh * 0.45);
  c.fillStyle = lg(c, 0, headY - vh / 2, 0, headY + vh / 2, [[0, p.visorA], [1, p.visorB]]); c.fill();
  c.strokeStyle = '#141040'; c.lineWidth = 1.2; c.stroke();
  // Brillo del visor
  c.fillStyle = 'rgba(255,255,255,0.85)';
  rr(c, vx - vw / 2 + 4, headY - vh / 2 + 2, vw * 0.45, 2.5, 1.2); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.5)';
  circle(c, vx + vw / 2 - 3, headY + vh / 2 - 3.5, 1.3, 'rgba(255,255,255,0.6)');
}

function makeNova() {
  const poses: Pose[] = ['idle', 'run0', 'run1', 'run2', 'jump', 'skid', 'dead'];
  for (const pose of poses) tex(`nova-s-${pose}`, 32, 32, c => drawNova(c, 32, 32, false, PAL_NORMAL, pose));
  for (const pose of [...poses, 'duck' as Pose]) {
    tex(`nova-b-${pose}`, 36, 64, c => drawNova(c, 36, 64, true, PAL_NORMAL, pose));
    tex(`nova-f-${pose}`, 36, 64, c => drawNova(c, 36, 64, true, PAL_PLASMA, pose));
  }
}

// (Los enemigos robot se generan en EnemySprites.ts a partir de arte/enemigos.)

// ------------------------------------------------------------------ Objetos
function star(c: Ctx, x: number, y: number, R: number, r: number, n = 5) {
  c.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / n;
    const rad = i % 2 ? r : R;
    c.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
  }
  c.closePath();
}

function makeItems() {
  tex('coin', 22, 28, c => {
    c.shadowColor = '#ffd84c'; c.shadowBlur = 6;
    c.beginPath();
    for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + (i * Math.PI) / 3; c.lineTo(11 + Math.cos(a) * 9, 14 + Math.sin(a) * 12); }
    c.closePath();
    c.fillStyle = lg(c, 0, 2, 0, 26, [[0, '#fff3a0'], [0.5, '#ffc21f'], [1, '#e07a00']]); c.fill();
    c.shadowBlur = 0; c.strokeStyle = '#7a3b00'; c.lineWidth = 1.5; c.stroke();
    c.beginPath();
    for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + (i * Math.PI) / 3; c.lineTo(11 + Math.cos(a) * 4.5, 14 + Math.sin(a) * 6.5); }
    c.closePath(); c.fillStyle = rg(c, 11, 14, 7, [[0, '#ffffff'], [1, '#7ff6ff']]); c.fill();
  });
  tex('fragment', 34, 34, c => {
    c.shadowColor = '#ff7af0'; c.shadowBlur = 8;
    star(c, 17, 18, 14, 6.5);
    c.fillStyle = lg(c, 0, 4, 0, 30, [[0, '#ffe4ff'], [0.5, '#ff7af0'], [1, '#8a3cff']]); c.fill();
    c.shadowBlur = 0; c.strokeStyle = '#ffffff'; c.lineWidth = 2; c.stroke();
    star(c, 17, 18, 6, 3); c.fillStyle = 'rgba(255,255,255,0.9)'; c.fill();
  });
  tex('fragment-empty', 34, 34, c => {
    star(c, 17, 18, 13, 6); c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineWidth = 2; c.stroke();
    c.fillStyle = 'rgba(40,30,80,0.6)'; c.fill();
  });
  tex('crystal', 28, 30, c => {
    c.shadowColor = '#ff5fae'; c.shadowBlur = 8;
    c.beginPath(); c.moveTo(14, 2); c.lineTo(25, 12); c.lineTo(14, 28); c.lineTo(3, 12); c.closePath();
    c.fillStyle = lg(c, 0, 2, 0, 28, [[0, '#ffd0ea'], [0.45, '#ff5fae'], [1, '#a0105a']]); c.fill();
    c.shadowBlur = 0; c.strokeStyle = '#ffffff'; c.lineWidth = 1.5; c.stroke();
    c.beginPath(); c.moveTo(3, 12); c.lineTo(25, 12); c.moveTo(14, 2); c.lineTo(10, 12); c.lineTo(14, 28); c.moveTo(14, 2); c.lineTo(18, 12); c.lineTo(14, 28);
    c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 1; c.stroke();
    circle(c, 10, 18, 1.8, '#2a0418'); circle(c, 18, 18, 1.8, '#2a0418');
  });
  tex('flower', 30, 32, c => {
    c.fillStyle = '#2fb85a'; c.fillRect(14, 16, 3, 16);
    c.beginPath(); c.ellipse(9, 26, 6, 2.5, -0.4, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.ellipse(22, 26, 6, 2.5, 0.4, 0, Math.PI * 2); c.fill();
    c.shadowColor = '#c46aff'; c.shadowBlur = 8;
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      c.beginPath(); c.ellipse(15 + Math.cos(a) * 7, 12 + Math.sin(a) * 7, 5, 3.5, a, 0, Math.PI * 2);
      c.fillStyle = i % 2 ? '#b04cff' : '#e08aff'; c.fill();
    }
    c.shadowBlur = 0;
    circle(c, 15, 12, 5.5, rg(c, 15, 12, 6, [[0, '#ffffff'], [0.6, '#fff07a'], [1, '#ff8a3d']]));
  });
  tex('oneup', 28, 28, c => {
    c.shadowColor = '#4cff7a'; c.shadowBlur = 6;
    rr(c, 4, 4, 20, 20, 4); c.fillStyle = lg(c, 0, 4, 0, 24, [[0, '#7affa0'], [1, '#1a9a4a']]); c.fill();
    c.shadowBlur = 0; c.strokeStyle = '#0a3a1a'; c.lineWidth = 1.5; c.stroke();
    c.fillStyle = '#c8ffd8';
    for (let i = 0; i < 3; i++) { c.fillRect(7 + i * 6, 0, 2, 4); c.fillRect(7 + i * 6, 24, 2, 4); c.fillRect(0, 7 + i * 6, 4, 2); c.fillRect(24, 7 + i * 6, 4, 2); }
    c.fillStyle = '#0a3a1a'; c.font = 'bold 9px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('1UP', 14, 14.5);
  });
  tex('plasma', 16, 16, c => {
    circle(c, 8, 8, 8, rg(c, 8, 8, 8, [[0, '#ffffff'], [0.35, '#ffb0ff'], [0.7, '#b04cff'], [1, 'rgba(120,40,255,0)']]));
  });
  tex('spark', 8, 8, c => circle(c, 4, 4, 4, rg(c, 4, 4, 4, [[0, '#ffffff'], [1, 'rgba(255,255,255,0)']])));
  tex('debris', 12, 12, c => {
    rr(c, 1, 1, 10, 10, 2); c.fillStyle = '#5a6cc0'; c.fill(); c.strokeStyle = '#232a5c'; c.lineWidth = 1.5; c.stroke();
  });
  tex('beacon-off', 24, 72, c => drawBeacon(c, false));
  tex('beacon-on', 24, 72, c => drawBeacon(c, true));
  // (El Portal Estelar se genera en PortalSprites.ts a partir de arte/portal.)
  for (const k of ['star', 'planet', 'rocket'] as const) tex(`card-${k}`, CARD_SIZE, CARD_SIZE, c => drawCard(c, k));
}

/** Tarjetas del portal: cuadradas (lado igual) con el borde redondeado. */
export const CARD_SIZE = 48;

function drawBeacon(c: Ctx, on: boolean) {
  c.fillStyle = '#8a92c0'; c.fillRect(10, 14, 4, 56);
  c.fillStyle = '#3a3470'; rr(c, 4, 64, 16, 8, 2); c.fill();
  const col = on ? '#4cff7a' : '#ff4c6d';
  if (on) { c.shadowColor = col; c.shadowBlur = 10; }
  circle(c, 12, 10, 8, rg(c, 12, 10, 8, [[0, '#ffffff'], [0.4, col], [1, on ? '#0a7a3a' : '#7a0a2a']]));
  c.shadowBlur = 0;
  c.fillStyle = col; c.beginPath(); c.moveTo(14, 18); c.lineTo(24, 22); c.lineTo(14, 26); c.fill();
}

function drawCard(c: Ctx, kind: 'star' | 'planet' | 'rocket') {
  const S = CARD_SIZE, m = S / 2;
  // cuadrado con el borde redondeado: marco oscuro, borde cian y fondo claro
  rr(c, 1.5, 1.5, S - 3, S - 3, 11); c.fillStyle = '#3a3470'; c.fill();
  rr(c, 4, 4, S - 8, S - 8, 9); c.fillStyle = lg(c, 0, 0, 0, S, [[0, '#ffffff'], [1, '#c8d0ff']]); c.fill();
  c.strokeStyle = '#7ff6ff'; c.lineWidth = 2; c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.7)'; rr(c, 8, 7, S - 22, 4, 2); c.fill();   // brillo
  c.save(); c.translate(m - 22, m - 26);   // los iconos se dibujaron para 44×52: se centran en el cuadrado
  if (kind === 'star') { star(c, 22, 26, 14, 6.5); c.fillStyle = lg(c, 0, 12, 0, 40, [[0, '#fff07a'], [1, '#ff8a1f']]); c.fill(); c.strokeStyle = '#7a3b00'; c.lineWidth = 2; c.stroke(); }
  if (kind === 'planet') {
    circle(c, 22, 26, 10, lg(c, 0, 16, 0, 36, [[0, '#7ff6ff'], [1, '#1d3fd6']]));
    c.strokeStyle = '#b04cff'; c.lineWidth = 3; c.beginPath(); c.ellipse(22, 26, 16, 4.5, -0.35, 0, Math.PI * 2); c.stroke();
  }
  if (kind === 'rocket') {
    c.fillStyle = '#ff4c6d'; c.beginPath(); c.moveTo(22, 12); c.quadraticCurveTo(31, 22, 27.5, 35); c.lineTo(16.5, 35); c.quadraticCurveTo(13, 22, 22, 12); c.fill();
    circle(c, 22, 23, 3.6, '#7ff6ff');
    c.fillStyle = '#ffc21f'; c.beginPath(); c.moveTo(17.5, 36); c.lineTo(22, 43); c.lineTo(26.5, 36); c.fill();
  }
  c.restore();
}

// ------------------------------------------------------------------ Tiles
// Tileset de 15 tiles: índice = valor del enum T (TileWorld.ts); el 14 es el suelo de relleno.
export const TILESET_COUNT = 22;   // = TILE_KINDS en TileWorld.ts
export const TILE_GROUND_FILL = 14;

/**
 * Paleta del suelo de cada tema: corteza superior (3 tonos), cuerpo (2 tonos), piedras claras y oscuras,
 * y si el cuerpo lleva paneles de metal (fortalezas, naves).
 */
interface GroundPal { crust: [string, string, string]; body: [string, string]; light: string; dark: string; metal?: boolean }
export const GROUND_PAL: Record<string, GroundPal> = {
  pradera: { crust: ['#e4e0f6', '#a8a4c6', '#6e6a92'], body: ['#4a4668', '#2c2848'], light: 'rgba(170,166,210,0.25)', dark: 'rgba(12,10,30,0.45)' },
  desierto: { crust: ['#ffd2a8', '#e88a52', '#a8462a'], body: ['#7a3020', '#4a1c14'], light: 'rgba(255,170,120,0.25)', dark: 'rgba(40,10,5,0.45)' },
  oceano: { crust: ['#ffffff', '#bfe4fa', '#6fa8d8'], body: ['#2a5a8a', '#163a66'], light: 'rgba(190,230,255,0.3)', dark: 'rgba(5,20,50,0.45)' },
  gigante: { crust: ['#ffe2a0', '#e0a850', '#9a6424'], body: ['#5a3a1a', '#3a2410'], light: 'rgba(255,210,140,0.25)', dark: 'rgba(30,15,5,0.45)' },
  cielo: { crust: ['#ffffff', '#ffeab8', '#e8b860'], body: ['#8a6ab8', '#5a3a8a'], light: 'rgba(255,230,180,0.25)', dark: 'rgba(30,15,60,0.4)' },
  hielo: { crust: ['#ffffff', '#d8f0ff', '#94c8ec'], body: ['#5a8ab8', '#36608e'], light: 'rgba(230,248,255,0.35)', dark: 'rgba(10,30,60,0.4)' },
  jungla: { crust: ['#c8ff8a', '#62d65a', '#24884a'], body: ['#4a3420', '#2a1c10'], light: 'rgba(170,140,90,0.25)', dark: 'rgba(15,8,2,0.5)' },
  nucleo: { crust: ['#ffb08a', '#c8463a', '#5a1a24'], body: ['#2e1824', '#180c14'], light: 'rgba(255,90,60,0.3)', dark: 'rgba(5,0,5,0.5)' },
  fortaleza: { crust: ['#e0e6ff', '#9aa2cc', '#5a6290'], body: ['#3e3e62', '#24243e'], light: 'rgba(200,210,255,0.2)', dark: 'rgba(5,5,20,0.5)', metal: true },
  nave: { crust: ['#f0f2ff', '#b4b8dc', '#6a6e98'], body: ['#4c4c70', '#2c2c48'], light: 'rgba(255,80,120,0.35)', dark: 'rgba(5,5,20,0.5)', metal: true },
  castillo: { crust: ['#d8d0ff', '#8a80c0', '#463c80'], body: ['#2e2850', '#1a1634'], light: 'rgba(255,60,100,0.3)', dark: 'rgba(5,0,15,0.5)', metal: true },
};
/** Temas con tileset propio ('tiles-<tema>'); 'pradera' usa el tileset base 'tiles'. */
export const TILE_THEMES = Object.keys(GROUND_PAL);

function groundBody(c: Ctx, x: number, p: GroundPal, R: () => number, y0: number) {
  const S = TILE;
  c.fillStyle = lg(c, 0, 0, 0, S, [[0, p.body[0]], [1, p.body[1]]]); c.fillRect(x, 0, S, S);
  if (p.metal) {
    // paneles remachados
    c.strokeStyle = p.dark; c.lineWidth = 2; c.strokeRect(x + 1, 1, S - 2, S - 2);
    for (const [dx, dy] of [[5, y0 + 4], [S - 5, y0 + 4], [5, S - 5], [S - 5, S - 5]]) circle(c, x + dx, dy, 1.6, p.light);
  } else {
    for (let i = 0; i < 6; i++) circle(c, x + 4 + R() * 24, y0 + 3 + R() * (S - y0 - 6), 1 + R() * 2, i % 2 ? p.dark : p.light);
  }
}
function drawGroundTop(c: Ctx, x: number, p: GroundPal = GROUND_PAL.pradera) {
  const S = TILE, R = rng(3 + x);
  groundBody(c, x, p, R, 13);
  if (p.metal) {
    // placa superior lisa con franja de aviso
    c.fillStyle = lg(c, 0, 0, 0, 10, [[0, p.crust[0]], [0.5, p.crust[1]], [1, p.crust[2]]]); c.fillRect(x, 0, S, 10);
    c.fillStyle = p.light; for (let k = 0; k < 4; k++) c.fillRect(x + k * 8 + 2, 10, 4, 2);
  } else {
    // corteza con borde inferior irregular (empieza y acaba a la misma altura → sin costuras)
    c.fillStyle = lg(c, 0, 0, 0, 13, [[0, p.crust[0]], [0.35, p.crust[1]], [1, p.crust[2]]]);
    c.beginPath(); c.moveTo(x, 0); c.lineTo(x + S, 0); c.lineTo(x + S, 10);
    for (const [px, py] of [[27, 12], [22, 9], [17, 13], [11, 10], [6, 12], [0, 10]]) c.lineTo(x + px, py);
    c.closePath(); c.fill();
    // pequeños cráteres y guijarros en la corteza
    c.fillStyle = p.dark; c.beginPath(); c.ellipse(x + 9, 5, 3.2, 1.4, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.45)'; c.beginPath(); c.ellipse(x + 9.6, 6, 2.2, 0.7, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = p.dark; c.beginPath(); c.ellipse(x + 23, 6, 2.2, 1, 0, 0, Math.PI * 2); c.fill();
    circle(c, x + 16, 4, 1.1, p.dark);
  }
  // filo iluminado
  c.fillStyle = 'rgba(255,255,255,0.6)'; c.fillRect(x, 0, S, 2);
}
function drawGroundFill(c: Ctx, x: number, p: GroundPal = GROUND_PAL.pradera) {
  groundBody(c, x, p, rng(11 + x), 0);
}
/** Lava: magma brillante con burbujas (mortal al tocarla). */
function drawLava(c: Ctx, x: number) {
  const S = TILE;
  c.fillStyle = lg(c, 0, 0, 0, S, [[0, '#ffe680'], [0.25, '#ff8a2a'], [0.7, '#e0302a'], [1, '#7a1020']]); c.fillRect(x, 0, S, S);
  c.fillStyle = 'rgba(255,255,200,0.7)';
  c.beginPath(); c.moveTo(x, 4); for (let k = 0; k <= 4; k++) c.lineTo(x + k * 8, k % 2 ? 2 : 6); c.lineTo(x + S, 0); c.lineTo(x, 0); c.closePath(); c.fill();
  for (const [dx, dy, r] of [[8, 14, 2.5], [22, 20, 3], [14, 26, 1.8]]) circle(c, x + dx, dy, r, 'rgba(255,230,140,0.55)');
}
function drawBrick(c: Ctx, x: number) {
  const S = TILE;
  c.fillStyle = lg(c, 0, 0, 0, S, [[0, '#6a7ee0'], [1, '#3a4aa0']]); c.fillRect(x, 0, S, S);
  c.fillStyle = '#1e2560';
  c.fillRect(x, 0, S, 2); c.fillRect(x, 15, S, 2); c.fillRect(x, S - 2, S, 2);
  c.fillRect(x + 15, 0, 2, 16); c.fillRect(x, 16, 2, 16); c.fillRect(x + S - 2, 16, 2, 16);
  c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(x + 2, 2, 13, 2); c.fillRect(x + 17, 2, 13, 2); c.fillRect(x + 2, 17, 28, 2);
  circle(c, x + 8, 9, 1.3, '#9fb0ff'); circle(c, x + 24, 9, 1.3, '#9fb0ff'); circle(c, x + 16, 24, 1.3, '#9fb0ff');
}
function drawBox(c: Ctx, x: number, used: boolean) {
  const S = TILE;
  rr(c, x + 1, 1, S - 2, S - 2, 5);
  c.fillStyle = used ? lg(c, 0, 0, 0, S, [[0, '#7a6e90'], [1, '#4a4060']]) : lg(c, 0, 0, 0, S, [[0, '#ffe680'], [0.5, '#ffb21f'], [1, '#e0700a']]);
  c.fill(); c.strokeStyle = used ? '#2a2440' : '#6a2e00'; c.lineWidth = 2; c.stroke();
  for (const [dx, dy] of [[5, 5], [S - 5, 5], [5, S - 5], [S - 5, S - 5]]) circle(c, x + dx, dy, 1.6, used ? '#2a2440' : '#7a3b00');
  if (!used) {
    c.font = 'bold 20px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = '#7a3b00'; c.fillText('?', x + 17, 18);
    c.fillStyle = '#ffffff'; c.fillText('?', x + 16, 16.5);
  }
}
function drawSolid(c: Ctx, x: number) {
  const S = TILE;
  c.fillStyle = lg(c, 0, 0, 0, S, [[0, '#c0c8e8'], [1, '#6a7498']]); c.fillRect(x, 0, S, S);
  c.fillStyle = 'rgba(255,255,255,0.6)'; c.fillRect(x, 0, S, 3); c.fillRect(x, 0, 3, S);
  c.fillStyle = 'rgba(20,20,50,0.5)'; c.fillRect(x, S - 3, S, 3); c.fillRect(x + S - 3, 0, 3, S);
  c.fillStyle = 'rgba(20,20,50,0.25)'; c.fillRect(x + 8, 8, 16, 16);
  for (const [dx, dy] of [[6, 6], [S - 6, 6], [6, S - 6], [S - 6, S - 6]]) circle(c, x + dx, dy, 1.8, '#4a5070');
}
function drawPlatform(c: Ctx, x: number) {
  const S = TILE;
  c.shadowColor = '#5ff5e0'; c.shadowBlur = 6;
  rr(c, x, 1, S, 9, 3); c.fillStyle = lg(c, 0, 1, 0, 10, [[0, '#d0fff8'], [0.5, '#5ff5e0'], [1, '#128a8a']]); c.fill();
  c.shadowBlur = 0;
  c.fillStyle = 'rgba(95,245,224,0.18)'; c.fillRect(x + 4, 10, S - 8, 6);
}
/**
 * Silo de lanzamiento alienígena de 1 tile de ancho (mismo diseño que el tubo de Garfio en arte/enemigos):
 * metal oscuro, paneles violeta metálico, luz rojo-magenta y escotilla con aro rojo.
 * Proporción del diseño: boca a todo el ancho del tile y cuerpo al ~85 %.
 */
/** Ancho visual del silo (px). La colisión sigue siendo de 1 tile (32 px); el dibujo sobresale un poco por los lados. */
export const SILO_W = 42;
/** Alto del borde superior (boca) del silo: 1/3 menos que el tile completo. */
const SILO_RIM_H = 20;

/**
 * Silo de lanzamiento alienígena (mismo diseño que el tubo de Garfio en arte/enemigos):
 * metal oscuro, paneles violeta metálico, luz rojo-magenta y escotilla con aro rojo.
 * Se dibuja en un lienzo de SILO_W × 32: "top" = boca (20 px) + inicio del cuerpo; "body" = cuerpo.
 */
function drawSilo(c: Ctx, top: boolean) {
  const W = SILO_W, S = TILE;
  const LINE = '#0a0b18', VIOLET = '#8f63ff', VIOLET_HI = '#cbb0ff', ACCENT = '#ff2f6d';
  const grad = lg(c, 0, 0, W, 0, [[0, '#101222'], [0.3, '#3d4366'], [0.46, '#6d76a2'], [0.72, '#2a2e4c'], [1, '#0a0b16']]);
  // cuerpo (~86 % del ancho): paneles violeta a los lados y luz roja en el centro
  const bw = Math.round(W * 0.86), bx = (W - bw) / 2;
  const body = (y0: number, light: boolean) => {
    c.fillStyle = grad; c.fillRect(bx, y0, bw, S - y0);
    c.fillStyle = LINE; c.fillRect(bx, y0, 1.5, S - y0); c.fillRect(bx + bw - 1.5, y0, 1.5, S - y0);
    for (const px of [bx + 3.5, bx + bw - 8.5]) {
      c.fillStyle = VIOLET; c.fillRect(px, y0, 5, S - y0);
      c.fillStyle = VIOLET_HI; c.globalAlpha = 0.55; c.fillRect(px + 1.2, y0, 1.2, S - y0); c.globalAlpha = 1;
    }
    if (light) {
      c.fillStyle = ACCENT; c.globalAlpha = 0.2; rr(c, W / 2 - 5, 9, 10, 14, 3); c.fill(); c.globalAlpha = 1;
      c.fillStyle = '#0b0c19'; rr(c, W / 2 - 3.5, 10.5, 7, 11, 2); c.fill();
      c.fillStyle = ACCENT; rr(c, W / 2 - 2, 12, 4, 8, 1.2); c.fill();
    }
  };
  if (!top) { body(0, true); return; }
  // bajo la boca asoma el inicio del cuerpo
  body(SILO_RIM_H - 2, false);
  // boca: borde con banda violeta, remaches y abertura con aro rojo
  const R = SILO_RIM_H;
  rr(c, 0.5, 1.5, W - 1, R - 1.5, 4); c.fillStyle = grad; c.fill();
  c.strokeStyle = LINE; c.lineWidth = 1.6; c.stroke();
  c.fillStyle = VIOLET; c.fillRect(2, R - 7, W - 4, 3);
  c.fillStyle = VIOLET_HI; c.globalAlpha = 0.6; c.fillRect(2, R - 7, W - 4, 1); c.globalAlpha = 1;
  for (let i = 0; i < 5; i++) circle(c, 5 + i * ((W - 10) / 4), R - 11.5, 1, '#7880aa');
  c.beginPath(); c.ellipse(W / 2, 5, W * 0.3, 2.6, 0, 0, Math.PI * 2);
  c.fillStyle = '#04040a'; c.fill(); c.strokeStyle = ACCENT; c.lineWidth = 1.2; c.stroke();
  // hojas de iris recogidas a los lados de la abertura
  c.fillStyle = '#3d4366'; c.strokeStyle = LINE; c.lineWidth = 0.8;
  for (const sx of [-1, 1]) {
    const x0 = W / 2 + sx * (W * 0.3 + 0.5);
    c.beginPath(); c.moveTo(x0, 2); c.lineTo(x0 + sx * 3, 2); c.lineTo(x0 + sx * 1.5, 7); c.lineTo(x0 - sx, 7); c.closePath(); c.fill(); c.stroke();
  }
  // chevrones de advertencia
  c.strokeStyle = ACCENT; c.lineWidth = 1.2;
  for (const sx of [-1, 1]) { const cx = W / 2 + sx * (W / 2 - 4.5); c.beginPath(); c.moveTo(cx, 8.5); c.lineTo(cx - sx * 2.2, 10.5); c.lineTo(cx, 12.5); c.stroke(); }
}
/** Cristal de rebote: gema facetada rosa-cian sobre una base metálica, con brillo. */
function drawBounce(c: Ctx, x: number) {
  const S = TILE;
  // base metálica (mismo lenguaje que los silos)
  rr(c, x + 1, S - 9, S - 2, 8, 3); c.fillStyle = lg(c, 0, S - 9, 0, S, [[0, '#6d76a2'], [1, '#262a45']]); c.fill();
  c.strokeStyle = '#0a0b18'; c.lineWidth = 1.5; c.stroke();
  c.fillStyle = '#ff2f6d'; c.fillRect(x + 6, S - 5, 4, 2); c.fillRect(x + S - 10, S - 5, 4, 2);
  // gema
  c.save();
  c.shadowColor = '#7ff6ff'; c.shadowBlur = 8;
  c.beginPath(); c.moveTo(x + 4, S - 10); c.lineTo(x + 9, 3); c.lineTo(x + S - 9, 3); c.lineTo(x + S - 4, S - 10); c.closePath();
  c.fillStyle = lg(c, x, 3, x + S, S - 10, [[0, '#ffd0f4'], [0.45, '#ff7ad8'], [0.55, '#7ff6ff'], [1, '#3b7bff']]); c.fill();
  c.restore();
  c.strokeStyle = '#ffffff'; c.lineWidth = 1.5;
  c.beginPath(); c.moveTo(x + 4, S - 10); c.lineTo(x + 9, 3); c.lineTo(x + S - 9, 3); c.lineTo(x + S - 4, S - 10); c.closePath(); c.stroke();
  // facetas
  c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 1;
  c.beginPath();
  c.moveTo(x + 9, 3); c.lineTo(x + 13, S - 10); c.moveTo(x + S - 9, 3); c.lineTo(x + S - 13, S - 10);
  c.moveTo(x + 6, 10); c.lineTo(x + S - 6, 10);
  c.stroke();
  // flecha hacia arriba (indica el rebote)
  c.fillStyle = 'rgba(255,255,255,0.9)';
  c.beginPath(); c.moveTo(x + S / 2, 11); c.lineTo(x + S / 2 + 4, 16); c.lineTo(x + S / 2 - 4, 16); c.closePath(); c.fill();
}

function drawTileset(c: Ctx, pal: GroundPal = GROUND_PAL.pradera) {
  const at = (i: number) => i * TILE;
  drawGroundTop(c, at(1), pal); // 1 Ground (superficie; el relleno se elige al renderizar)
  drawBrick(c, at(2));          // 2 Brick
  drawBox(c, at(3), false);     // 3 BoxCoin
  drawBox(c, at(4), false);     // 4 BoxPower
  drawBox(c, at(5), false);     // 5 BoxLife
  drawBrick(c, at(6));          // 6 BoxMulti (parece un ladrillo)
  drawBox(c, at(7), true);      // 7 Used
  drawSolid(c, at(8));          // 8 Solid
  drawPlatform(c, at(9));       // 9 Platform
  // 10-11 silo: el tile queda transparente (solo colisión); se dibuja con las texturas
  // 'silo-top' / 'silo-body', más anchas que el tile, que GameScene coloca encima. 13 libre.
  drawLava(c, at(12));          // 12 Lava (mortal)
  drawGroundFill(c, at(14), pal); // 14 suelo de relleno (debajo de otro suelo)
  drawBounce(c, at(15));        // 15 Cristal de rebote
  drawQuicksand(c, at(13));     // 13 Arena movediza (se dibuja DELANTE de Nova)
  drawWater(c, at(16));         // 16 Agua (se dibuja delante de Nova, semitransparente)
  drawGeyser(c, at(17));        // 17 Géiser
  drawCloud(c, at(18));         // 18 Nube que se desvanece
  drawCrumble(c, at(19), pal);  // 19 Bloque que se derrumba
  drawConveyor(c, at(20), -1);  // 20 Cinta ←
  drawConveyor(c, at(21), 1);   // 21 Cinta →
  // 0 queda transparente.
}

// ------------------------------------------------------------------ tiles de las mecánicas de cada mundo
/** Arena movediza de Marte: arena rojiza con remolinos; la fila superior lleva el borde ondulado. */
function drawQuicksand(c: Ctx, x: number) {
  const S = TILE, R = rng(77);
  c.fillStyle = lg(c, 0, 0, 0, S, [[0, '#f0a060'], [0.4, '#d0703c'], [1, '#9a4424']]); c.fillRect(x, 0, S, S);
  c.strokeStyle = 'rgba(255,220,170,0.55)'; c.lineWidth = 1.4;
  for (const [cx, cy, r] of [[9, 12, 5], [23, 22, 6]]) { c.beginPath(); c.arc(x + cx, cy, r, 0.3, Math.PI * 1.6); c.stroke(); }
  for (let i = 0; i < 10; i++) circle(c, x + R() * S, R() * S, 0.8 + R(), R() < 0.5 ? 'rgba(255,230,190,0.5)' : 'rgba(90,30,10,0.4)');
  c.fillStyle = 'rgba(255,230,190,0.7)'; c.fillRect(x, 0, S, 2);
}
/** Agua de Europa: azul hielo translúcido con ondas y reflejos. */
function drawWater(c: Ctx, x: number) {
  const S = TILE;
  c.fillStyle = lg(c, 0, 0, 0, S, [[0, 'rgba(120,210,255,0.85)'], [1, 'rgba(30,90,200,0.85)']]); c.fillRect(x, 0, S, S);
  c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 1.2;
  for (const y of [10, 22]) { c.beginPath(); c.moveTo(x + 2, y); c.quadraticCurveTo(x + 9, y - 3, x + 16, y); c.quadraticCurveTo(x + 23, y + 3, x + 30, y); c.stroke(); }
  for (const [dx, dy] of [[7, 16], [24, 6], [18, 27]]) circle(c, x + dx, dy, 1.2, 'rgba(255,255,255,0.45)');
}
/** Géiser de Titán: boca de roca con anillo naranja y respiraderos. */
function drawGeyser(c: Ctx, x: number) {
  const S = TILE;
  c.fillStyle = lg(c, 0, 0, 0, S, [[0, '#c08a50'], [1, '#5a3a1a']]); c.fillRect(x, 0, S, S);
  c.fillStyle = 'rgba(30,15,5,0.5)'; for (const [dx, dy, r] of [[6, 20, 3], [25, 24, 2.5], [14, 27, 2]]) circle(c, x + dx, dy, r, 'rgba(30,15,5,0.5)');
  c.beginPath(); c.ellipse(x + S / 2, 6, 11, 4.5, 0, 0, Math.PI * 2); c.fillStyle = '#2a1408'; c.fill();
  c.strokeStyle = '#ffb040'; c.lineWidth = 2; c.stroke();
  c.beginPath(); c.ellipse(x + S / 2, 6, 6, 2.2, 0, 0, Math.PI * 2); c.fillStyle = 'rgba(255,170,60,0.6)'; c.fill();
  c.fillStyle = 'rgba(255,255,255,0.5)'; c.fillRect(x, 0, S, 1.5);
}
/** Nube de Saturno: esponjosa, dorada; se apoya encima pero se atraviesa desde abajo. */
function drawCloud(c: Ctx, x: number) {
  c.save(); c.shadowColor = 'rgba(255,220,150,0.7)'; c.shadowBlur = 6;
  c.fillStyle = lg(c, 0, 0, 0, 16, [[0, '#ffffff'], [1, '#ffe2a8']]);
  c.beginPath();
  for (const [dx, dy, r] of [[6, 9, 6], [14, 6, 7], [22, 8, 6.5], [28, 10, 4.5], [16, 12, 6]]) { c.moveTo(x + dx + r, dy); c.arc(x + dx, dy, r, 0, Math.PI * 2); }
  c.fill(); c.restore();
  c.fillStyle = 'rgba(230,170,90,0.35)'; c.fillRect(x + 3, 13, TILE - 6, 3);
}
/** Bloque de la Jungla que se derrumba: tablones agrietados atados con lianas. */
function drawCrumble(c: Ctx, x: number, p: GroundPal) {
  const S = TILE;
  c.fillStyle = lg(c, 0, 0, 0, S, [[0, '#b08050'], [1, '#6a4428']]); c.fillRect(x + 1, 1, S - 2, S - 2);
  c.strokeStyle = '#3a2410'; c.lineWidth = 1.5; c.strokeRect(x + 1, 1, S - 2, S - 2);
  c.beginPath(); c.moveTo(x + 1, 11); c.lineTo(x + S - 1, 11); c.moveTo(x + 1, 21); c.lineTo(x + S - 1, 21); c.stroke();
  // grietas
  c.strokeStyle = 'rgba(20,10,0,0.7)'; c.lineWidth = 1.2;
  c.beginPath(); c.moveTo(x + 9, 2); c.lineTo(x + 12, 8); c.lineTo(x + 8, 14); c.moveTo(x + 22, 13); c.lineTo(x + 19, 19); c.lineTo(x + 24, 26); c.stroke();
  // lianas
  c.strokeStyle = p.crust[1]; c.lineWidth = 2.5;
  c.beginPath(); c.moveTo(x + 5, 0); c.quadraticCurveTo(x + 3, 16, x + 6, S); c.moveTo(x + S - 5, 0); c.quadraticCurveTo(x + S - 2, 16, x + S - 6, S); c.stroke();
}
/** Cinta transportadora del Núcleo: banda oscura con chevrones luminosos en la dirección del arrastre. */
function drawConveyor(c: Ctx, x: number, dir: number) {
  const S = TILE;
  c.fillStyle = lg(c, 0, 0, 0, S, [[0, '#4a3a50'], [1, '#1a1020']]); c.fillRect(x, 0, S, S);
  rr(c, x + 1, 2, S - 2, 12, 5); c.fillStyle = '#2a2030'; c.fill(); c.strokeStyle = '#0a0610'; c.lineWidth = 1.5; c.stroke();
  c.strokeStyle = '#ff8a3a'; c.lineWidth = 2.2;
  for (const k of [0, 1]) {
    const cx = x + 10 + k * 12;
    c.beginPath(); c.moveTo(cx - dir * 3, 4.5); c.lineTo(cx + dir * 3, 8); c.lineTo(cx - dir * 3, 11.5); c.stroke();
  }
  for (const dx of [6, 16, 26]) circle(c, x + dx, 22, 3.5, '#5a4a60');
  for (const dx of [6, 16, 26]) circle(c, x + dx, 22, 1.2, '#1a1020');
}

// ------------------------------------------------------------------ Fondos
function makeBackgrounds() {
  tex('bg-sky', VIEW_W, VIEW_H, c => {
    c.fillStyle = lg(c, 0, 0, 0, VIEW_H, [[0, '#0b0a2e'], [0.45, '#2a1a6a'], [0.75, '#7a2f8a'], [1, '#ff7a8a']]);
    c.fillRect(0, 0, VIEW_W, VIEW_H);
    // nebulosas
    for (const [x, y, r, col] of [[200, 140, 220, 'rgba(95,245,224,0.12)'], [720, 90, 260, 'rgba(255,90,200,0.12)'], [520, 260, 300, 'rgba(120,80,255,0.12)']] as const) {
      c.fillStyle = rg(c, x, y, r, [[0, col], [1, 'rgba(0,0,0,0)']]); c.fillRect(0, 0, VIEW_W, VIEW_H);
    }
  });
  tex('bg-stars', 512, VIEW_H, c => {
    const R = rng(42);
    for (let i = 0; i < 140; i++) {
      const x = R() * 512, y = R() * VIEW_H * 0.75, r = R() < 0.9 ? 0.5 + R() : 1.5 + R();
      c.globalAlpha = 0.4 + R() * 0.6;
      circle(c, x, y, r, R() < 0.8 ? '#ffffff' : '#a0f0ff');
    }
    c.globalAlpha = 1;
  });
  tex('bg-planet', 240, 240, c => {
    circle(c, 120, 120, 70, lg(c, 60, 50, 180, 190, [[0, '#ffd0a0'], [0.5, '#ff7a6a'], [1, '#6a1a6a']]));
    c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(50, 95, 140, 10); c.fillRect(55, 125, 130, 8);
    c.strokeStyle = 'rgba(255,220,180,0.75)'; c.lineWidth = 5;
    c.beginPath(); c.ellipse(120, 120, 112, 24, -0.3, 0.15 * Math.PI, 0.95 * Math.PI, true); c.stroke();
  });
  // Neptuno: gigante helado azul con bandas suaves, una mancha oscura y un anillo muy tenue
  tex('bg-neptune', 220, 220, c => {
    c.save();
    c.beginPath(); c.arc(110, 110, 62, 0, Math.PI * 2); c.clip();
    c.fillStyle = rg(c, 88, 84, 90, [[0, '#d6f2ff'], [0.35, '#6fb8ff'], [0.75, '#2f5fd8'], [1, '#14245e']]); c.fillRect(0, 0, 220, 220);
    for (const [y, h, a] of [[78, 6, 0.18], [96, 4, 0.12], [124, 8, 0.15], [146, 5, 0.12]]) { c.fillStyle = `rgba(255,255,255,${a})`; c.fillRect(40, y, 140, h); }
    c.fillStyle = 'rgba(10,25,90,0.55)'; c.beginPath(); c.ellipse(128, 120, 13, 7, -0.2, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.5)'; c.beginPath(); c.ellipse(118, 109, 7, 2.5, -0.2, 0, Math.PI * 2); c.fill();
    c.restore();
    c.strokeStyle = 'rgba(190,225,255,0.35)'; c.lineWidth = 2;
    c.beginPath(); c.ellipse(110, 110, 96, 16, 0.25, 0.1 * Math.PI, 0.9 * Math.PI, true); c.stroke();
  });
  // Júpiter: bandas crema y ocre, Gran Mancha Roja
  tex('bg-jupiter', 240, 240, c => {
    c.save();
    c.beginPath(); c.arc(120, 120, 84, 0, Math.PI * 2); c.clip();
    c.fillStyle = '#e8c9a0'; c.fillRect(0, 0, 240, 240);
    const bands: [number, number, string][] = [[44, 12, '#c9925e'], [62, 8, '#f3dfc2'], [76, 14, '#b9784a'], [96, 10, '#e9cfa8'],
      [112, 16, '#c4855a'], [134, 8, '#f1dcc0'], [148, 14, '#ad6c44'], [168, 10, '#dcb98e'], [184, 12, '#bf8a5e']];
    for (const [y, h, col] of bands) {
      c.fillStyle = col; c.beginPath(); c.moveTo(0, y);
      for (let x = 0; x <= 240; x += 20) c.lineTo(x, y + Math.sin(x * 0.06 + y) * 2);
      for (let x = 240; x >= 0; x -= 20) c.lineTo(x, y + h + Math.sin(x * 0.05 + y) * 2);
      c.closePath(); c.fill();
    }
    c.fillStyle = '#c0553a'; c.beginPath(); c.ellipse(148, 152, 16, 9, -0.1, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(255,220,200,0.5)'; c.beginPath(); c.ellipse(145, 150, 8, 4, -0.1, 0, Math.PI * 2); c.fill();
    c.fillStyle = rg(c, 150, 170, 120, [[0, 'rgba(0,0,0,0)'], [0.6, 'rgba(0,0,0,0)'], [1, 'rgba(20,10,40,0.55)']]); c.fillRect(0, 0, 240, 240);
    c.restore();
  });
  // Marte: rojo-anaranjado con zonas oscuras y casquete polar
  tex('bg-mars', 160, 160, c => {
    c.save();
    c.beginPath(); c.arc(80, 80, 44, 0, Math.PI * 2); c.clip();
    c.fillStyle = rg(c, 66, 62, 60, [[0, '#ffb58a'], [0.5, '#e0643a'], [1, '#7a2a1a']]); c.fillRect(0, 0, 160, 160);
    c.fillStyle = 'rgba(90,30,20,0.45)';
    for (const [x, y, rx, ry, a] of [[70, 84, 18, 7, 0.4], [98, 96, 10, 6, -0.3], [60, 102, 8, 4, 0.2], [92, 70, 7, 4, 0.6]]) { c.beginPath(); c.ellipse(x, y, rx, ry, a, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = 'rgba(255,255,255,0.85)'; c.beginPath(); c.ellipse(80, 39, 16, 5, 0, 0, Math.PI * 2); c.fill();
    c.restore();
  });
  // La Tierra: océanos, continentes, nubes y atmósfera azul
  tex('bg-earth', 200, 200, c => {
    circle(c, 100, 100, 70, rg(c, 100, 100, 70, [[0.8, 'rgba(120,200,255,0.45)'], [1, 'rgba(120,200,255,0)']]));
    c.save();
    c.beginPath(); c.arc(100, 100, 58, 0, Math.PI * 2); c.clip();
    c.fillStyle = rg(c, 84, 80, 70, [[0, '#5ab4ff'], [0.6, '#1f6fd0'], [1, '#0b2f70']]); c.fillRect(0, 0, 200, 200);
    c.fillStyle = '#3f9a4a';
    const land = (pts: number[][]) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill(); };
    land([[62, 64], [84, 56], [96, 70], [88, 88], [94, 104], [80, 118], [70, 104], [58, 90]]);
    land([[108, 92], [126, 86], [142, 98], [138, 118], [122, 130], [110, 120]]);
    land([[116, 56], [134, 52], [146, 64], [132, 72]]);
    c.fillStyle = '#a08a5a'; land([[72, 70], [82, 66], [86, 78], [76, 82]]);
    c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 4; c.lineCap = 'round';
    for (const [x, y, r, a0, a1] of [[90, 80, 34, 3.6, 4.6], [120, 112, 26, 0.2, 1.3], [70, 120, 20, 2.0, 3.0], [130, 70, 18, 4.2, 5.4]]) {
      c.beginPath(); c.arc(x, y, r, a0, a1); c.stroke();
    }
    c.fillStyle = 'rgba(255,255,255,0.9)'; c.beginPath(); c.ellipse(100, 44, 22, 6, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = rg(c, 130, 140, 110, [[0, 'rgba(0,0,0,0)'], [0.55, 'rgba(0,0,0,0)'], [1, 'rgba(5,10,40,0.6)']]); c.fillRect(0, 0, 200, 200);
    c.restore();
  });
  // Planeta violeta rocoso con cráteres
  tex('bg-planet-violet', 200, 200, c => {
    circle(c, 100, 100, 54, lg(c, 60, 50, 150, 160, [[0, '#e3c8ff'], [0.5, '#9a6ad8'], [1, '#3a1f6a']]));
    for (const [x, y, r] of [[82, 84, 9], [118, 108, 12], [92, 126, 6], [124, 78, 5]]) {
      circle(c, x, y, r, 'rgba(40,20,80,0.35)'); circle(c, x - r * 0.25, y - r * 0.25, r * 0.6, 'rgba(255,255,255,0.12)');
    }
  });
  // Estrella fugaz: cabeza brillante a la izquierda y estela que se desvanece hacia la derecha
  tex('shooting-star', 180, 10, c => {
    c.fillStyle = lg(c, 0, 0, 180, 0, [[0, 'rgba(255,255,255,1)'], [0.15, 'rgba(200,240,255,0.8)'], [1, 'rgba(160,200,255,0)']]);
    c.beginPath(); c.moveTo(4, 5); c.lineTo(180, 3.8); c.lineTo(180, 6.2); c.closePath(); c.fill();
    circle(c, 5, 5, 4.5, rg(c, 5, 5, 5, [[0, '#ffffff'], [1, 'rgba(255,255,255,0)']]));
  });
  // Cometa: núcleo cian-blanco con halo y cola larga
  tex('comet', 280, 52, c => {
    c.fillStyle = lg(c, 20, 0, 280, 0, [[0, 'rgba(180,240,255,0.75)'], [0.4, 'rgba(120,180,255,0.3)'], [1, 'rgba(120,160,255,0)']]);
    c.beginPath(); c.moveTo(22, 20); c.lineTo(280, 4); c.lineTo(280, 48); c.lineTo(22, 32); c.closePath(); c.fill();
    c.fillStyle = lg(c, 20, 0, 220, 0, [[0, 'rgba(255,255,255,0.6)'], [1, 'rgba(255,255,255,0)']]);
    c.beginPath(); c.moveTo(22, 24); c.lineTo(220, 18); c.lineTo(220, 30); c.lineTo(22, 28); c.closePath(); c.fill();
    circle(c, 22, 26, 20, rg(c, 22, 26, 20, [[0, 'rgba(255,255,255,1)'], [0.3, 'rgba(180,240,255,0.8)'], [1, 'rgba(120,200,255,0)']]));
    circle(c, 22, 26, 5, '#ffffff');
  });
  tex('bg-far', VIEW_W, 300, c => hills(c, 300, 5, 120, 70, ['#3a2a8a', '#241a5c'], 1, true));
  tex('bg-near', VIEW_W, 240, c => hills(c, 240, 7, 90, 50, ['#16a08a', '#0a3a4a'], 2, false));
  makeLunarValley();
  makeThemeBackgrounds();
}

// ------------------------------------------------------------------ Fondos de nivel de los mundos 2-8, fortalezas, naves y castillo
/** Rellena bajo un perfil (altura f(x) medida desde abajo) con un degradado vertical. */
function underProfile(c: Ctx, H: number, f: (x: number) => number, top: string, bot: string, from = H - 260) {
  c.fillStyle = lg(c, 0, from, 0, H, [[0, top], [1, bot]]);
  c.beginPath(); c.moveTo(0, H);
  for (let x = 0; x <= VIEW_W; x += 4) c.lineTo(x, H - f(x));
  c.lineTo(VIEW_W, H); c.closePath(); c.fill();
}
/** Franja iluminada en las laderas que suben hacia la derecha. */
function litSlopes(c: Ctx, H: number, f: (x: number) => number, col: string, w = 3) {
  c.strokeStyle = col; c.lineWidth = w;
  for (let x = 0; x < VIEW_W; x += 4) if (f(x + 4) > f(x)) { c.beginPath(); c.moveTo(x, H - f(x) + 2); c.lineTo(x + 4, H - f(x + 4) + 2); c.stroke(); }
}
function crest(c: Ctx, H: number, f: (x: number) => number, col: string, w = 2) {
  c.strokeStyle = col; c.lineWidth = w;
  c.beginPath(); for (let x = 0; x <= VIEW_W; x += 4) (x ? c.lineTo(x, H - f(x) + 1) : c.moveTo(x, H - f(x) + 1)); c.stroke();
}
/** Pinchos de hielo / cristal. */
function spike(c: Ctx, x: number, y: number, w: number, h: number, a: string, b: string) {
  c.fillStyle = a; c.beginPath(); c.moveTo(x, y - h); c.lineTo(x + w / 2, y); c.lineTo(x - w / 2, y); c.closePath(); c.fill();
  c.fillStyle = b; c.beginPath(); c.moveTo(x, y - h); c.lineTo(x + w / 2, y); c.lineTo(x, y); c.closePath(); c.fill();
}
function cloud(c: Ctx, x: number, y: number, s: number, col: string) {
  c.fillStyle = col;
  for (const [dx, dy, r] of [[0, 0, 1], [0.9, 0.2, 0.75], [-0.9, 0.25, 0.7], [0.45, -0.45, 0.7], [-0.4, -0.35, 0.6]]) { c.beginPath(); c.arc(x + dx * s, y + dy * s, r * s, 0, Math.PI * 2); c.fill(); }
}
/** Pared interior de metal a pantalla completa (fortalezas, castillo). */
function interiorWall(c: Ctx, base: [string, string], light: string, accent: string, seed: number) {
  const H = VIEW_H, R = rng(seed);
  c.fillStyle = lg(c, 0, 0, 0, H, [[0, base[0]], [1, base[1]]]); c.fillRect(0, 0, VIEW_W, H);
  // paneles
  c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 2;
  for (let y = 0; y < H; y += 64) for (let x = (y / 64) % 2 ? 0 : 60; x < VIEW_W; x += 120) c.strokeRect(x + 2, y + 2, 116, 60);
  // columnas con luces
  for (let k = 0; k < 4; k++) {
    const x = 60 + k * 240;
    c.fillStyle = lg(c, x - 22, 0, x + 22, 0, [[0, 'rgba(0,0,0,0.5)'], [0.5, light], [1, 'rgba(0,0,0,0.5)']]); c.fillRect(x - 22, 0, 44, H);
    for (let y = 80; y < H; y += 140) {
      c.fillStyle = rg(c, x, y, 26, [[0, accent], [1, 'rgba(0,0,0,0)']]); c.fillRect(x - 26, y - 26, 52, 52);
      circle(c, x, y, 5, '#ffffff');
    }
  }
  // ventanas con estrellas
  for (let k = 0; k < 4; k++) {
    const x = 180 + k * 240, y = 120 + (k % 2) * 60;
    c.fillStyle = '#07061a'; rr(c, x - 34, y - 46, 68, 92, 30); c.fill();
    for (let i = 0; i < 14; i++) circle(c, x - 26 + R() * 52, y - 38 + R() * 76, 0.6 + R(), 'rgba(255,255,255,0.8)');
    c.strokeStyle = light; c.lineWidth = 4; rr(c, x - 34, y - 46, 68, 92, 30); c.stroke();
  }
}

function makeThemeBackgrounds() {
  // ---------- Dunas de Marte: mesetas rojas a lo lejos, dunas y rocas cerca
  tex('bg-far-desierto', VIEW_W, 300, c => {
    const H = 300;
    const back = ridge(41, 150, [[2, 30], [3, 20], [7, 8]]);
    const mesa = (x: number) => Math.min(back(x), 168) - (back(x) > 168 ? 0 : 0);
    underProfile(c, H, mesa, '#a04a3a', '#5a2026');
    crest(c, H, mesa, 'rgba(255,190,150,0.45)', 3);
    const front = ridge(43, 90, [[1, 18], [2, 14], [5, 8]]);
    underProfile(c, H, x => Math.min(front(x), 112), '#c0603a', '#6a2a22');
    litSlopes(c, H, x => Math.min(front(x), 112), 'rgba(255,200,150,0.4)');
  });
  tex('bg-near-desierto', VIEW_W, 240, c => {
    const H = 240, R = rng(45);
    const g = ridge(47, 118, [[1, 16], [2, 10], [3, 6]]);
    underProfile(c, H, g, '#e88a52', '#7a3020', H - 150);
    crest(c, H, g, 'rgba(255,220,180,0.6)');
    // ondulaciones de arena
    c.strokeStyle = 'rgba(120,40,20,0.3)'; c.lineWidth = 2;
    for (let i = 0; i < 26; i++) {
      const x = R() * VIEW_W, dy = 14 + R() * 90, len = 40 + R() * 70;
      wrapped(xx => { c.beginPath(); c.moveTo(xx, H - g(xx) + dy); c.quadraticCurveTo(xx + len / 2, H - g(xx) + dy - 5, xx + len, H - g(xx) + dy); c.stroke(); }, x, len);
    }
    for (let i = 0; i < 10; i++) { const x = R() * VIEW_W, s = 4 + R() * 10, dy = 6 + R() * 60; wrapped(xx => lunarRock(c, xx, H - g(xx) + dy, s, rng(i * 13 + 5)), x, s * 1.3); }
  });

  // ---------- Océano de Europa: acantilados de hielo y placas heladas con grietas
  tex('bg-far-oceano', VIEW_W, 300, c => {
    const H = 300, R = rng(51);
    const back = ridge(53, 140, [[2, 26], [5, 16], [11, 9], [23, 5]]);
    underProfile(c, H, back, '#a8d4f0', '#3a6a9a');
    litSlopes(c, H, back, 'rgba(255,255,255,0.6)');
    for (let i = 0; i < 12; i++) { const x = R() * VIEW_W; wrapped(xx => spike(c, xx, H - back(xx) + 30, 18, 40 + R() * 30, '#e8f6ff', '#9ccaeb'), x, 12); }
  });
  tex('bg-near-oceano', VIEW_W, 240, c => {
    const H = 240, R = rng(55);
    const g = ridge(57, 110, [[1, 10], [2, 8], [4, 4]]);
    underProfile(c, H, g, '#dff2ff', '#4a82b8', H - 140);
    crest(c, H, g, 'rgba(255,255,255,0.9)');
    // pozas de agua y grietas rojizas (como en Europa)
    for (let i = 0; i < 7; i++) { const x = R() * VIEW_W, rx = 16 + R() * 26, dy = 22 + R() * 60; wrapped(xx => { c.fillStyle = 'rgba(40,110,200,0.65)'; c.beginPath(); c.ellipse(xx, H - g(xx) + dy, rx, rx * 0.22, 0, 0, Math.PI * 2); c.fill(); }, x, rx); }
    c.strokeStyle = 'rgba(160,80,60,0.45)'; c.lineWidth = 1.5;
    for (let i = 0; i < 12; i++) {
      const x = R() * VIEW_W, dy = 10 + R() * 80; const pts = Array.from({ length: 5 }, (_, k) => [k * 18, (R() - 0.5) * 10]);
      wrapped(xx => { c.beginPath(); pts.forEach(([px, py], k) => (k ? c.lineTo(xx + px, H - g(xx) + dy + py) : c.moveTo(xx + px, H - g(xx) + dy + py))); c.stroke(); }, x, 80);
    }
  });

  // ---------- Planeta Titán: colinas en la bruma naranja y lagos oscuros de metano
  tex('bg-far-gigante', VIEW_W, 300, c => {
    const H = 300;
    const back = ridge(61, 150, [[1, 24], [3, 18], [6, 8]]);
    underProfile(c, H, back, '#c88a3a', '#7a4a1a');
    const front = ridge(63, 96, [[2, 16], [3, 12], [7, 6]]);
    underProfile(c, H, front, '#a86a2a', '#5a3412');
    litSlopes(c, H, front, 'rgba(255,220,150,0.35)');
    // bruma
    c.fillStyle = lg(c, 0, 0, 0, H, [[0, 'rgba(255,180,90,0)'], [0.6, 'rgba(255,180,90,0.25)'], [1, 'rgba(255,180,90,0.1)']]); c.fillRect(0, 0, VIEW_W, H);
  });
  tex('bg-near-gigante', VIEW_W, 240, c => {
    const H = 240, R = rng(65);
    const g = ridge(67, 112, [[1, 12], [2, 10], [5, 4]]);
    underProfile(c, H, g, '#d8a050', '#5a3412', H - 140);
    crest(c, H, g, 'rgba(255,230,170,0.55)');
    for (let i = 0; i < 6; i++) { const x = R() * VIEW_W, rx = 30 + R() * 40, dy = 30 + R() * 60; wrapped(xx => { c.fillStyle = 'rgba(30,24,50,0.75)'; c.beginPath(); c.ellipse(xx, H - g(xx) + dy, rx, rx * 0.18, 0, 0, Math.PI * 2); c.fill(); c.fillStyle = 'rgba(255,200,120,0.25)'; c.beginPath(); c.ellipse(xx - rx * 0.2, H - g(xx) + dy - 2, rx * 0.5, 2, 0, 0, Math.PI * 2); c.fill(); }, x, rx); }
    for (let i = 0; i < 8; i++) { const x = R() * VIEW_W, s = 4 + R() * 8, dy = 6 + R() * 50; wrapped(xx => lunarRock(c, xx, H - g(xx) + dy, s, rng(i * 7 + 3)), x, s * 1.3); }
  });

  // ---------- Anillos de Saturno: bancos de nubes doradas
  tex('bg-far-cielo', VIEW_W, 300, c => {
    const R = rng(71);
    for (let i = 0; i < 16; i++) { const x = R() * VIEW_W, y = 150 + R() * 90, s = 30 + R() * 30; wrapped(xx => cloud(c, xx, y, s, 'rgba(255,220,150,0.35)'), x, s * 2); }
    for (let i = 0; i < 14; i++) { const x = R() * VIEW_W, y = 220 + R() * 70, s = 34 + R() * 26; wrapped(xx => cloud(c, xx, y, s, 'rgba(255,240,210,0.55)'), x, s * 2); }
  });
  tex('bg-near-cielo', VIEW_W, 240, c => {
    const H = 240, R = rng(73);
    c.fillStyle = lg(c, 0, 130, 0, H, [[0, 'rgba(255,250,235,0.95)'], [1, 'rgba(230,190,120,0.95)']]); c.fillRect(0, 150, VIEW_W, H - 150);
    for (let i = 0; i < 20; i++) { const x = R() * VIEW_W, y = 140 + R() * 30, s = 22 + R() * 20; wrapped(xx => cloud(c, xx, y, s, '#fffaf0'), x, s * 2); }
    for (let i = 0; i < 30; i++) { const x = R() * VIEW_W, y = 168 + R() * 60; circle(c, x, y, 2 + R() * 3, 'rgba(255,210,140,0.5)'); }
  });

  // ---------- Glaciar de Plutón: picos helados y ventisqueros
  tex('bg-far-hielo', VIEW_W, 300, c => {
    const H = 300;
    const back = ridge(81, 160, [[2, 30], [4, 20], [9, 12], [19, 6]]);
    underProfile(c, H, back, '#b8d8f0', '#5a7ea8');
    litSlopes(c, H, back, 'rgba(255,255,255,0.8)', 4);
    const front = ridge(83, 96, [[3, 20], [5, 12], [13, 6]]);
    underProfile(c, H, front, '#e0f0ff', '#7aa2c8');
    litSlopes(c, H, front, 'rgba(255,255,255,0.9)', 4);
  });
  tex('bg-near-hielo', VIEW_W, 240, c => {
    const H = 240, R = rng(85);
    const g = ridge(87, 116, [[1, 12], [2, 10], [3, 6]]);
    underProfile(c, H, g, '#ffffff', '#8ab4dc', H - 140);
    for (let i = 0; i < 18; i++) { const x = R() * VIEW_W, dy = 8 + R() * 70, s = 6 + R() * 10; wrapped(xx => spike(c, xx, H - g(xx) + dy, s, s * 2.2, 'rgba(230,248,255,0.95)', 'rgba(140,190,235,0.9)'), x, s); }
    for (let i = 0; i < 60; i++) circle(c, R() * VIEW_W, H - 120 + R() * 120, 1 + R() * 1.5, 'rgba(255,255,255,0.7)');
  });

  // ---------- Jungla de Tubos: siluetas de silos gigantes y árboles alienígenas
  tex('bg-far-jungla', VIEW_W, 300, c => {
    const H = 300, R = rng(91);
    for (let i = 0; i < 9; i++) {
      const x = R() * VIEW_W, w = 30 + R() * 26, h = 120 + R() * 140;
      wrapped(xx => {
        c.fillStyle = 'rgba(40,30,90,0.75)'; c.fillRect(xx - w / 2, H - h, w, h);
        c.fillStyle = 'rgba(70,56,140,0.8)'; c.fillRect(xx - w / 2 - 6, H - h, w + 12, 16);
      }, x, w);
    }
    const canopy = ridge(93, 110, [[3, 20], [7, 14], [15, 8]]);
    underProfile(c, H, canopy, '#1f6a3a', '#0e3a20');
    crest(c, H, canopy, 'rgba(140,255,140,0.35)', 3);
  });
  tex('bg-near-jungla', VIEW_W, 240, c => {
    const H = 240, R = rng(95);
    const g = ridge(97, 104, [[2, 12], [5, 8], [11, 5]]);
    underProfile(c, H, g, '#2e8a46', '#123a22', H - 140);
    // matorrales, hojas grandes y lianas
    for (let i = 0; i < 26; i++) { const x = R() * VIEW_W, dy = R() * 40, s = 10 + R() * 14; wrapped(xx => { c.fillStyle = R() < 0.5 ? 'rgba(90,220,120,0.7)' : 'rgba(40,150,80,0.8)'; c.beginPath(); c.ellipse(xx, H - g(xx) + dy, s, s * 0.5, -0.4, 0, Math.PI * 2); c.fill(); }, x, s); }
    c.strokeStyle = 'rgba(150,255,130,0.4)'; c.lineWidth = 2;
    for (let i = 0; i < 10; i++) { const x = R() * VIEW_W; wrapped(xx => { c.beginPath(); c.moveTo(xx, 0); c.bezierCurveTo(xx + 20, 50, xx - 20, 90, xx + 6, 130); c.stroke(); }, x, 24); }
  });

  // ---------- Núcleo Gremlin: agujas de obsidiana y grietas de magma
  tex('bg-far-nucleo', VIEW_W, 300, c => {
    const H = 300, R = rng(101);
    const back = ridge(103, 160, [[3, 30], [7, 20], [17, 12], [29, 6]]);
    underProfile(c, H, back, '#3a1a2e', '#14080e');
    crest(c, H, back, 'rgba(255,80,80,0.5)', 2);
    for (let i = 0; i < 10; i++) { const x = R() * VIEW_W, h = 60 + R() * 90; wrapped(xx => spike(c, xx, H - back(xx) + 20, 22, h, '#2a1220', '#160810'), x, 12); }
    c.fillStyle = lg(c, 0, H - 80, 0, H, [[0, 'rgba(255,60,40,0)'], [1, 'rgba(255,60,40,0.35)']]); c.fillRect(0, H - 80, VIEW_W, 80);
  });
  tex('bg-near-nucleo', VIEW_W, 240, c => {
    const H = 240, R = rng(105);
    const g = ridge(107, 108, [[1, 12], [3, 10], [6, 5]]);
    underProfile(c, H, g, '#3e2030', '#12060c', H - 140);
    crest(c, H, g, 'rgba(255,120,80,0.6)');
    for (let i = 0; i < 8; i++) {
      const x = R() * VIEW_W, dy = 16 + R() * 70; const pts = Array.from({ length: 6 }, (_, k) => [k * 16, (R() - 0.5) * 14]);
      wrapped(xx => {
        for (const [w, col] of [[6, 'rgba(255,60,40,0.35)'], [2.5, 'rgba(255,160,60,0.9)']] as [number, string][]) {
          c.strokeStyle = col; c.lineWidth = w; c.beginPath();
          pts.forEach(([px, py], k) => (k ? c.lineTo(xx + px, H - g(xx) + dy + py) : c.moveTo(xx + px, H - g(xx) + dy + py))); c.stroke();
        }
      }, x, 90);
    }
  });

  // ---------- Fortalezas y castillo: interiores de metal a pantalla completa
  tex('bg-far-fortaleza', VIEW_W, VIEW_H, c => interiorWall(c, ['#2c2a4a', '#16142a'], 'rgba(140,130,220,0.35)', 'rgba(127,246,255,0.45)', 111));
  tex('bg-far-castillo', VIEW_W, VIEW_H, c => {
    interiorWall(c, ['#2a1430', '#120814'], 'rgba(200,80,140,0.3)', 'rgba(255,43,106,0.5)', 121);
    // estandartes del Imperio Gremlin
    for (let k = 0; k < 4; k++) {
      const x = 180 + k * 240;
      c.fillStyle = '#7a0a30'; c.beginPath(); c.moveTo(x - 24, 250); c.lineTo(x + 24, 250); c.lineTo(x + 24, 360); c.lineTo(x, 340); c.lineTo(x - 24, 360); c.closePath(); c.fill();
      circle(c, x, 290, 10, '#ffc21f'); circle(c, x, 290, 5, '#ff2b6a');
    }
  });
  // ---------- Naves Gremlin: flota lejana entre nubes al atardecer, mar de nubes debajo
  tex('bg-far-nave', VIEW_W, 300, c => {
    const R = rng(131);
    for (let i = 0; i < 6; i++) {
      const x = R() * VIEW_W, y = 60 + R() * 120, s = 0.5 + R() * 0.6;
      wrapped(xx => {
        c.fillStyle = 'rgba(40,30,80,0.7)';
        c.beginPath(); c.ellipse(xx, y, 60 * s, 14 * s, 0, 0, Math.PI * 2); c.fill();
        c.fillRect(xx - 20 * s, y - 26 * s, 40 * s, 16 * s);
        for (let k = -2; k <= 2; k++) circle(c, xx + k * 18 * s, y + 4 * s, 2.5 * s, 'rgba(255,43,106,0.8)');
      }, x, 70);
    }
    for (let i = 0; i < 12; i++) { const x = R() * VIEW_W, y = 230 + R() * 60, s = 28 + R() * 20; wrapped(xx => cloud(c, xx, y, s, 'rgba(255,190,200,0.3)'), x, s * 2); }
  });
  tex('bg-near-nave', VIEW_W, 240, c => {
    const H = 240, R = rng(133);
    c.fillStyle = lg(c, 0, 150, 0, H, [[0, 'rgba(255,200,220,0.85)'], [1, 'rgba(160,100,180,0.95)']]); c.fillRect(0, 170, VIEW_W, H - 170);
    for (let i = 0; i < 18; i++) { const x = R() * VIEW_W, y = 160 + R() * 26, s = 20 + R() * 18; wrapped(xx => cloud(c, xx, y, s, 'rgba(255,225,235,0.95)'), x, s * 2); }
  });
}

// ------------------------------------------------------------------ Fondo de nivel: Pradera Lunar (valle lunar)
/** Perfil periódico (empieza y acaba igual → mosaico sin costuras): suma de senos con frecuencias enteras. */
function ridge(seed: number, base: number, terms: [number, number][]) {
  const R = rng(seed);
  const t = terms.map(([k, a]) => ({ k, a, p: R() * Math.PI * 2 }));
  return (x: number) => base + t.reduce((s, { k, a, p }) => s + a * Math.sin((2 * Math.PI * k * x) / VIEW_W + p), 0);
}
/** Dibuja algo en x y en sus copias x±W para que lo que cruza el borde aparezca al otro lado. */
function wrapped(draw: (x: number) => void, x: number, r: number) {
  draw(x);
  if (x - r < 0) draw(x + VIEW_W);
  if (x + r > VIEW_W) draw(x - VIEW_W);
}
function lunarCrater(c: Ctx, x: number, y: number, rx: number) {
  const ry = rx * 0.28;
  c.fillStyle = 'rgba(230,226,255,0.35)'; c.beginPath(); c.ellipse(x, y + ry * 0.25, rx * 1.08, ry * 1.25, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = 'rgba(30,26,60,0.55)'; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = 'rgba(200,196,235,0.25)'; c.beginPath(); c.ellipse(x + rx * 0.25, y + ry * 0.3, rx * 0.6, ry * 0.5, 0, 0, Math.PI * 2); c.fill();
}
function lunarRock(c: Ctx, x: number, y: number, s: number, R: () => number) {
  const n = 7, pts: [number, number][] = [];
  for (let i = 0; i < n; i++) { const a = Math.PI + (i / (n - 1)) * Math.PI; pts.push([x + Math.cos(a) * s * (0.8 + R() * 0.4), y + Math.sin(a) * s * (0.55 + R() * 0.5)]); }
  c.fillStyle = 'rgba(15,12,35,0.35)'; c.beginPath(); c.ellipse(x + s * 0.3, y + 1, s * 1.1, s * 0.25, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = lg(c, x - s, y - s, x + s, y, [[0, '#b4b0d4'], [1, '#4a4670']]);
  c.beginPath(); pts.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py))); c.closePath(); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.22)'; c.beginPath(); c.ellipse(x - s * 0.3, y - s * 0.45, s * 0.35, s * 0.15, -0.4, 0, Math.PI * 2); c.fill();
}

function makeLunarValley() {
  // Montañas lejanas: dos cordilleras escarpadas, con laderas iluminadas desde la izquierda
  tex('bg-far-pradera', VIEW_W, 300, c => {
    const H = 300, R = rng(77);
    const back = ridge(11, 150, [[2, 34], [3, 22], [5, 14], [9, 8], [17, 5], [29, 3]]);
    const front = ridge(23, 92, [[1, 16], [3, 18], [4, 12], [7, 9], [13, 5], [23, 3]]);
    const layer = (f: (x: number) => number, top: string, bot: string, lit: string) => {
      c.fillStyle = lg(c, 0, H - 200, 0, H, [[0, top], [1, bot]]);
      c.beginPath(); c.moveTo(0, H);
      for (let x = 0; x <= VIEW_W; x += 4) c.lineTo(x, H - f(x));
      c.lineTo(VIEW_W, H); c.closePath(); c.fill();
      // laderas que suben hacia la derecha reciben la luz: franja clara bajo la cresta
      c.strokeStyle = lit; c.lineWidth = 3;
      for (let x = 0; x < VIEW_W; x += 4) {
        if (f(x + 4) > f(x)) { c.beginPath(); c.moveTo(x, H - f(x) + 2); c.lineTo(x + 4, H - f(x + 4) + 2); c.stroke(); }
      }
    };
    layer(back, '#3e3a6a', '#262250', 'rgba(190,180,255,0.35)');
    // cráteres lejanos en la cordillera trasera (muy planos)
    for (let i = 0; i < 6; i++) { const x = R() * VIEW_W; wrapped(xx => lunarCrater(c, xx, H - back(xx) + 30 + R() * 20, 10 + R() * 10), x, 22); }
    layer(front, '#55507e', '#2c2858', 'rgba(220,214,255,0.45)');
    for (let i = 0; i < 8; i++) { const x = R() * VIEW_W; wrapped(xx => lunarCrater(c, xx, H - front(xx) + 22 + R() * 30, 12 + R() * 14), x, 28); }
  });
  // Suelo cercano: lomas lunares con cráteres, rocas y polvo
  tex('bg-near-pradera', VIEW_W, 240, c => {
    const H = 240, R = rng(5);
    const ground = ridge(31, 120, [[1, 14], [2, 12], [3, 8], [5, 5], [8, 3]]);
    c.fillStyle = lg(c, 0, H - 150, 0, H, [[0, '#8e8ab0'], [0.35, '#6a6690'], [1, '#34305a']]);
    c.beginPath(); c.moveTo(0, H);
    for (let x = 0; x <= VIEW_W; x += 4) c.lineTo(x, H - ground(x));
    c.lineTo(VIEW_W, H); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(240,236,255,0.5)'; c.lineWidth = 2;
    c.beginPath(); for (let x = 0; x <= VIEW_W; x += 4) (x ? c.lineTo(x, H - ground(x) + 1) : c.moveTo(x, H - ground(x) + 1)); c.stroke();
    // polvo y piedrecitas
    for (let i = 0; i < 160; i++) {
      const x = R() * VIEW_W, y = H - ground(x) + 6 + R() * 110;
      c.fillStyle = R() < 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(20,16,45,0.18)';
      c.beginPath(); c.ellipse(x, y, 1 + R() * 3, 0.6 + R() * 1.2, 0, 0, Math.PI * 2); c.fill();
    }
    // cráteres en la superficie
    for (let i = 0; i < 9; i++) {
      const x = R() * VIEW_W, rx = 14 + R() * (i < 2 ? 40 : 18), dy = 14 + R() * 60;
      wrapped(xx => lunarCrater(c, xx, H - ground(xx) + dy, rx), x, rx * 1.1);
    }
    // rocas y peñascos
    for (let i = 0; i < 14; i++) {
      const x = R() * VIEW_W, s = 4 + R() * (i < 3 ? 16 : 8), dy = 4 + R() * 70;
      wrapped(xx => lunarRock(c, xx, H - ground(xx) + dy, s, rng(i * 31 + 7)), x, s * 1.3);
    }
  });
}

function hills(c: Ctx, H: number, n: number, base: number, amp: number, cols: [string, string], seed: number, crystals: boolean) {
  const W = VIEW_W, R = rng(seed);
  const peaks = Array.from({ length: n }, () => ({ h: base + R() * amp }));
  c.fillStyle = lg(c, 0, H - base - amp, 0, H, [[0, cols[0]], [1, cols[1]]]);
  c.beginPath(); c.moveTo(0, H);
  const step = W / n;
  // curva que empieza y termina a la misma altura → se puede repetir en mosaico
  c.lineTo(0, H - peaks[0].h * 0.6);
  for (let i = 0; i < n; i++) {
    const x = i * step + step / 2;
    const next = i + 1 < n ? peaks[i + 1].h : peaks[0].h;
    c.quadraticCurveTo(x, H - peaks[i].h - 40, (i + 1) * step, H - ((peaks[i].h + next) / 2) * 0.6);
  }
  c.lineTo(W, H - peaks[0].h * 0.6);
  c.lineTo(W, H); c.closePath(); c.fill();
  if (crystals) {
    for (let i = 0; i < 9; i++) {
      const x = 40 + R() * (W - 80), h = 30 + R() * 50, y = H - 60 - R() * 40;
      c.fillStyle = 'rgba(160,140,255,0.35)';
      c.beginPath(); c.moveTo(x, y - h); c.lineTo(x + 10, y); c.lineTo(x - 10, y); c.closePath(); c.fill();
    }
  } else {
    for (let i = 0; i < 14; i++) {
      const x = R() * W, y = H - 40 - R() * 30, r = 3 + R() * 6;
      circle(c, x, y, r, 'rgba(160,255,230,0.25)');
    }
  }
}

// ------------------------------------------------------------------ UI
function makeUi() {
  tex('ui-panel', 64, 64, c => {
    rr(c, 2, 2, 60, 60, 14); c.fillStyle = 'rgba(16,12,48,0.82)'; c.fill();
    c.strokeStyle = 'rgba(127,246,255,0.55)'; c.lineWidth = 2; c.stroke();
  });
  tex('node-level', 44, 44, c => node(c, '#ffc21f', '#e0700a'));
  tex('node-done', 44, 44, c => node(c, '#4cff7a', '#1a9a4a'));
  tex('node-locked', 44, 44, c => node(c, '#6a6488', '#3a3458'));
  tex('node-fort', 44, 44, c => { node(c, '#c0c8e8', '#6a7498'); c.fillStyle = '#3a3470'; c.fillRect(14, 14, 16, 16); c.fillStyle = '#c0c8e8'; c.fillRect(18, 22, 8, 8); });
  tex('node-ship', 44, 44, c => { node(c, '#ff4c6d', '#8a1030'); c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(10, 24); c.lineTo(34, 24); c.lineTo(30, 30); c.lineTo(14, 30); c.fill(); c.fillRect(21, 12, 2, 12); });
  tex('lock', 18, 20, c => {
    c.strokeStyle = '#ffffff'; c.lineWidth = 3; c.beginPath(); c.arc(9, 8, 5, Math.PI, 0); c.stroke();
    rr(c, 2, 8, 14, 11, 2); c.fillStyle = '#ffffff'; c.fill();
  });
}
function node(c: Ctx, a: string, b: string) {
  c.shadowColor = a; c.shadowBlur = 8;
  circle(c, 22, 22, 17, lg(c, 0, 5, 0, 39, [[0, a], [1, b]]));
  c.shadowBlur = 0; c.strokeStyle = '#ffffff'; c.lineWidth = 3; c.beginPath(); c.arc(22, 22, 17, 0, Math.PI * 2); c.stroke();
}

export function generateAllTextures(s: Phaser.Scene) {
  scene = s;
  makeNova();
  makeItems();
  tex('tiles', TILESET_COUNT * TILE, TILE, c => drawTileset(c));
  for (const th of TILE_THEMES) if (th !== 'pradera') tex(`tiles-${th}`, TILESET_COUNT * TILE, TILE, c => drawTileset(c, GROUND_PAL[th]));
  tex('silo-top', SILO_W, TILE, c => drawSilo(c, true));
  tex('silo-body', SILO_W, TILE, c => drawSilo(c, false));
  makeBackgrounds();
  makeUi();
}
