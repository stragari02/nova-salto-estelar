// Trampas de las fortalezas y el castillo (backlog P2-13) — dibujo paramétrico en SVG.
// Convenciones: 1 tile = 64 unidades; (0, 0) = esquina INFERIOR central de la trampa (como los enemigos).
// Misma facción que los enemigos robot: metal oscuro, violeta metálico y luces rojo-magenta.
import { f, rect, circ, ell, g, starPath } from '../personajePrincipal/nova-arte.mjs';
import { PALETA as P } from '../enemigos/enemigos-arte.mjs';

export const TILE_U = 64;
const LINE = P.line;
let uid = 0;
const nid = (p) => `${p}${++uid}`;

export function defsTrampas() {
  return `<defs>
    <radialGradient id="t-metal" cx="0.35" cy="0.3" r="0.9"><stop offset="0" stop-color="${P.metalHi}"/><stop offset="0.55" stop-color="${P.metal}"/><stop offset="1" stop-color="${P.metalShade}"/></radialGradient>
    <linearGradient id="t-plate" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a6290"/><stop offset="1" stop-color="#262a45"/></linearGradient>
    <radialGradient id="t-plasma"><stop offset="0" stop-color="#ffffff"/><stop offset="0.35" stop-color="#ffd0f4"/><stop offset="0.7" stop-color="#ff3dc8"/><stop offset="1" stop-color="#ff3dc8" stop-opacity="0"/></radialGradient>
    <linearGradient id="t-laser" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ff2f6d" stop-opacity="0.2"/><stop offset="0.35" stop-color="#ff2f6d"/><stop offset="0.5" stop-color="#ffffff"/><stop offset="0.65" stop-color="#ff2f6d"/><stop offset="1" stop-color="#ff2f6d" stop-opacity="0.2"/></linearGradient>
    <radialGradient id="t-ojo"><stop offset="0" stop-color="#ffffff"/><stop offset="0.35" stop-color="${P.accent}"/><stop offset="1" stop-color="${P.accent}" stop-opacity="0.25"/></radialGradient>
  </defs>`;
}

function hazard(x, y, w, h) {
  const id = nid('th');
  let s = '';
  for (let i = -2; i < w / 10 + 2; i++) s += `<path d="M ${f(x + i * 14)} ${f(y + h)} L ${f(x + i * 14 + h)} ${f(y)} L ${f(x + i * 14 + h + 7)} ${f(y)} L ${f(x + i * 14 + 7)} ${f(y + h)} Z" fill="${P.hazard}"/>`;
  return `<clipPath id="${id}">${rect(x, y, w, h, 2, '#000')}</clipPath>` + rect(x, y, w, h, 2, P.darker) + `<g clip-path="url(#${id})">${s}</g>` + rect(x, y, w, h, 2, 'none', LINE, 2);
}
function rivets(x, y, w, h, r = 3.5) {
  return [[x + 9, y + 9], [x + w - 9, y + 9], [x + 9, y + h - 9], [x + w - 9, y + h - 9]].map(([cx, cy]) => circ(cx, cy, r, P.metalHi, LINE, 1.5)).join('');
}
const sparks = (cx, cy, n, R) => Array.from({ length: n }, (_, i) => {
  const a = Math.PI + (i + 0.5) * (Math.PI / n);
  return `<path d="${starPath(cx + Math.cos(a) * R, cy + Math.sin(a) * R * 0.5, 8, 3, 4)}" fill="${P.llama}" stroke="${LINE}" stroke-width="1.2"/>`;
}).join('');

// ------------------------------------------------------------------ PRENSA METEORO (2×2 tiles)
/**
 * Bloque de metal con cara que cuelga del techo; cae a plomo cuando Nova pasa debajo y vuelve a subir despacio.
 * estado: 'espera' (ojos entornados) | 'aviso' (ojos rojos, tiembla) | 'cae' (líneas de velocidad) | 'golpe' (choca, chispas).
 * (0,0) = centro de la cara inferior.
 */
