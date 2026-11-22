// NOVA — dibujo del personaje principal (SVG paramétrico).
// Sin dependencias de Node: lo usan generar.mjs (hojas de diseño) y el juego web (sprites).
// Todo es paramétrico: cambia PALETAS, PROPORCIONES o POSES.

// ------------------------------------------------------------------ paletas
export const PALETAS = {
  estandar: {
    nombre: 'Traje estándar',
    suit: '#f4f6ff', shade: '#c3cbef', shellHi: '#ffffff', line: '#1c2350',
    dark: '#27317a', accent: '#ff6b5e', panelBg: '#1c2350',
    visorA: '#33398a', visorB: '#110e33', glow: '#6ff2ff',
  },
  estelar: {
    nombre: 'Traje Flor Estelar',
    suit: '#f2582e', shade: '#c03a1c', shellHi: '#ffb59a', line: '#3b1210',
    dark: '#1f4f58', accent: '#ffd84a', panelBg: '#1f4f58',
    visorA: '#3d2c80', visorB: '#140f33', glow: '#ffe680',
  },
  // Traje de combate (power-up "Traje de combate", antes Cristal Estelar): armadura blanca por placas
  combate: {
    nombre: 'Traje de combate', armor: true,
    suit: '#fbfcff', shade: '#c9cfe8', shellHi: '#ffffff', line: '#1c2350',
    dark: '#4a5272', accent: '#38d6ff', panelBg: '#1c2350', plate: '#e4e8f8',
    visorA: '#33398a', visorB: '#110e33', glow: '#7ff6ff',
  },
  // Traje de combate negro metálico reflejante (al tener al robot compañero)
  combateNegro: {
    nombre: 'Traje de combate negro', armor: true, reflect: true,
    suit: '#4a5070', shade: '#1a1d30', shellHi: '#c8d0f0', line: '#05060f',
    dark: '#0e1020', accent: '#45e6ff', panelBg: '#05060f', plate: '#2a2e48',
    visorA: '#2a3a8a', visorB: '#080a20', glow: '#7ff6ff',
  },
};
const NOMBRES_COLOR = { suit: 'Traje', shade: 'Sombra', line: 'Línea', dark: 'Botas / guantes', accent: 'Acento', visorA: 'Visor', glow: 'Luces' };

// ------------------------------------------------------------------ proporciones
// R = radio del casco. Todas las medidas en unidades de dibujo (no píxeles del juego).
/** Altura del sprite en el juego, en píxeles (1 tile = 32 px). */
export const ALTURA_JUEGO = { pequena: 40, potenciada: 64 };

export const PROPORCIONES = {
  potenciada: { R: 42, torsoH: 74, torsoW: 60, sideW: 46, thigh: 24, shin: 24, arm: 46, panel: 1, shaft: 9 },
  pequena:    { R: 40, torsoH: 52, torsoW: 52, sideW: 42, thigh: 14, shin: 13, arm: 30, panel: 0.6, shaft: 4 },
};

// ------------------------------------------------------------------ utilidades SVG
const f = n => +(+n).toFixed(2);
const strokeAttr = (s, w) => (s ? ` stroke="${s}" stroke-width="${w}" stroke-linejoin="round"` : '');
const rect = (x, y, w, h, r, fill, stroke, sw = 3, extra = '') =>
  `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="${f(r)}" fill="${fill}"${strokeAttr(stroke, sw)} ${extra}/>`;
const circ = (cx, cy, r, fill, stroke, sw = 3, extra = '') =>
  `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}" fill="${fill}"${strokeAttr(stroke, sw)} ${extra}/>`;
const ell = (cx, cy, rx, ry, fill, stroke, sw = 3, extra = '') =>
  `<ellipse cx="${f(cx)}" cy="${f(cy)}" rx="${f(rx)}" ry="${f(ry)}" fill="${fill}"${strokeAttr(stroke, sw)} ${extra}/>`;
const g = (tr, inner) => `<g transform="${tr}">${inner}</g>`;
const text = (x, y, s, size = 18, fill = '#1c2350', extra = '') =>
  `<text x="${f(x)}" y="${f(y)}" font-size="${size}" fill="${fill}" ${extra}>${s}</text>`;
const rad = d => (d * Math.PI) / 180;

