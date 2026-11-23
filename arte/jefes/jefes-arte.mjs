// Jefes del Imperio Gremlin (backlog P2-15) — dibujo paramétrico en SVG.
// Convenciones (como los enemigos): suelo en y = 0, centrado en x = 0, mirando a la DERECHA.
// Escala: 2 unidades = 1 px de juego (ALTURA_JUEGO da el alto del sprite en el juego).
// Misma facción robot: metal oscuro, violeta metálico y luces rojo-magenta.
import { f, rect, circ, ell, g, starPath } from '../personajePrincipal/nova-arte.mjs';
import { PALETA } from '../enemigos/enemigos-arte.mjs';

const P = PALETA, L = P.line;
let uid = 0;
const nid = (p) => `${p}${++uid}`;

/** Alto del sprite en el juego (px) y caja de colisión propuesta (ancho × alto, px). */
export const ALTURA_JUEGO = { guardian: 60, rodillo: 56, martillo: 70, espectro: 72, capitan: 78, almirante: 76, tanque: 66, rey: 104 };
export const HITBOX = { guardian: [40, 52], rodillo: [44, 44], martillo: [44, 60], espectro: [34, 56], capitan: [44, 68], almirante: [44, 60], tanque: [84, 52], rey: [64, 92] };

export function defsJefes() {
  return `<defs>
    <radialGradient id="j-orbe"><stop offset="0" stop-color="#ffffff"/><stop offset="0.3" stop-color="#ffd0f4"/><stop offset="0.65" stop-color="${P.ojoMagenta}"/><stop offset="1" stop-color="${P.ojoMagenta}" stop-opacity="0"/></radialGradient>
    <radialGradient id="j-nucleo"><stop offset="0" stop-color="#ffffff"/><stop offset="0.3" stop-color="#ffe08a"/><stop offset="0.7" stop-color="${P.accent}"/><stop offset="1" stop-color="${P.accent}" stop-opacity="0"/></radialGradient>
    <linearGradient id="j-capa" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a0143e"/><stop offset="1" stop-color="#3a0418"/></linearGradient>
    <linearGradient id="j-oro" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0a0"/><stop offset="1" stop-color="#e0900a"/></linearGradient>
    <linearGradient id="j-onda" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ffffff"/><stop offset="0.4" stop-color="${P.llama}"/><stop offset="1" stop-color="${P.accent}" stop-opacity="0"/></linearGradient>
    <linearGradient id="j-manto" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a2a7a"/><stop offset="1" stop-color="#120c2a"/></linearGradient>
  </defs>`;
}