export function prensa(o = {}) {
  const S = TILE_U * 2, est = o.estado || 'espera';
  const shake = est === 'aviso' ? 3 : 0;
  let s = '';
  // bloque
  s += rect(-S / 2, -S, S, S, 14, 'url(#t-plate)', LINE, 4);
  s += rect(-S / 2 + 8, -S + 8, S - 16, S - 16, 10, 'none', P.metalHi, 2, 'opacity="0.5"');
  s += rivets(-S / 2, -S, S, S, 4);
  // dientes inferiores
  for (let i = 0; i < 6; i++) { const x = -S / 2 + 6 + i * ((S - 12) / 6); s += `<path d="M ${f(x)} 0 L ${f(x + (S - 12) / 12)} 14 L ${f(x + (S - 12) / 6)} 0 Z" fill="${P.metalHi}" stroke="${LINE}" stroke-width="2.5" stroke-linejoin="round"/>`; }
  s += hazard(-S / 2 + 4, -22, S - 8, 14);
  // cara
  const open = est !== 'espera';
  for (const ex of [-26, 26]) {
    s += rect(ex - 18, -84, 36, 26, 8, P.darker, LINE, 2.5);
    if (open) s += circ(ex, -71, 10, 'url(#t-ojo)') + circ(ex - 3, -74, 3, '#ffffff');
    else s += rect(ex - 12, -73, 24, 4, 2, P.accent, null, 0, 'opacity="0.6"');
    // ceja enfadada
    s += `<path d="M ${ex - 20} ${ex < 0 ? -92 : -86} L ${ex + 20} ${ex < 0 ? -86 : -92}" stroke="${LINE}" stroke-width="6" stroke-linecap="round"/>`;
  }
  s += rect(-30, -50, 60, 12, 5, P.darker, LINE, 2) + [-18, -6, 6, 18].map(x => rect(x - 3, -50, 6, 12, 1, P.metalHi, null, 0, 'opacity="0.7"')).join('');
  let out = g(`translate(${shake} 0)`, s);
  if (est === 'cae') for (const x of [-50, -18, 18, 50]) out += `<line x1="${x}" y1="${-S - 10}" x2="${x}" y2="${-S - 46}" stroke="${LINE}" stroke-width="4" stroke-linecap="round" opacity="0.35"/>`;
  if (est === 'golpe') out += sparks(-S / 2 - 4, 6, 3, 28) + sparks(S / 2 + 4, 6, 3, 28) + ell(0, 14, S * 0.7, 8, '#8a8fb0', null, 0, 'opacity="0.45"');
  if (est === 'aviso') out += `<path d="M ${-S / 2 - 12} -100 l -8 -6 M ${-S / 2 - 12} -70 l -10 0 M ${S / 2 + 12} -100 l 8 -6 M ${S / 2 + 12} -70 l 10 0" stroke="${P.accent}" stroke-width="3.5" stroke-linecap="round"/>`;
  return { svg: out, top: -S - 50, bottom: 20 };
}

// ------------------------------------------------------------------ BARRA DE PLASMA GIRATORIA
/** Bloque pivote (1 tile) con una cadena de bolas de plasma que gira. n bolas, ang en grados (0 = derecha). */
export function barraPlasma(o = {}) {
  const n = o.n ?? 5, ang = o.ang ?? -30;
  const T = TILE_U;
  let out = '';
  // bloque pivote
  out += rect(-T / 2, -T, T, T, 8, 'url(#t-plate)', LINE, 3.5) + rivets(-T / 2, -T, T, T, 3.5);
  out += circ(0, -T / 2, 16, P.darker, LINE, 2.5) + circ(0, -T / 2, 9, P.violeta, LINE, 2);
  // bolas
  const a = (ang * Math.PI) / 180;
  for (let i = 0; i < n; i++) {
    const d = i * 34, x = Math.cos(a) * d, y = -T / 2 + Math.sin(a) * d, r = i === 0 ? 12 : 15;
    out += circ(x, y, r + 9, 'url(#t-plasma)', null, 0, 'opacity="0.55"');
    out += circ(x, y, r, '#ff3dc8', LINE, 2.5) + circ(x, y, r * 0.55, '#ffd0f4') + circ(x - r * 0.3, y - r * 0.3, r * 0.22, '#ffffff');
  }
  // estela del giro
  out += `<path d="M ${f(Math.cos(a - 0.5) * 150)} ${f(-T / 2 + Math.sin(a - 0.5) * 150)} A 150 150 0 0 1 ${f(Math.cos(a - 0.08) * 150)} ${f(-T / 2 + Math.sin(a - 0.08) * 150)}" stroke="#ff3dc8" stroke-width="6" fill="none" stroke-linecap="round" opacity="0.3"/>`;
  return { svg: out, top: -T / 2 - (n - 1) * 34 - 24 };
}

// ------------------------------------------------------------------ LÁSER INTERMITENTE
/**
 * Dos emisores (techo y suelo) con un haz vertical que se enciende y se apaga en ciclo.
 * estado: 'apagado' | 'aviso' (haz fino que parpadea) | 'encendido'. alto = tiles entre emisores.
 * (0,0) = base del emisor de abajo.
 */