function starPath(cx, cy, R, r, n = 4) {
  let d = '';
  for (let i = 0; i < n * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / n, rr = i % 2 ? r : R;
    d += `${i ? 'L' : 'M'}${f(cx + Math.cos(a) * rr)} ${f(cy + Math.sin(a) * rr)} `;
  }
  return d + 'Z';
}

/** Rectángulo con sombreado de dibujo animado: sombra a la izquierda, luz a la derecha. */
function shaded(x, y, w, h, r, p, flip = false) {
  const lit = flip ? rect(x + 1.5, y + 1.5, w * 0.75 - 1.5, h - 5, r * 0.85, p.suit)
                   : rect(x + w * 0.25, y + 1.5, w * 0.75 - 1.5, h - 5, r * 0.85, p.suit);
  return rect(x, y, w, h, r, p.shade) + lit + rect(x, y, w, h, r, 'none', p.line);
}

function defs() {
  let d = '';
  for (const [id, p] of Object.entries(PALETAS)) {
    d += `<radialGradient id="shell-${id}" cx="0.35" cy="0.3" r="0.85">
      <stop offset="0" stop-color="${p.shellHi}"/><stop offset="0.6" stop-color="${p.suit}"/><stop offset="1" stop-color="${p.shade}"/></radialGradient>
    <linearGradient id="visor-${id}" x1="0" y1="0" x2="0.35" y2="1">
      <stop offset="0" stop-color="${p.visorA}"/><stop offset="1" stop-color="${p.visorB}"/></linearGradient>
    <radialGradient id="glow-${id}"><stop offset="0" stop-color="#ffffff"/><stop offset="0.45" stop-color="${p.glow}"/><stop offset="1" stop-color="${p.glow}" stop-opacity="0.15"/></radialGradient>
    <linearGradient id="nebula-${id}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${p.visorB}"/><stop offset="0.45" stop-color="${p.visorA}"/><stop offset="1" stop-color="#1a0f3d"/></linearGradient>`;
  }
  const blob = (name, col, a) => `<radialGradient id="neb-${name}"><stop offset="0" stop-color="${col}" stop-opacity="${a}"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></radialGradient>`;
  d += blob('rosa', '#ff5fd0', 0.6) + blob('cian', '#4fe8ff', 0.55) + blob('violeta', '#9a5bff', 0.6);
  return `<defs>${d}</defs>`;
}

// ------------------------------------------------------------------ partes
let clipN = 0;
/**
 * Visor tipo banda: franja horizontal redondeada con reflejo de nebulosa.
 * (cx, cy) = centro, w × h = tamaño. El reflejo se recorta a la forma de la banda.
 */
function visorBand(p, id, cx, cy, w, h, R) {
  const cid = `vc${++clipN}`;
  const r = h / 2;
  let o = rect(cx - w / 2 - 4, cy - h / 2 - 4, w + 8, h + 8, r + 4, p.shade, p.line, 3);
  o += `<clipPath id="${cid}">${rect(cx - w / 2, cy - h / 2, w, h, r, '#000')}</clipPath>`;
  let inner = rect(cx - w / 2, cy - h / 2, w, h, r, `url(#nebula-${id})`);
  inner += ell(cx - w * 0.22, cy + h * 0.15, w * 0.32, h * 0.55, 'url(#neb-rosa)');
  inner += ell(cx + w * 0.25, cy - h * 0.2, w * 0.3, h * 0.5, 'url(#neb-cian)');
  inner += ell(cx + w * 0.05, cy + h * 0.35, w * 0.25, h * 0.3, 'url(#neb-violeta)');
  const stars = [[-0.3, -0.15, 1.3], [0.05, -0.28, 0.9], [0.32, 0.1, 1.4], [-0.08, 0.22, 1], [0.4, -0.25, 0.8], [-0.4, 0.12, 0.8], [0.18, 0.28, 0.7]];
  inner += stars.map(([dx, dy, rr]) => circ(cx + dx * w, cy + dy * h * 1.6, rr * R / 42, '#ffffff', null, 0, 'opacity="0.85"')).join('');
  inner += `<path d="${starPath(cx + w * 0.22, cy - h * 0.05, R * 0.08, R * 0.022)}" fill="#ffffff" opacity="0.95"/>`;
  // brillo del cristal
  inner += `<path d="M ${f(cx - w * 0.4)} ${f(cy - h * 0.02)} Q ${f(cx - w * 0.36)} ${f(cy - h * 0.34)} ${f(cx - w * 0.12)} ${f(cy - h * 0.36)}" stroke="#ffffff" stroke-width="${f(R * 0.085)}" stroke-linecap="round" fill="none" opacity="0.8"/>`;
  inner += circ(cx + w * 0.38, cy + h * 0.22, R * 0.05, '#ffffff', null, 0, 'opacity="0.6"');
  o += `<g clip-path="url(#${cid})">${inner}</g>`;
  o += rect(cx - w / 2, cy - h / 2, w, h, r, 'none', p.line, 2.5);
  return o;
}