// ------------------------------------------------------------------ piezas comunes
function eye(cx, cy, r, glowId = 'e-glow-rojo', angry = true) {
  let o = circ(cx, cy, r * 1.35, P.darker, L, 2) + circ(cx, cy, r, `url(#${glowId})`);
  o += circ(cx - r * 0.35, cy - r * 0.35, r * 0.25, '#ffffff', null, 0, 'opacity="0.9"');
  if (angry) { const a = r * 1.45; o += `<path d="M ${f(cx - a)} ${f(cy - a)} L ${f(cx + a)} ${f(cy - a)} L ${f(cx + a)} ${f(cy - r * 0.15)} L ${f(cx - a)} ${f(cy - r * 0.95)} Z" fill="${P.darker}"/>`; }
  return o;
}
function eyeX(cx, cy, r) {
  return circ(cx, cy, r * 1.35, P.darker, L, 2) +
    `<path d="M ${f(cx - r * 0.7)} ${f(cy - r * 0.7)} L ${f(cx + r * 0.7)} ${f(cy + r * 0.7)} M ${f(cx + r * 0.7)} ${f(cy - r * 0.7)} L ${f(cx - r * 0.7)} ${f(cy + r * 0.7)}" stroke="${P.ojoRojo}" stroke-width="${f(r * 0.45)}" stroke-linecap="round"/>`;
}
/** Ojo en espiral (mareado). */
function eyeSpiral(cx, cy, r) {
  let d = `M ${f(cx)} ${f(cy)}`;
  for (let a = 0; a < Math.PI * 5; a += 0.4) d += ` L ${f(cx + Math.cos(a) * a * r / 15)} ${f(cy + Math.sin(a) * a * r / 15)}`;
  return circ(cx, cy, r * 1.35, P.darker, L, 2) + `<path d="${d}" stroke="${P.llama}" stroke-width="${f(r * 0.28)}" fill="none" stroke-linecap="round"/>`;
}
function shaded(x, y, w, h, r, fill = P.metal, shade = P.metalShade) {
  return rect(x, y, w, h, r, shade) + rect(x + w * 0.28, y + 1.5, w * 0.72 - 1.5, h - 4, r * 0.85, fill) + rect(x, y, w, h, r, 'none', L);
}
function hazardBand(x, y, w, h) {
  const id = nid('jh');
  let s = '';
  for (let i = -2; i < w / 8 + 2; i++) s += `<path d="M ${f(x + i * 10)} ${f(y + h)} L ${f(x + i * 10 + h)} ${f(y)} L ${f(x + i * 10 + h + 5)} ${f(y)} L ${f(x + i * 10 + 5)} ${f(y + h)} Z" fill="${P.hazard}" opacity="0.9"/>`;
  return `<clipPath id="${id}">${rect(x, y, w, h, h / 2, '#000')}</clipPath>` + rect(x, y, w, h, h / 2, P.darker) + `<g clip-path="url(#${id})">${s}</g>` + rect(x, y, w, h, h / 2, 'none', L, 2);
}
function antenna(x0, y0, x1, y1, tip = P.accent) {
  return `<line x1="${f(x0)}" y1="${f(y0)}" x2="${f(x1)}" y2="${f(y1)}" stroke="${L}" stroke-width="5" stroke-linecap="round"/>` +
    `<line x1="${f(x0)}" y1="${f(y0)}" x2="${f(x1)}" y2="${f(y1)}" stroke="${P.metalShade}" stroke-width="2" stroke-linecap="round"/>` +
    circ(x1, y1, 7, tip, null, 0, 'opacity="0.3"') + circ(x1, y1, 4.5, tip, L, 2);
}
function sparks(cx, cy, n = 4, R = 30) {
  let o = '';
  for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (i - (n - 1) / 2) * 0.7; o += `<path d="${starPath(cx + Math.cos(a) * R, cy + Math.sin(a) * R, 7, 2.5, 4)}" fill="${P.llama}" stroke="${L}" stroke-width="1.2"/>`; }
  return o;
}
/** Estrellitas de mareo en círculo. */
function dizzy(cx, cy, R = 26) {
  let o = ell(cx, cy, R, R * 0.32, 'none', P.llama, 2, 'opacity="0.5" stroke-dasharray="6 6"');
  for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.4; o += `<path d="${starPath(cx + Math.cos(a) * R, cy + Math.sin(a) * R * 0.32, 9, 3.5, 5)}" fill="#ffe08a" stroke="${L}" stroke-width="1.5"/>`; }
  return o;
}
const shadow = (w) => ell(0, 2, w, 6, L, null, 0, 'opacity="0.15"');
/** Miembro articulado: trazo grueso con borde. */
function limb(pts, w = 12, col = P.metalShade) {
  const d = 'M ' + pts.map(([x, y]) => `${f(x)} ${f(y)}`).join(' L ');
  return `<path d="${d}" stroke="${L}" stroke-width="${w + 5}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="${d}" stroke="${col}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
}
const foot = (x, y, w = 28) => rect(x - w / 2, y - 11, w, 12, 5, P.dark, L, 2.5);
function speedLines(x, y0, n, len, dir = -1) {
  let o = '';
  for (let i = 0; i < n; i++) o += `<line x1="${f(x)}" y1="${f(y0 + i * 18)}" x2="${f(x + dir * len * (i % 2 ? 0.7 : 1))}" y2="${f(y0 + i * 18)}" stroke="${L}" stroke-width="4" stroke-linecap="round" opacity="0.3"/>`;
  return o;
}
const flame = (x, y, h, w = 14) => `<path d="M ${f(x - w / 2)} ${f(y)} Q ${f(x)} ${f(y + h * 1.2)} ${f(x + w / 2)} ${f(y)} Z" fill="url(#e-llama)" stroke="${P.ojoAmbar}" stroke-width="1.5"/>` +
  ell(x, y + h * 0.3, w * 0.22, h * 0.3, '#ffffff', null, 0, 'opacity="0.8"');

// ================================================================== FORTALEZAS
/** GUARDIÁN GREMLIN (mundos 1-2): robot achaparrado con escudo frontal y un gran ojo. Camina hacia Nova y salta.
 *  pose: 'andar0' | 'andar1' | 'salto'. destruido. */
export function guardian(o = {}) {
  const pose = o.pose || 'andar0', jump = pose === 'salto', st = pose === 'andar1' ? 8 : -8;
  const ly = jump ? -18 : 0;
  let out = jump || o.noShadow ? '' : shadow(56);
  for (const [x, s] of [[-26, st], [26, -st]]) { const fx = x + (jump ? Math.sign(x) * 6 : s); out += limb([[x, -40 + ly], [x - s * 0.3, -22 + ly], [fx, -8 + ly]], 13) + foot(fx, ly, 32); }
  out += shaded(-54, -118 + ly, 108, 86, 38);
  out += rect(-54, -66 + ly, 108, 8, 4, P.violeta, L, 2);
  out += hazardBand(-44, -46 + ly, 88, 10);
  // brazo de atrás
  out += limb([[-44, -82 + ly], [-60, -62 + ly], [-56, -44 + ly]], 11);
  // escudo frontal
  out += rect(14, -100 + ly, 48, 62, 16, 'url(#e-metal)', L, 3) + rect(22, -92 + ly, 32, 46, 10, P.violetaDark, L, 2);
  for (const y of [-82, -70, -58]) out += rect(30, y + ly, 16, 4, 2, P.accent);
  // ojo grande
  out += circ(-12, -94 + ly, 19, P.violetaDark, L, 2.5);
  out += o.destruido ? eyeX(-12, -94 + ly, 12) : eye(-12, -94 + ly, 12, 'e-glow-rojo');
  out += antenna(-30, -114 + ly, -42, -138 + ly) + antenna(10, -116 + ly, 18, -140 + ly);
  if (o.destruido) out += sparks(0, -110, 4, 40);
  return { svg: out, top: -146 + ly };
}

/** RODILLO GREMLIN (mundos 3-4): robot armadillo de caparazón segmentado. Se enrolla en una bola con pinchos y
 *  rebota de pared a pared; al chocar queda mareado y solo entonces se le puede pisar.
 *  pose: 'pie' | 'bola' | 'mareado'. */
export function rodillo(o = {}) {
  const pose = o.pose || 'pie';
  let out = o.noShadow ? '' : shadow(54);
  if (pose === 'bola') {
    const R = 52, cy = -R - 4;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.2 + (o.frame ? Math.PI / 10 : 0), x = Math.cos(a) * R, y = cy + Math.sin(a) * R;
      const x2 = Math.cos(a) * (R + 18), y2 = cy + Math.sin(a) * (R + 18);
      const nx = -Math.sin(a) * 8, ny = Math.cos(a) * 8;
      out += `<path d="M ${f(x + nx)} ${f(y + ny)} L ${f(x2)} ${f(y2)} L ${f(x - nx)} ${f(y - ny)} Z" fill="#e0e6ff" stroke="${L}" stroke-width="2.5" stroke-linejoin="round"/>`;
    }
    out += circ(0, cy, R, 'url(#e-metal)', L, 3.5);
    for (const k of [-0.55, 0, 0.55]) out += `<path d="M ${f(-R * Math.cos(Math.asin(k)))} ${f(cy + k * R)} Q 0 ${f(cy + k * R + 18)} ${f(R * Math.cos(Math.asin(k)))} ${f(cy + k * R)}" stroke="${P.violeta}" stroke-width="7" fill="none"/>`;
    out += circ(18, cy - 6, 9, P.accent, L, 2) + circ(15, cy - 9, 3, '#ffffff');
    out += speedLines(-R - 18, cy - 24, 3, 40);
    return { svg: out, top: cy - R - 22 };
  }
  const dz = pose === 'mareado';
  // patitas
  for (const x of [-30, -8, 18]) out += limb([[x, -24], [x + 2, -6]], 10) + foot(x + 2, 0, 20);
  // caparazón segmentado
  out += `<path d="M -62 -22 Q -62 -104 4 -104 Q 54 -104 58 -40 L 58 -22 Z" fill="url(#e-metal)" stroke="${L}" stroke-width="3.5"/>`;
  for (const x of [-38, -14, 10, 32]) out += `<path d="M ${x} -24 Q ${x + 4} -70 ${x + 12} -100" stroke="${P.violeta}" stroke-width="7" fill="none" stroke-linecap="round"/>`;
  for (const x of [-50, -26, -2, 22]) out += `<path d="${starPath(x + 6, -100 + Math.abs(x + 2) * 0.35, 9, 3, 2)}" fill="#e0e6ff" stroke="${L}" stroke-width="2"/>`;
  out += hazardBand(-60, -32, 116, 10);
  // cabeza
  out += shaded(40, -64, 44, 40, 16);
  out += rect(54, -56, 26, 16, 7, 'url(#e-visor)', L, 2);
  out += dz ? eyeSpiral(68, -48, 6) : eye(68, -48, 6, 'e-glow-rojo');
  out += `<path d="M 84 -32 L 92 -28 L 84 -26" fill="${P.metalHi}" stroke="${L}" stroke-width="2"/>`;
  if (dz) out += dizzy(62, -80, 24);
  return { svg: out, top: -112 };
}

/** MARTILLO GREMLIN (mundos 5-6): forzudo con un mazo enorme. Salta hacia Nova y al caer golpea el suelo:
 *  salen dos ondas de choque por el suelo (hay que saltarlas). pose: 'pie' | 'salto' | 'golpe'. */
export function martillo(o = {}) {
  const pose = o.pose || 'pie', jump = pose === 'salto', hit = pose === 'golpe';
  const ly = jump ? -20 : 0;
  let out = jump || o.noShadow ? '' : shadow(60);
  const legs = jump ? [[-22, -10], [22, 10]] : hit ? [[-30, -8], [28, 8]] : [[-22, 0], [22, 0]];
  for (const [x, b] of legs) out += limb([[x * 0.8, -50 + ly], [x + b, -26 + ly], [x, -8 + ly]], 15) + foot(x, ly, 34);
  // mazo detrás (pie: al hombro · salto: en alto)
  const hammer = (hx, hy, ang) => g(`translate(${hx} ${hy}) rotate(${ang})`,
    rect(-6, -8, 12, 74, 5, P.dark, L, 2.5) + rect(-34, -42, 68, 40, 10, 'url(#e-metal)', L, 3.5) + hazardBand(-30, -26, 60, 9) + rect(-38, -44, 10, 44, 4, P.violeta, L, 2.5) + rect(28, -44, 10, 44, 4, P.violeta, L, 2.5));
  if (!hit) out += jump ? hammer(10, -150 + ly, -10) : hammer(-30, -140, -40);
  // torso ancho
  out += shaded(-48, -124 + ly, 96, 80, 26);
  out += rect(-48, -60 + ly, 96, 14, 6, P.violetaDark, L, 2.5) + rect(-10, -60 + ly, 20, 14, 3, '#ffe08a', L, 2);
  // hombreras
  for (const x of [-60, 34]) out += rect(x, -128 + ly, 28, 26, 10, P.violeta, L, 2.5);
  // cabeza pequeña con mandíbula
  out += shaded(-6, -150 + ly, 46, 34, 10);
  out += rect(4, -142 + ly, 30, 12, 5, 'url(#e-visor)', L, 2);
  out += o.destruido ? eyeX(20, -136 + ly, 5) : eye(20, -136 + ly, 5, 'e-glow-rojo');
  out += rect(10, -126 + ly, 30, 10, 3, P.metalHi, L, 2) + [16, 24, 32].map(x => rect(x, -126 + ly, 3, 10, 0, L)).join('');
  if (hit) {
    // brazos hacia delante con el mazo contra el suelo
    out += ell(100, 2, 62, 8, '#8a8fb0', null, 0, 'opacity="0.45"');
    out += hammer(100, -42, 180);
    out += limb([[30, -100], [66, -112], [96, -104]], 12, P.metal) + circ(98, -104, 9, P.dark, L, 2.5);
    out += sparks(100, -30, 5, 58);
  } else if (jump) out += limb([[30, -100 + ly], [42, -112 + ly], [20, -118 + ly]], 12, P.metal) + circ(18, -118 + ly, 9, P.dark, L, 2.5);
  else out += limb([[30, -100], [26, -80], [8, -88]], 12, P.metal) + circ(6, -90, 9, P.dark, L, 2.5);
  return { svg: out, top: jump ? -230 + ly : -158 };
}
/** Onda de choque del Martillo (y del Rey en la fase 2): avanza por el suelo. dir 1 = derecha. */
export function onda(o = {}) {
  const d = o.dir ?? 1;
  const p = `M ${-30 * d} 0 Q ${-20 * d} -44 ${10 * d} -52 Q ${26 * d} -30 ${30 * d} 0 Z`;
  return { svg: `<path d="${p}" fill="url(#j-onda)" stroke="${P.ojoAmbar}" stroke-width="2.5" stroke-linejoin="round"/>` +
    `<path d="M ${-14 * d} -6 Q ${-6 * d} -30 ${10 * d} -36" stroke="#ffffff" stroke-width="4" fill="none" stroke-linecap="round" opacity="0.8"/>` +
    speedLines(-36 * d, -34, 2, 26, -d), top: -56 };
}

/** ESPECTRO GREMLIN (mundos 7-8): hechicero robot con manto que flota. Se desvanece, reaparece en otro sitio de la
 *  arena y lanza tres orbes lentos hacia Nova; justo al reaparecer es vulnerable.
 *  pose: 'flota' | 'desvanece' | 'conjura'. y = 0 es el suelo; flota ~20 px por encima. */
export function espectro(o = {}) {
  const pose = o.pose || 'flota', fade = pose === 'desvanece', cast = pose === 'conjura';
  const fy = -30;
  let body = '';
  // manto con borde ondulado
  let hem = '';
  for (let i = 0; i <= 6; i++) hem += ` Q ${f(-40 + i * 13 - 6.5)} ${f(fy + (i % 2 ? 6 : -10))} ${f(-40 + i * 13)} ${f(fy - 2)}`;
  body += `<path d="M -40 ${fy - 2}${hem} L 38 ${fy - 2} Q 36 ${fy - 90} 12 ${fy - 108} L -18 ${fy - 108} Q -44 ${fy - 90} -40 ${fy - 2} Z" fill="url(#j-manto)" stroke="${L}" stroke-width="3"/>`;
  body += `<path d="M -2 ${fy - 100} L -2 ${fy - 10}" stroke="${P.violeta}" stroke-width="5" opacity="0.7"/>`;
  for (const y of [-80, -56, -32]) body += circ(-2, fy + y, 4.5, P.ojoMagenta, L, 1.5);
  // capucha y máscara
  body += `<path d="M -32 ${fy - 104} Q -30 ${fy - 150} 4 ${fy - 154} Q 40 ${fy - 150} 36 ${fy - 104} Z" fill="url(#j-manto)" stroke="${L}" stroke-width="3"/>`;
  body += `<path d="M -16 ${fy - 112} Q -16 ${fy - 140} 8 ${fy - 142} Q 30 ${fy - 138} 28 ${fy - 112} Q 8 ${fy - 100} -16 ${fy - 112} Z" fill="url(#e-metal)" stroke="${L}" stroke-width="2.5"/>`;
  body += eye(2, fy - 124, 5, 'e-glow-magenta') + eye(18, fy - 124, 5, 'e-glow-magenta');
  body += `<path d="M 4 ${fy - 154} L 0 ${fy - 172} L 12 ${fy - 150}" fill="${P.ojoMagenta}" stroke="${L}" stroke-width="2"/>`;
  // manos flotantes
  const hand = (x, y) => circ(x, y, 9, 'url(#e-metal)', L, 2.5) + circ(x, y, 14, P.ojoMagenta, null, 0, 'opacity="0.2"');
  if (cast) body += hand(52, fy - 82) + hand(40, fy - 60) + circ(76, fy - 74, 22, 'url(#j-orbe)') + circ(76, fy - 74, 9, '#ffffff', null, 0, 'opacity="0.9"');
  else body += hand(-50, fy - 60) + hand(46, fy - 64);
  let out = o.noShadow ? '' : ell(0, 2, 40, 6, P.ojoMagenta, null, 0, 'opacity="0.18"');
  if (fade) {
    out += `<g opacity="0.28">${body}</g>`;
    for (const [x, y] of [[-44, -90], [40, -130], [10, -40], [-20, -160], [52, -60]]) out += `<path d="${starPath(x, y, 9, 2.5, 4)}" fill="${P.ojoMagenta}" opacity="0.8"/>`;
  } else out += body;
  return { svg: out, top: fy - 176 };
}
/** Orbe del Espectro: bola de energía magenta lenta. */
export function orbe() {
  return { svg: circ(0, -20, 22, 'url(#j-orbe)') + circ(0, -20, 10, P.ojoMagenta, L, 2) + circ(-3, -23, 4, '#ffffff'), top: -44 };
}

// ================================================================== NAVES
/** CAPITÁN GREMLIN (naves de los mundos 1-3): mecha alto con brazo-cañón y aletas de mando.
 *  pose: 'andar0' | 'andar1' | 'disparo'. */
export function capitan(o = {}) {
  const pose = o.pose || 'andar0', st = pose === 'andar1' ? 9 : -9, shot = pose === 'disparo';
  let out = o.noShadow ? '' : shadow(52);
  for (const [x, s] of [[-18, st], [18, -st]]) out += limb([[x, -64], [x - s * 0.4, -34], [x + s, -8]], 13) + foot(x + s, 0, 30);
  // torso
  out += shaded(-38, -124, 76, 66, 16);
  out += hazardBand(-34, -72, 68, 9);
  out += `<path d="M -6 -110 L 4 -92 L -16 -92 Z" fill="url(#j-oro)" stroke="${L}" stroke-width="2"/>`;
  // brazo de atrás
  out += limb([[-34, -112], [-50, -88], [-44, -70]], 11);
  // cabeza con visera y aletas
  out += `<path d="M -26 -146 L -46 -160 L -30 -134 Z" fill="${P.accent}" stroke="${L}" stroke-width="2.5" stroke-linejoin="round"/>`;
  out += `<path d="M 26 -146 L 44 -162 L 30 -134 Z" fill="${P.accent}" stroke="${L}" stroke-width="2.5" stroke-linejoin="round"/>`;
  out += shaded(-28, -156, 58, 36, 12);
  out += rect(-14, -146, 40, 14, 7, 'url(#e-visor)', L, 2.5);
  out += o.destruido ? eyeX(12, -139, 5) : eye(12, -139, 5, 'e-glow-rojo');
  // brazo-cañón
  out += rect(16, -108, 58, 26, 9, P.dark, L, 3) + rect(66, -112, 14, 34, 5, P.violeta, L, 2.5) + ell(80, -95, 4, 11, P.darker, L, 2);
  if (shot) out += `<path d="M 82 -95 L 104 -114 L 98 -99 L 118 -95 L 98 -91 L 104 -76 Z" fill="${P.llama}" stroke="${P.ojoAmbar}" stroke-width="2" stroke-linejoin="round"/>` + circ(88, -95, 10, '#ffffff', null, 0, 'opacity="0.8"');
  return { svg: out, top: -164 };
}

/** ALMIRANTE JET (naves de los mundos 4-6): oficial con mochila-cohete. Vuela sobre la arena y suelta bombas
 *  que rebotan; tras tres bombas aterriza agotado unos segundos (entonces se le puede pisar).
 *  pose: 'vuelo' | 'bomba' | 'agotado'. */
export function almirante(o = {}) {
  const pose = o.pose || 'vuelo', tired = pose === 'agotado', fly = !tired;
  const ly = fly ? -40 : 0;
  let out = fly || o.noShadow ? (fly && !o.noShadow ? ell(0, 2, 30, 5, L, null, 0, 'opacity="0.1"') : '') : shadow(52);
  // mochila-cohete
  out += rect(-50, -122 + ly, 26, 58, 9, P.violetaDark, L, 3) + rect(-54, -70 + ly, 34, 12, 4, P.dark, L, 2.5);
  if (fly) out += flame(-44, -58 + ly, 34, 12) + flame(-30, -58 + ly, 30, 11);
  else out += [[-46, -80], [-34, -96], [-50, -110]].map(([x, y]) => circ(x, y + ly, 8, '#8a8fb0', null, 0, 'opacity="0.55"')).join('');
  // piernas (colgando al volar, de rodillas agotado)
  if (fly) for (const x of [-12, 14]) out += limb([[x, -62 + ly], [x + 4, -36 + ly], [x - 2, -14 + ly]], 12) + foot(x - 2, -4 + ly, 26);
  else out += limb([[-14, -50], [-26, -22], [6, -10]], 12) + foot(10, 0, 28) + limb([[14, -50], [34, -26], [32, -8]], 12) + foot(34, 0, 28);
  // torso con charreteras
  out += shaded(-30, -124 + ly, 64, 68, 18);
  out += rect(-30, -76 + ly, 64, 10, 4, P.violeta, L, 2);
  for (const x of [-38, 24]) out += rect(x, -126 + ly, 22, 12, 5, 'url(#j-oro)', L, 2) + [0, 6, 12].map(k => rect(x + 3 + k, -114 + ly, 3, 8, 1, '#e0900a')).join('');
  out += circ(14, -100 + ly, 6, 'url(#j-oro)', L, 2);
  // cabeza con gorra de almirante
  out += shaded(-20, -158 + ly, 52, 36, 14);
  out += rect(-24, -170 + ly, 60, 16, 6, P.dark, L, 2.5) + rect(30, -160 + ly, 16, 6, 3, P.darker, L, 2) + `<path d="M 0 -170 l 6 -10 l 6 10 Z" transform="translate(0 ${ly})" fill="url(#j-oro)" stroke="${L}" stroke-width="1.5"/>`;
  out += rect(-6, -148 + ly, 34, 13, 6, 'url(#e-visor)', L, 2);
  out += o.destruido ? eyeX(16, -141 + ly, 5) : tired ? eyeSpiral(16, -141, 5) : eye(16, -141 + ly, 5, 'e-glow-rojo');
  // brazo con bomba
  if (pose === 'bomba') out += limb([[20, -110 + ly], [34, -84 + ly], [30, -60 + ly]], 11, P.metal) + g(`translate(30 ${-26 + ly}) scale(0.9)`, bomba().svg);
  else if (fly) out += limb([[20, -110 + ly], [40, -96 + ly], [56, -108 + ly]], 11, P.metal) + circ(58, -110 + ly, 8, P.dark, L, 2.5);
  else out += limb([[20, -108], [36, -80], [40, -56]], 11, P.metal) + circ(40, -54, 8, P.dark, L, 2.5) + `<path d="M 40 -170 q 6 10 0 16 q -6 -6 0 -16 Z" fill="#7ff6ff" stroke="${L}" stroke-width="1.5"/>`;
  return { svg: out, top: -184 + ly };
}
/** Bomba del Almirante: rebota dos veces y estalla. */
export function bomba(o = {}) {
  let s = circ(0, -22, 20, 'url(#e-metal)', L, 3) + hazardBand(-17, -26, 34, 8) + rect(-6, -48, 12, 8, 2, P.dark, L, 2);
  s += `<path d="M 0 -48 Q 6 -58 14 -56" stroke="${L}" stroke-width="3" fill="none"/>` + `<path d="${starPath(16, -57, 7, 2.5, 5)}" fill="${o.chispa === false ? P.metalHi : P.llama}" stroke="${L}" stroke-width="1"/>`;
  return { svg: s, top: -66 };
}

/** COMANDANTE TANQUE (naves de los mundos 7-8 y los tanques del Núcleo): tanque con oruga y un comandante
 *  Gremlin en la torreta. Dispara morteros en arco y embiste; cuando abre la escotilla se le pisa la cabeza.
 *  pose: 'avanza0' | 'avanza1' | 'dispara' | 'escotilla'. */
export function tanque(o = {}) {
  const pose = o.pose || 'avanza0', fr = pose === 'avanza1' ? 1 : 0;
  let out = o.noShadow ? '' : shadow(90);
  // oruga
  out += rect(-90, -40, 180, 40, 20, P.dark, L, 3.5);
  for (let i = 0; i < 5; i++) out += circ(-68 + i * 34, -20, 13, 'url(#e-metal)', L, 2.5) + circ(-68 + i * 34, -20, 4, P.darker);
  for (let i = 0; i < 12; i++) out += rect(-84 + i * 15 + (fr ? 7 : 0), -42, 6, 6, 1, P.metalHi, L, 1);
  // casco
  out += `<path d="M -92 -40 L -80 -84 L 76 -84 L 96 -40 Z" fill="url(#e-metal)" stroke="${L}" stroke-width="3.5" stroke-linejoin="round"/>`;
  out += hazardBand(-78, -60, 156, 11);
  out += circ(80, -56, 6, P.accent, L, 2);
  // torreta
  out += `<path d="M -50 -84 Q -48 -128 0 -130 Q 46 -128 48 -84 Z" fill="${P.violetaDark}" stroke="${L}" stroke-width="3"/>`;
  out += `<path d="M -40 -96 Q -36 -120 0 -122" stroke="${P.violetaHi}" stroke-width="3" fill="none" opacity="0.6"/>`;
  // cañón de mortero (inclinado hacia arriba al disparar)
  const ang = pose === 'dispara' ? -34 : -12;
  out += g(`translate(30 -108) rotate(${ang})`, rect(0, -12, 74, 24, 8, P.dark, L, 3) + rect(66, -16, 16, 32, 5, P.violeta, L, 2.5) +
    (pose === 'dispara' ? `<path d="M 84 0 L 108 -18 L 102 -4 L 122 0 L 102 4 L 108 18 Z" fill="${P.llama}" stroke="${P.ojoAmbar}" stroke-width="2" stroke-linejoin="round"/>` : ''));
  // escotilla y comandante
  if (pose === 'escotilla') {
    out += `<path d="M -36 -130 L -60 -150 L -58 -158 L -30 -136 Z" fill="${P.metal}" stroke="${L}" stroke-width="2.5"/>`;
    out += shaded(-24, -168, 44, 40, 14) + rect(-12, -158, 30, 13, 6, 'url(#e-visor)', L, 2) + eye(6, -151, 5, 'e-glow-rojo');
    out += rect(-20, -178, 36, 12, 5, P.dark, L, 2.5) + `<path d="M -6 -178 l 4 -8 l 4 8 Z" fill="url(#j-oro)" stroke="${L}" stroke-width="1.5"/>`;
    out += `<path d="M -40 -180 l 0 -18 M -46 -192 l 6 6 l 6 -6" stroke="${P.llama}" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  } else {
    out += ell(-4, -130, 26, 7, P.metal, L, 2.5);
    out += rect(-14, -146, 26, 14, 6, 'url(#e-visor)', L, 2) + eye(4, -139, 4, 'e-glow-rojo');
    out += rect(-18, -134, 34, 6, 3, P.metal, L, 2);
  }
  if (pose !== 'escotilla' && pose !== 'dispara') out += speedLines(-104, -70, 3, 30);
  return { svg: out, top: pose === 'escotilla' ? -200 : -160 };
}
/** Mortero del tanque: proyectil que cae en arco. */
export function mortero() {
  return { svg: g('rotate(30 0 -18)', ell(0, -18, 20, 12, P.dark, L, 2.5) + rect(-24, -24, 10, 12, 3, P.violeta, L, 2) + ell(10, -18, 8, 7, P.accent, null, 0, 'opacity="0.7"')) +
    `<path d="M -26 -14 Q -44 -6 -58 6" stroke="#8a8fb0" stroke-width="7" fill="none" stroke-linecap="round" opacity="0.45"/>`, top: -40 };
}

