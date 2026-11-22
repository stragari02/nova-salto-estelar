// Arte de los jefes del Imperio Gremlin (Canvas 2D, reemplazable con PNG por overrides.json).
// Paleta de los robots: metal oscuro + violeta metálico; luces y ojos rojo-magenta.
//  · Guardián Gremlin  (fortalezas): robot achaparrado con escudo frontal y un gran ojo.
//  · Capitán Gremlin   (naves):      mecha alto con brazo-cañón y aletas de mando.
//  · Rey Gremlin       (castillo):   coloso con corona de picos, capa y dos ojos.
import Phaser from 'phaser';

type Ctx = CanvasRenderingContext2D;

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
function rr(c: Ctx, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r);
  c.closePath();
}
const METAL = (c: Ctx, x0: number, x1: number) => lg(c, x0, 0, x1, 0, [[0, '#2a2640'], [0.35, '#8a7ad8'], [0.6, '#5a4aa8'], [1, '#1e1a34']]);
const DARK = (c: Ctx, y0: number, y1: number) => lg(c, 0, y0, 0, y1, [[0, '#4a4468'], [1, '#1a1830']]);
function eye(c: Ctx, x: number, y: number, r: number) {
  c.fillStyle = rg(c, x, y, r * 2.2, [[0, 'rgba(255,60,140,0.55)'], [1, 'rgba(255,60,140,0)']]); c.beginPath(); c.arc(x, y, r * 2.2, 0, Math.PI * 2); c.fill();
  c.fillStyle = rg(c, x - r * 0.3, y - r * 0.3, r, [[0, '#ffd0e0'], [0.4, '#ff2b6a'], [1, '#8a0a30']]); c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
}
/** Pierna mecánica: muslo + pie. phase desplaza el pie (animación de paso). */
function leg(c: Ctx, x: number, top: number, len: number, w: number, phase: number) {
  c.fillStyle = DARK(c, top, top + len);
  c.fillRect(x - w / 2, top, w, len - 6);
  c.fillStyle = METAL(c, x - w, x + w);
  rr(c, x - w + phase, top + len - 8, w * 2, 8, 3); c.fill();
}

function guardian(c: Ctx, W: number, H: number, f: number) {
  const ph = f ? 3 : -3;
  leg(c, W * 0.32, H - 18, 18, 8, ph); leg(c, W * 0.68, H - 18, 18, 8, -ph);
  // cuerpo redondo
  c.fillStyle = METAL(c, 4, W - 4); rr(c, 4, 8, W - 8, H - 26, 16); c.fill();
  c.strokeStyle = '#120c2a'; c.lineWidth = 2; c.stroke();
  // escudo frontal
  c.fillStyle = DARK(c, 20, H - 20); rr(c, W * 0.2, H * 0.42, W * 0.6, H * 0.3, 6); c.fill();
  for (const dx of [0.3, 0.5, 0.7]) { c.fillStyle = '#ff2b6a'; c.fillRect(W * dx - 2, H * 0.55, 4, 4); }
  eye(c, W / 2, H * 0.3, 7);
  // antenas cortas
  c.strokeStyle = '#8a7ad8'; c.lineWidth = 3; c.beginPath(); c.moveTo(W * 0.3, 10); c.lineTo(W * 0.22, 2); c.moveTo(W * 0.7, 10); c.lineTo(W * 0.78, 2); c.stroke();
}