function helmetFront(p, id, R, hy, turn = 0, back = false) {
  let o = '';
  const vx = turn * R * 0.5;
  const pod = (x) => circ(x, hy + 4, R * 0.2, p.shade, p.line) + circ(x, hy + 4, R * 0.11, `url(#glow-${id})`, p.line, 1.5);
  // comunicadores laterales ("orejas") detrás del casco
  if (back || turn < 0.2) o += pod(R * 0.97);
  o += pod(-R * 0.97 + turn * R * 0.12);
  // aleta superior (detrás del casco)
  o = rect(-R * 0.2 + vx * 0.4, hy - R - R * 0.22, R * 0.4, R * 0.5, R * 0.14, p.shade, p.line) + o;
  o += circ(0, hy, R, `url(#shell-${id})`, p.line, 3.5);
  if (back) {
    // nuca del casco: costura y respiradero
    o += `<path d="M ${f(-R * 0.75)} ${f(hy - R * 0.2)} Q 0 ${f(hy - R * 0.55)} ${f(R * 0.75)} ${f(hy - R * 0.2)}" fill="none" stroke="${p.shade}" stroke-width="3"/>`;
    o += rect(-R * 0.32, hy + R * 0.22, R * 0.64, R * 0.22, 6, p.shade, p.line, 2.5);
    for (let i = 0; i < 3; i++) o += rect(-R * 0.22 + i * R * 0.17, hy + R * 0.27, R * 0.08, R * 0.12, 2, p.line);
    return o;
  }
  const sx = 1 - turn * 0.32;
  o += visorBand(p, id, vx, hy + R * 0.08, R * 1.6 * sx, R * 0.66, R);
  // luces de la frente
  o += circ(-R * 0.2 + vx * 0.5, hy - R * 0.55, R * 0.065, p.accent, p.line, 1.5);
  o += circ(R * 0.2 + vx * 0.5, hy - R * 0.55, R * 0.065, p.glow, p.line, 1.5);
  return o;
}

function helmetSide(p, id, R) {
  let o = '';
  o += rect(-R * 0.46, -R - R * 0.2, R * 0.4, R * 0.5, R * 0.14, p.shade, p.line);
  o += circ(0, 0, R, `url(#shell-${id})`, p.line, 3.5);
  // la banda del visor envuelve el frente del casco
  o += visorBand(p, id, R * 0.55, R * 0.08, R * 0.8, R * 0.64, R);
  // comunicador lateral (la "oreja")
  o += circ(-R * 0.14, 6, R * 0.27, p.shade, p.line, 3);
  o += circ(-R * 0.14, 6, R * 0.19, 'none', p.accent, 2.5);
  o += circ(-R * 0.14, 6, R * 0.12, `url(#glow-${id})`, p.line, 1.5);
  o += circ(R * 0.42, -R * 0.55, R * 0.065, p.glow, p.line, 1.5);
  if (p.armor) {
    // placa de la mandíbula bajo el visor, cresta sobre el casco y reflejo (negro)
    o += rect(R * 0.12, R * 0.44, R * 0.84, R * 0.32, R * 0.14, p.plate, p.line, 2.5);
    o += `<path d="M ${f(-R * 0.55)} ${f(-R * 0.82)} Q ${f(R * 0.1)} ${f(-R * 1.18)} ${f(R * 0.72)} ${f(-R * 0.66)}" stroke="${p.accent}" stroke-width="${f(R * 0.09)}" fill="none" stroke-linecap="round"/>`;
    if (p.reflect) o += streak(-R * 0.75, -R * 0.75, R * 0.8, R * 0.8);
  }
  return o;
}