// ================================================================== CASTILLO
/** REY GREMLIN (castillo). fase 1: coloso con capa y corona (3 golpes; dispara en abanico y llama refuerzos).
 *  fase 2: pierde la capa, el núcleo se sobrecalienta (2 golpes; salta alto, cae con ondas dobles y hace
 *  caer escombros del techo). frame 0|1. */
export function rey(o = {}) {
  const fase = o.fase || 1, fr = o.frame || 0, st = fr ? 10 : -10, f2 = fase === 2;
  let out = o.noShadow ? '' : shadow(84);
  // capa (fase 1)
  if (!f2) out += `<path d="M -48 -170 L 44 -170 Q 70 -90 80 -14 Q 40 -4 0 -12 Q -40 -4 -82 -14 Q -72 -90 -48 -170 Z" fill="url(#j-capa)" stroke="${L}" stroke-width="3"/>` +
    `<path d="M -60 -120 Q -66 -70 -70 -24" stroke="#d02a5a" stroke-width="3" fill="none" opacity="0.6"/>`;
  for (const [x, s] of [[-30, st], [30, -st]]) out += limb([[x, -66], [x - s * 0.4, -36], [x + s, -10]], 18) + foot(x + s, 0, 40);
  // cuerpo
  out += shaded(-62, -176, 124, 116, 30);
  out += rect(-62, -86, 124, 14, 6, P.violeta, L, 2.5);
  out += hazardBand(-52, -70, 104, 10);
  // grietas (fase 2)
  if (f2) out += `<path d="M -40 -160 l 12 18 l -6 12 l 14 16 M 36 -150 l -10 14 l 8 10" stroke="${P.llama}" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  // núcleo del pecho
  out += circ(0, -124, f2 ? 30 : 22, 'url(#j-nucleo)') + circ(0, -124, f2 ? 13 : 11, f2 ? '#ffffff' : P.accent, L, 2.5);
  // hombreras con picos (y llamas en la fase 2)
  for (const x of [-80, 46]) {
    out += rect(x, -186, 34, 32, 12, P.dark, L, 3) + `<path d="M ${x + 6} -186 l 6 -14 l 6 14 M ${x + 16} -186 l 6 -14 l 6 14" fill="${P.metalHi}" stroke="${L}" stroke-width="2"/>`;
    if (f2) out += flame(x + 17, -186, -30, 20);
  }
  // brazos
  out += limb([[-70, -160], [-88, -118], [-78, -86]], 15) + circ(-78, -82, 12, P.dark, L, 2.5);
  out += limb([[64, -160], [86, -122], [80, -88]], 15, P.metal) + circ(80, -84, 12, P.dark, L, 2.5);
  // cabeza
  out += shaded(-36, -214, 72, 48, 18);
  out += rect(-26, -202, 56, 18, 8, 'url(#e-visor)', L, 2.5);
  out += o.destruido ? eyeX(-6, -193, 6) + eyeX(16, -193, 6) : eye(-6, -193, 6, f2 ? 'e-glow-ambar' : 'e-glow-rojo') + eye(16, -193, 6, f2 ? 'e-glow-ambar' : 'e-glow-rojo');
  // corona de picos (ladeada en la fase 2)
  let crown = 'M -34 -212';
  for (let k = 0; k <= 4; k++) crown += ` L ${-34 + k * 17} ${k % 2 ? -228 : -238} L ${-34 + k * 17 + 8.5} -212`;
  crown += ' L 34 -212 Z';
  out += g(f2 ? 'rotate(-12 0 -212) translate(-4 -4)' : 'translate(0 0)', `<path d="${crown}" fill="url(#j-oro)" stroke="${L}" stroke-width="2.5" stroke-linejoin="round"/>` + circ(0, -222, 4, P.accent, L, 1.5));
  return { svg: out, top: -244 };
}
/** Escombro que cae del techo en la fase 2 del Rey. */
export function escombro() {
  return { svg: `<path d="M -18 -8 L -12 -30 L 8 -34 L 20 -16 L 10 0 Z" fill="#5a5f80" stroke="${L}" stroke-width="2.5" stroke-linejoin="round"/>` +
    `<path d="M -10 -24 L 4 -28" stroke="#9aa2cc" stroke-width="3" stroke-linecap="round"/>` +
    `<line x1="-6" y1="-44" x2="-6" y2="-64" stroke="${L}" stroke-width="3" opacity="0.3"/><line x1="8" y1="-44" x2="8" y2="-60" stroke="${L}" stroke-width="3" opacity="0.3"/>`, top: -66 };
}