function capitan(c: Ctx, W: number, H: number, f: number) {
  const ph = f ? 4 : -4;
  leg(c, W * 0.36, H - 24, 24, 9, ph); leg(c, W * 0.62, H - 24, 24, 9, -ph);
  // torso
  c.fillStyle = METAL(c, 10, W - 10); rr(c, 10, 20, W - 22, H - 44, 10); c.fill();
  c.strokeStyle = '#120c2a'; c.lineWidth = 2; c.stroke();
  // cabeza con visera y aletas de mando
  c.fillStyle = DARK(c, 0, 24); rr(c, W * 0.24, 2, W * 0.44, 22, 8); c.fill();
  c.fillStyle = '#ff2b6a'; c.beginPath(); c.moveTo(W * 0.24, 6); c.lineTo(W * 0.08, 0); c.lineTo(W * 0.24, 14); c.fill();
  c.beginPath(); c.moveTo(W * 0.68, 6); c.lineTo(W * 0.84, 0); c.lineTo(W * 0.68, 14); c.fill();
  c.fillStyle = 'rgba(255,43,106,0.25)'; c.fillRect(W * 0.28, 10, W * 0.36, 7);
  eye(c, W * 0.52, 13.5, 4);
  // brazo-cañón (mira a la derecha)
  c.fillStyle = DARK(c, H * 0.4, H * 0.55); rr(c, W * 0.6, H * 0.38, W * 0.38, 14, 5); c.fill();
  c.fillStyle = '#ff2b6a'; c.beginPath(); c.arc(W - 4, H * 0.38 + 7, 4, 0, Math.PI * 2); c.fill();
  // insignia
  c.fillStyle = '#ffc21f'; c.beginPath(); c.moveTo(W * 0.38, H * 0.45); c.lineTo(W * 0.44, H * 0.55); c.lineTo(W * 0.32, H * 0.55); c.closePath(); c.fill();
}

function rey(c: Ctx, W: number, H: number, f: number) {
  const ph = f ? 5 : -5;
  // capa
  c.fillStyle = lg(c, 0, 20, 0, H, [[0, '#7a0a30'], [1, '#3a0418']]);
  c.beginPath(); c.moveTo(W * 0.2, 26); c.lineTo(W * 0.8, 26); c.lineTo(W * 0.92, H - 8); c.lineTo(W * 0.08, H - 8); c.closePath(); c.fill();
  leg(c, W * 0.36, H - 26, 26, 12, ph); leg(c, W * 0.64, H - 26, 26, 12, -ph);
  // cuerpo
  c.fillStyle = METAL(c, 12, W - 12); rr(c, 14, 28, W - 28, H - 56, 14); c.fill();
  c.strokeStyle = '#120c2a'; c.lineWidth = 2.5; c.stroke();
  // hombreras
  for (const x of [8, W - 30]) { c.fillStyle = DARK(c, 24, 46); rr(c, x, 26, 22, 18, 8); c.fill(); }
  // cabeza
  c.fillStyle = DARK(c, 8, 36); rr(c, W * 0.28, 10, W * 0.44, 28, 10); c.fill();
  eye(c, W * 0.41, 24, 4.5); eye(c, W * 0.59, 24, 4.5);
  // corona de picos dorada
  c.fillStyle = lg(c, 0, 0, 0, 14, [[0, '#fff0a0'], [1, '#e0900a']]);
  c.beginPath(); c.moveTo(W * 0.28, 12);
  for (let k = 0; k <= 4; k++) { c.lineTo(W * (0.28 + k * 0.11), k % 2 ? 4 : 0); c.lineTo(W * (0.28 + k * 0.11 + 0.055), 12); }
  c.lineTo(W * 0.72, 12); c.closePath(); c.fill();
  // núcleo en el pecho
  eye(c, W / 2, H * 0.5, 7);
}

const KINDS = { guardian: { w: 56, h: 60, draw: guardian }, capitan: { w: 64, h: 78, draw: capitan }, rey: { w: 92, h: 104, draw: rey } };
export type BossKind = keyof typeof KINDS;
export const BOSS_SIZE: Record<BossKind, { w: number; h: number }> = KINDS;

export function generateBossArt(scene: Phaser.Scene) {
  const tex = (key: string, w: number, h: number, draw: (c: Ctx) => void) => {
    if (scene.textures.exists(key)) return;
    const t = scene.textures.createCanvas(key, w, h)!;
    draw(t.context);
    t.refresh();
  };
  for (const [k, d] of Object.entries(KINDS)) for (const f of [0, 1]) tex(`boss-${k}-${f}`, d.w, d.h, c => d.draw(c, d.w, d.h, f));
  // Disparo de energía de los jefes
  tex('boss-shot', 20, 20, c => {
    c.fillStyle = rg(c, 10, 10, 10, [[0, '#ffffff'], [0.3, '#ff7ab0'], [0.7, 'rgba(255,43,106,0.6)'], [1, 'rgba(255,43,106,0)']]);
    c.beginPath(); c.arc(10, 10, 10, 0, Math.PI * 2); c.fill();
  });
}