/** Bota de frente: caña recta, se ensancha hacia la puntera, suela gruesa y correa de acento. */
function bootFront(p, lx, h) {
  const top = -h, w0 = 11, w1 = 16;
  let o = `<path d="M ${f(lx - w0)} ${f(top)} L ${f(lx + w0)} ${f(top)} L ${f(lx + w0 + 1)} ${f(top + h * 0.5)} ` +
    `Q ${f(lx + w1)} ${f(top + h * 0.58)} ${f(lx + w1)} ${f(-7)} L ${f(lx + w1)} 0 L ${f(lx - w1)} 0 L ${f(lx - w1)} ${f(-7)} ` +
    `Q ${f(lx - w1)} ${f(top + h * 0.58)} ${f(lx - w0 - 1)} ${f(top + h * 0.5)} Z" fill="${p.dark}" stroke="${p.line}" stroke-width="3" stroke-linejoin="round"/>`;
  o += rect(lx - w0 - 1.5, top - 1, (w0 + 1.5) * 2, 6, 2.5, p.dark, p.line, 2.5);            // borde superior de la caña
  o += rect(lx - w0 - 1, top + h * 0.42, (w0 + 1) * 2, 5.5, 1.5, p.accent, p.line, 1.5);     // correa
  o += rect(lx - w1, -6, w1 * 2, 6, 2.5, p.line);                                             // suela
  o += rect(lx - w0 + 3, top + 7, 3.5, h * 0.3, 1.5, '#ffffff', null, 0, 'opacity="0.28"');   // brillo
  return o;
}

/** Bota de perfil (origen = tobillo): caña, empeine, puntera redondeada, talón y suela. */
function bootSide(p, bootH, shaft, back) {
  const top = -4 - shaft, bot = bootH - 2;
  const fill = back ? p.line : p.dark;
  let o = `<path d="M -10 ${f(top)} L 8 ${f(top)} L 9 ${f(1)} Q 12 3 18 4 Q 24 6 24 ${f(bot - 5)} L 24 ${f(bot)} L -12 ${f(bot)} L -12 ${f(bot - 8)} ` +
    `Q -12 ${f(top + 8)} -10 ${f(top)} Z" fill="${fill}" stroke="${p.line}" stroke-width="3" stroke-linejoin="round"/>`;
  o += rect(-11.5, top - 1, 21, 6, 2.5, fill, p.line, 2.5);
  o += rect(-11, top + (shaft + 4) * 0.55, 21, 5, 1.5, p.accent, p.line, 1.5);
  o += rect(-12, bot - 5, 36, 5.5, 2.5, p.line);
  if (!back) {
    o += `<path d="M 11 5 Q 20 6 21 ${f(bot - 7)}" stroke="#ffffff" stroke-width="2.5" fill="none" stroke-linecap="round" opacity="0.3"/>`;
    o += rect(-6, top + 6, 3.5, shaft + 2, 1.5, '#ffffff', null, 0, 'opacity="0.28"');
  }
  return o;
}

function glove(p, x, y, r = 10, back = false) {
  return circ(x, y, r, back ? p.line : p.dark, p.line) + circ(x - r * 0.35, y - r * 0.35, r * 0.25, '#ffffff', null, 0, 'opacity="0.3"');
}

function chestPanel(p, x, y, s) {
  const w = 30 * s.panel, h = 22 * s.panel, k = 7 * s.panel;
  let o = rect(x - w / 2, y, w, h, 5 * s.panel, p.panelBg, p.accent, 3);
  const cols = [p.glow, p.accent, '#ffffff', '#ffd84a'];
  cols.forEach((c, i) => { o += rect(x - w / 2 + 4 * s.panel + (i % 2) * (k + 4 * s.panel), y + 4 * s.panel + Math.floor(i / 2) * (k + 1 * s.panel), k, k * 0.9, 1.5, c); });
  return o;
}