export function laser(o = {}) {
  const est = o.estado || 'apagado', T = TILE_U, H = (o.alto ?? 3) * T;
  const em = (y, flip) => g(`translate(0 ${y}) scale(1 ${flip ? -1 : 1})`,
    rect(-26, -22, 52, 22, 6, 'url(#t-plate)', LINE, 3) + rect(-12, -34, 24, 14, 4, P.dark, LINE, 2.5) + ell(0, -34, 10, 4, est === 'apagado' ? '#5a2030' : P.accent, LINE, 2) +
    hazard(-24, -10, 48, 8));
  let out = '';
  if (est !== 'apagado') {
    const w = est === 'aviso' ? 4 : 22;
    out += rect(-w / 2 - (est === 'encendido' ? 10 : 0), -H + 34, w + (est === 'encendido' ? 20 : 0), H - 68, w / 2, est === 'encendido' ? '#ff2f6d' : P.accent, null, 0, `opacity="${est === 'encendido' ? 0.25 : 0.7}"${est === 'aviso' ? ' stroke-dasharray="10 8"' : ''}`);
    if (est === 'encendido') out += rect(-w / 2, -H + 34, w, H - 68, w / 2, 'url(#t-laser)') + rect(-3, -H + 34, 6, H - 68, 3, '#ffffff', null, 0, 'opacity="0.9"');
  }
  out += em(0, false) + em(-H, true);
  return { svg: out, top: -H - 4 };
}

// ------------------------------------------------------------------ PINCHOS RETRÁCTILES
/** Tile de suelo con rejilla de la que salen pinchos en ciclo. estado: 'dentro' | 'asoman' (aviso) | 'fuera'. ancho en tiles. */
export function pinchos(o = {}) {
  const est = o.estado || 'dentro', T = TILE_U, n = o.ancho ?? 1, W = n * T;
  let out = '';
  const h = est === 'fuera' ? 36 : est === 'asoman' ? 12 : 0;
  for (let i = 0; i < n * 4; i++) {
    const x = -W / 2 + 8 + i * 16;
    if (h) out += `<path d="M ${x - 6} -18 L ${x} ${-18 - h} L ${x + 6} -18 Z" fill="${est === 'fuera' ? '#e0e6ff' : '#9aa2cc'}" stroke="${LINE}" stroke-width="2.5" stroke-linejoin="round"/>` +
      `<path d="M ${x - 2} -20 L ${x} ${-18 - h + 6} L ${x + 1} -20 Z" fill="#ffffff" opacity="0.7"/>`;
  }
  // placa con ranuras
  out += rect(-W / 2, -20, W, 20, 4, 'url(#t-plate)', LINE, 3);
  for (let i = 0; i < n * 4; i++) out += rect(-W / 2 + 4 + i * 16, -16, 8, 4, 2, P.darker);
  out += hazard(-W / 2 + 3, -8, W - 6, 6);
  if (est === 'asoman') out += circ(-W / 2 + 10, -26, 4, P.accent, LINE, 1.5) + circ(W / 2 - 10, -26, 4, P.accent, LINE, 1.5);
  return { svg: out, top: -60 };
}

// ------------------------------------------------------------------ piezas sueltas para el juego
/** Emisor de láser (el de abajo; el de arriba es el mismo volteado). estado: 'apagado' | 'aviso' | 'encendido'. */
export function laserEmisor(o = {}) {
  const est = o.estado || 'apagado';
  return { svg: rect(-26, -22, 52, 22, 6, 'url(#t-plate)', LINE, 3) + rect(-12, -34, 24, 14, 4, P.dark, LINE, 2.5) +
    ell(0, -34, 10, 4, est === 'apagado' ? '#5a2030' : P.accent, LINE, 2) + hazard(-24, -10, 48, 8), top: -40 };
}
/** Bloque pivote de la barra de plasma (1 tile). */
export function barraPivote() {
  const T = TILE_U;
  return { svg: rect(-T / 2, -T, T, T, 8, 'url(#t-plate)', LINE, 3.5) + rivets(-T / 2, -T, T, T, 3.5) + circ(0, -T / 2, 16, P.darker, LINE, 2.5) + circ(0, -T / 2, 9, P.violeta, LINE, 2), top: -T };
}
/** Una bola de plasma (centrada en y = -20). */
export function barraBola() {
  const r = 15;
  return { svg: circ(0, -20, r + 5, 'url(#t-plasma)', null, 0, 'opacity="0.6"') + circ(0, -20, r, '#ff3dc8', LINE, 2.5) + circ(0, -20, r * 0.55, '#ffd0f4') + circ(-4.5, -24.5, 3.3, '#ffffff'), top: -40 };
}