// ------------------------------------------------------------------ armadura (trajes de combate)
/** Núcleo de energía del pecho: anillo oscuro y luz cian brillante. */
function arcReactor(p, id, x, y, r) {
  return circ(x, y, r + 2.5, p.dark, p.line, 2.5) + circ(x, y, r, `url(#glow-${id})`, p.line, 1.5) +
    circ(x, y, r * 0.38, '#ffffff', null, 0, 'opacity="0.9"');
}
/** Reflejo en diagonal (traje negro metálico). */
function streak(x, y, w, h) {
  return `<path d="M ${f(x)} ${f(y + h)} L ${f(x + w * 0.35)} ${f(y)} L ${f(x + w * 0.55)} ${f(y)} L ${f(x + w * 0.2)} ${f(y + h)} Z" fill="#ffffff" opacity="0.32"/>`;
}
/** Placa del hombro. */
function pauldron(p, w = 12, h = 10) {
  return ell(0, 1, w, h, p.plate, p.line, 2.5) + `<path d="M ${f(-w * 0.75)} ${f(h * 0.35)} Q 0 ${f(h * 0.95)} ${f(w * 0.75)} ${f(h * 0.35)}" stroke="${p.accent}" stroke-width="2" fill="none"/>` +
    (p.reflect ? streak(-w * 0.6, -h * 0.6, w, h * 1.1) : ell(-w * 0.3, -h * 0.35, w * 0.35, h * 0.22, '#ffffff', null, 0, 'opacity="0.6"'));
}
/** Guantelete del antebrazo con línea de energía. */
function gauntlet(p, y, w = 19, h = 13) {
  return rect(-w / 2, y, w, h, 4, p.dark, p.line, 2) + rect(-w / 2 + 3.5, y + h * 0.42, w - 7, 2.5, 1, p.accent);
}
function kneeCap(p) { return circ(0, 0, 8.5, p.plate, p.line, 2.5) + circ(-2, -2.5, 2.4, '#ffffff', null, 0, 'opacity="0.55"'); }

// ------------------------------------------------------------------ vista frontal / 3-4 / espalda
export function front(id, s, o = {}) {
  const p = PALETAS[id];
  const turn = o.turn || 0, back = !!o.back;
  const bootH = 18, legL = s.thigh + s.shin;
  const hipY = -(bootH + legL) + 6;
  const tTop = hipY - s.torsoH + 14;
  const tw = s.torsoW, R = s.R, hy = tTop - R * 0.8;
  const cx = turn * 12;
  const armL = o.armL ?? 12, armR = o.armR ?? 12;
  let out = o.noShadow ? '' : ell(0, 2, tw * 0.78, 7, '#1c2350', null, 0, 'opacity="0.15"');

  // mochila asomando por detrás (no en la espalda: allí se dibuja encima)
  if (!back) out += rect(-tw / 2 - 13 - turn * 34, tTop + 4, tw + 26 - turn * 10, s.torsoH - 14, 13, p.shade, p.line);

  // piernas y botas
  for (const sx of [-1, 1]) {
    const lx = sx * tw * 0.2 + cx;
    out += shaded(lx - 10, hipY - 6, 20, legL + 8, 9, p);
    if (p.armor) {
      out += rect(lx - 7, hipY, 14, s.thigh * 0.6, 5, p.plate, p.line, 2);
      out += g(`translate(${f(lx)} ${f(hipY + s.thigh + 2)})`, kneeCap(p));
    } else out += rect(lx - 10, hipY + legL * 0.42, 20, 5, 2, p.accent, p.line, 2);
    out += bootFront(p, lx, bootH + s.shaft);
  }

  // torso
  out += shaded(-tw / 2 + cx, tTop, tw, s.torsoH, 20, p, back);
  out += rect(-tw / 2 + cx + 1.5, hipY - 12, tw - 3, 8, 2, p.dark);
  if (back) {
    // mochila propulsora: más ancha que el torso, con marco oscuro para que se lea como pieza aparte
    const bw = tw + 24, bh = s.torsoH + 8, by = tTop - 8;
    out += rect(-bw / 2 - 3, by - 3, bw + 6, bh + 6, 16, p.dark, p.line);
    out += rect(-bw / 2 + 4, by + 4, bw - 8, bh - 8, 12, p.shade);
    out += rect(-bw / 2 + 4 + (bw - 8) * 0.3, by + 5, (bw - 8) * 0.68, bh - 11, 11, p.suit);
    out += rect(-bw / 2 + 4, by + 4, bw - 8, bh - 8, 12, 'none', p.line, 2);
    for (let i = 0; i < 3; i++) out += rect(-bw * 0.28, by + 14 + i * bh * 0.13, bw * 0.56, bh * 0.06, 3, p.line);
    out += rect(-bw * 0.2, by + bh * 0.58, bw * 0.4, bh * 0.16, 4, p.accent, p.line, 2);
    out += circ(-bw * 0.3, by + bh * 0.82, 4.5, p.glow, p.line, 1.5) + circ(bw * 0.3, by + bh * 0.82, 4.5, p.accent, p.line, 1.5);
    // toberas
    out += rect(-bw * 0.34, by + bh + 1, bw * 0.22, 10, 3, p.dark, p.line, 2) + rect(bw * 0.12, by + bh + 1, bw * 0.22, 10, 3, p.dark, p.line, 2);
  } else if (p.armor) {
    // placas abdominales, peto y núcleo de energía
    const pc = cx + turn * 10;
    out += `<path d="M ${f(pc - tw * 0.38)} ${f(tTop + 8)} L ${f(pc + tw * 0.38)} ${f(tTop + 8)} L ${f(pc + tw * 0.3)} ${f(tTop + s.torsoH * 0.52)} L ${f(pc)} ${f(tTop + s.torsoH * 0.6)} L ${f(pc - tw * 0.3)} ${f(tTop + s.torsoH * 0.52)} Z" fill="${p.plate}" stroke="${p.line}" stroke-width="2.5" stroke-linejoin="round"/>`;
    for (let i = 0; i < 2; i++) out += rect(pc - tw * 0.22, tTop + s.torsoH * (0.66 + i * 0.1), tw * 0.44, 4, 2, p.shade, p.line, 1.5);
    out += arcReactor(p, id, pc, tTop + s.torsoH * 0.3, 7 * s.panel + 2);
    if (p.reflect) out += streak(pc - tw * 0.3, tTop + 10, tw * 0.5, s.torsoH * 0.4);
  } else {
    out += rect(cx - 5, hipY - 13, 10, 10, 2, p.accent, p.line, 2);
    out += chestPanel(p, cx + turn * 20, tTop + R * 0.2 + 2, s);
    out += `<path d="${starPath(-tw / 2 + cx + 12, tTop + R * 0.2 + 6, 5, 2, 5)}" fill="${p.accent}" stroke="${p.line}" stroke-width="1.2"/>`;
  }

  // brazos
  const arm = (sx, ang) => g(`translate(${f(sx * (tw / 2 - 3) + cx)} ${f(tTop + 14)}) rotate(${f(-sx * ang)})`,
    shaded(-8, -4, 16, s.arm + 4, 8, p, sx > 0) +
    (p.armor ? gauntlet(p, s.arm - 16) + pauldron(p) :
      rect(-8, s.arm - 14, 16, 4.5, 2, p.accent, p.line, 2) + rect(-9.5, s.arm - 7, 19, 7, 3, p.accent, p.line, 2)) +
    glove(p, 0, s.arm + 4));
  if (turn > 0) out = arm(1, armR) + out; // brazo lejano, detrás del cuerpo
  out += arm(-1, armL);
  if (!(turn > 0)) out += arm(1, armR);

  out += ell(cx, tTop + 3, R * 0.5, 7, p.shade, p.line, 2.5);
  out += helmetFront(p, id, R, hy, turn, back);
  if (p.armor && !back) {
    // placa de la mandíbula bajo el visor y cresta central
    const vx = turn * R * 0.5;
    out += rect(vx - R * 0.5, hy + R * 0.48, R, R * 0.3, R * 0.14, p.plate, p.line, 2.5);
    out += rect(vx - R * 0.08, hy - R * 0.98, R * 0.16, R * 0.5, R * 0.08, p.accent, p.line, 1.5);
  }
  return { svg: out, top: hy - R * 1.22, helmetTop: hy - R, hy, tTop, hipY, R, tw };
}

// ------------------------------------------------------------------ vista de perfil con poses
export const POSES = {
  reposo:    { lean: 0, armF: 6, armB: -6, legF: [4, 0], legB: [-4, 0] },
  reposo2:   { lean: 2, armF: 10, armB: -2, legF: [6, 6], legB: [-2, 6], tilt: 3 },
  caminar1:  { legF: [25, 10], legB: [-20, 22], armF: -22, armB: 22 },
  caminar2:  { legF: [2, 32], legB: [6, 0], armF: 0, armB: 0, bob: -2 },
  caminar3:  { legF: [-20, 22], legB: [25, 10], armF: 22, armB: -22 },
  caminar4:  { legF: [6, 0], legB: [2, 32], armF: 0, armB: 0, bob: -2 },
  // ciclo de correr en 6 frames: contacto, apoyo, impulso (×2 piernas)
  correr1:   { lean: 12, legF: [50, 25], legB: [-35, 50], armF: -45, armB: 50, bob: -2 },
  correr2:   { lean: 12, legF: [28, 45], legB: [-8, 85], armF: -22, armB: 28 },
  correr3:   { lean: 12, legF: [2, 18], legB: [28, 100], armF: 5, armB: -5, bob: -7 },
  correr4:   { lean: 12, legF: [-35, 50], legB: [50, 25], armF: 50, armB: -45, bob: -2 },
  correr5:   { lean: 12, legF: [-8, 85], legB: [28, 45], armF: 28, armB: -22 },
  correr6:   { lean: 12, legF: [28, 100], legB: [2, 18], armF: -5, armB: 5, bob: -7 },
  despegue:  { lean: 8, legF: [38, 75], legB: [22, 62], armF: -45, armB: -60, tilt: 4 },
  salto:     { lean: -4, legF: [55, 85], legB: [12, 40], armF: 100, armB: -35, bob: -26, tilt: -6 },
  caida:     { lean: 4, legF: [22, 30], legB: [-10, 25], armF: 105, armB: 125, bob: -14, tilt: 4 },
  aterrizaje:{ lean: 12, legF: [48, 95], legB: [32, 85], armF: 45, armB: 65, tilt: 6 },
  derrape:   { lean: -16, legF: [42, 0], legB: [-8, 35], armF: -60, armB: -80, tilt: -8 },
  agachada:  { lean: 22, legF: [75, 130], legB: [68, 125], armF: 30, armB: 20, tilt: 8 },
  dano:      { lean: -22, legF: [25, 20], legB: [-12, 35], armF: 75, armB: 110, bob: -8, tilt: -18 },
  victoria:  { lean: -4, legF: [20, 15], legB: [-8, 0], armF: 112, armB: -10, tilt: -8 },
  disparo:   { lean: 2, legF: [10, 0], legB: [-10, 5], armF: 88, armB: -10 },
};
export const POSE_NOMBRES = {
  reposo: 'Reposo 1', reposo2: 'Reposo 2 (respira)', caminar1: 'Caminar 1', caminar2: 'Caminar 2', caminar3: 'Caminar 3', caminar4: 'Caminar 4',
  correr1: 'Correr 1', correr2: 'Correr 2', correr3: 'Correr 3', correr4: 'Correr 4', correr5: 'Correr 5', correr6: 'Correr 6',
  despegue: 'Despegue', salto: 'Salto', caida: 'Caída', aterrizaje: 'Aterrizaje',
  derrape: 'Derrape', agachada: 'Agachada', dano: 'Daño', victoria: 'Victoria', disparo: 'Disparo (plasma)',
};

/**
 * Vista de perfil. Opciones (para el juego): noShadow = sin sombra en el suelo;
 * noBob = sin desplazamiento vertical (en el juego la física ya mueve el cuerpo).
 */
export function side(id, s, poseName = 'reposo', o = {}) {
  const p = PALETAS[id];
  const P = { lean: 0, bob: 0, tilt: 0, armF: 6, armB: -6, legF: [4, 0], legB: [-4, 0], ...POSES[poseName] };
  const bootH = 16, R = s.R, tw = s.sideW;
  const legH = ([t, k]) => s.thigh * Math.cos(rad(t)) + s.shin * Math.cos(rad(t - k));
  const hipY = -(bootH - 2 + Math.max(legH(P.legF), legH(P.legB))) + (o.noBob ? 0 : P.bob);
  const tTop = hipY - s.torsoH + 14, hy = tTop - R * 0.8;

  const boot = (back) => bootSide(p, bootH, s.shaft, back);
  const leg = ([t, k], back) => {
    const fill = back ? p.shade : p.suit;
    const thighPlate = p.armor ? rect(-6.5, 0, 13, s.thigh * 0.62, 5, back ? p.shade : p.plate, p.line, 2) : '';
    const shinBand = p.armor ? rect(-6, s.shin * 0.3, 12, 2.5, 1, p.accent) : rect(-9, -3, 18, 4.5, 2, p.accent, p.line, 2);
    return g(`translate(${back ? -4 : 2} ${f(hipY)}) rotate(${f(-t)})`,
      rect(-9, -6, 18, s.thigh + 10, 8, fill, p.line) + thighPlate +
      g(`translate(0 ${s.thigh}) rotate(${f(k)})`,
        rect(-9, -4, 18, s.shin + 6, 8, fill, p.line) + shinBand + (p.armor && !back ? kneeCap(p) : '') +
        g(`translate(0 ${s.shin}) rotate(${f(t - k)})`, boot(back))));
  };
  const arm = (a, back) => g(`translate(${f(tw * 0.08)} ${f(tTop + 14)}) rotate(${f(-a)})`,
    rect(-8, -4, 16, s.arm + 4, 8, back ? p.shade : p.suit, p.line) +
    (p.armor ? gauntlet(p, s.arm - 16) + (back ? '' : pauldron(p)) :
      rect(-8, s.arm - 14, 16, 4.5, 2, p.accent, p.line, 2) + rect(-9.5, s.arm - 7, 19, 7, 3, p.accent, p.line, 2)) +
    glove(p, 0, s.arm + 4, 10, back));

  const airborne = P.bob < -6;
  let out = o.noShadow ? '' : ell(0, 2, 38 * (airborne ? 0.6 : 1), 6, '#1c2350', null, 0, 'opacity="0.15"');
  out += leg(P.legB, true);
  out += leg(P.legF, false);
  let up = arm(P.armB, true);
  // mochila
  const bh = s.torsoH - 6, bx = -tw / 2 - 24;
  up += rect(bx, tTop + 2, 33, bh, 9, p.shade, p.line);
  up += rect(bx + 3, tTop + 5, 9, bh - 6, 4, p.suit);
  for (let i = 0; i < 3; i++) up += rect(bx + 16, tTop + 12 + i * bh * 0.17, 5, bh * 0.1, 1.5, p.line);
  up += circ(bx + 27, tTop + 9, 3.4, p.accent, p.line, 1.5);
  up += rect(bx + 3, tTop + 2 + bh - 2, 17, 9, 3, p.dark, p.line, 2);
  if (['salto', 'despegue'].includes(poseName)) up += `<path d="M ${f(bx + 5)} ${f(tTop + bh + 9)} q 6 ${poseName === 'salto' ? 26 : 14} 12 0 z" fill="${p.glow}" stroke="${p.accent}" stroke-width="2" opacity="0.9"/>`;
  // torso
  up += shaded(-tw / 2, tTop, tw, s.torsoH, 18, p);
  up += rect(-tw / 2 + 1.5, hipY - 12, tw - 3, 8, 2, p.dark);
  if (p.armor) {
    // peto en el frente, placas abdominales y núcleo de energía
    up += `<path d="M ${f(-tw * 0.05)} ${f(tTop + 6)} L ${f(tw / 2 + 1)} ${f(tTop + 6)} L ${f(tw / 2 + 1)} ${f(tTop + s.torsoH * 0.55)} L ${f(tw * 0.05)} ${f(tTop + s.torsoH * 0.5)} Z" fill="${p.plate}" stroke="${p.line}" stroke-width="2.5" stroke-linejoin="round"/>`;
    for (let i = 0; i < 2; i++) up += rect(-tw * 0.1, tTop + s.torsoH * (0.62 + i * 0.1), tw * 0.56, 4, 2, p.shade, p.line, 1.5);
    up += arcReactor(p, id, tw / 2 - 8, tTop + s.torsoH * 0.28, 6 * s.panel + 1.5);
    if (p.reflect) up += streak(-tw * 0.35, tTop + 8, tw * 0.55, s.torsoH * 0.45);
  } else {
    up += rect(tw / 2 - 11, tTop + R * 0.2 + 2, 9, 22 * s.panel, 3, p.panelBg, p.accent, 2.5);
  }
  up += ell(2, tTop + 3, tw * 0.5, 6, p.shade, p.line, 2.5);
  up += g(`translate(4 ${f(hy)}) rotate(${f(P.tilt)})`, helmetSide(p, id, R));
  up += arm(P.armF, false);
  out += g(`rotate(${f(P.lean)} 0 ${f(hipY)})`, up);
  return { svg: out, top: hy - R * 1.22, helmetTop: hy - R, hy, tTop, hipY };
}

/**
 * Documento SVG de un solo frame, listo para rasterizar: los pies quedan en el borde inferior,
 * centrado horizontalmente, escalado para que la altura de referencia mida `targetH` px.
 */
export function frameSVG(fig, W, H, scale) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${defs()}` +
    `<g transform="translate(${f(W / 2)} ${f(H - 0.5)}) scale(${f(scale)})">${fig.svg}</g></svg>`;
}

export { f, rect, circ, ell, g, text, rad, starPath, defs, NOMBRES_COLOR };
