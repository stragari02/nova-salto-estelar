// Mercenarios del Imperio Gremlin: EXTRATERRESTRES VERDES y REPTILOIDES — dibujo paramétrico en SVG.
// Propuesta (backlog P2-12). Mismas convenciones que enemigos-arte.mjs: suelo en y = 0, centrado en x = 0,
// mirando a la DERECHA. Son seres vivos (no robots), pero llevan piezas de armadura de la facción
// (metal oscuro, violeta y luces rojo-magenta) para que se lean como enemigos del Imperio.
import { f, rect, circ, ell, g, starPath } from '../personajePrincipal/nova-arte.mjs';
import { PALETA as P } from './enemigos-arte.mjs';

/** Paletas de los dos grupos de mercenarios. */
export const VERDE = {
  piel: '#6cff5a', pielMid: '#3cd04a', pielSombra: '#1f8a3a', pielOscura: '#0f4a24',
  ojo: '#0a0f1e', brillo: '#d8ffd0', rayo: '#7dff6a',
};
export const REPTIL = {
  escama: '#3fae5c', escamaMid: '#2a8448', escamaSombra: '#175a32', escamaOscura: '#0c3a20',
  vientre: '#e8dc98', vientreSombra: '#b8a868', ojo: '#ffd21f', garra: '#f4f0e0', lengua: '#ff5a8a',
};

const LINE = P.line;
let uid = 0;
const nid = (p) => `${p}${++uid}`;

export function defsMercenarios() {
  return `<defs>
    <radialGradient id="m-verde" cx="0.35" cy="0.3" r="0.9"><stop offset="0" stop-color="${VERDE.brillo}"/><stop offset="0.25" stop-color="${VERDE.piel}"/><stop offset="0.75" stop-color="${VERDE.pielMid}"/><stop offset="1" stop-color="${VERDE.pielSombra}"/></radialGradient>
    <radialGradient id="m-gel" cx="0.35" cy="0.3" r="0.9"><stop offset="0" stop-color="#e8ffe0" stop-opacity="0.95"/><stop offset="0.4" stop-color="${VERDE.piel}" stop-opacity="0.75"/><stop offset="1" stop-color="${VERDE.pielSombra}" stop-opacity="0.85"/></radialGradient>
    <radialGradient id="m-escama" cx="0.35" cy="0.3" r="0.9"><stop offset="0" stop-color="#8ee08a"/><stop offset="0.35" stop-color="${REPTIL.escama}"/><stop offset="1" stop-color="${REPTIL.escamaSombra}"/></radialGradient>
    <radialGradient id="m-cerebro" cx="0.4" cy="0.3" r="0.9"><stop offset="0" stop-color="#ffd8f0"/><stop offset="0.5" stop-color="#ff9ad0"/><stop offset="1" stop-color="#c0508a"/></radialGradient>
    <radialGradient id="m-metal" cx="0.38" cy="0.3" r="0.85"><stop offset="0" stop-color="${P.metalHi}"/><stop offset="0.55" stop-color="${P.metal}"/><stop offset="1" stop-color="${P.metalShade}"/></radialGradient>
    <radialGradient id="m-rayo"><stop offset="0" stop-color="#ffffff"/><stop offset="0.4" stop-color="${VERDE.rayo}"/><stop offset="1" stop-color="${VERDE.rayo}" stop-opacity="0"/></radialGradient>
  </defs>`;
}

// ------------------------------------------------------------------ piezas comunes
const shadow = (w) => ell(0, 2, w, 5, LINE, null, 0, 'opacity="0.15"');
/** Ojo de alienígena: almendra negra grande, inclinada, con brillo. */
function alienEye(cx, cy, rx, ry, ang = -18) {
  return g(`translate(${f(cx)} ${f(cy)}) rotate(${f(ang)})`,
    ell(0, 0, rx, ry, VERDE.ojo, LINE, 2) +
    ell(-rx * 0.3, -ry * 0.35, rx * 0.32, ry * 0.22, '#ffffff', null, 0, 'opacity="0.85"') +
    circ(rx * 0.35, ry * 0.3, Math.min(rx, ry) * 0.14, '#8affc0', null, 0, 'opacity="0.7"'));
}
/** Ojo de reptil: amarillo con pupila vertical. */
function slitEye(cx, cy, r, closed = false) {
  if (closed) return `<path d="M ${f(cx - r)} ${f(cy)} Q ${f(cx)} ${f(cy + r * 0.6)} ${f(cx + r)} ${f(cy)}" stroke="${LINE}" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;
  return circ(cx, cy, r, REPTIL.ojo, LINE, 2) + ell(cx + r * 0.15, cy, r * 0.22, r * 0.8, LINE) + circ(cx - r * 0.35, cy - r * 0.4, r * 0.22, '#ffffff', null, 0, 'opacity="0.9"');
}
const xEyes = (cx, cy, r) => `<path d="M ${f(cx - r)} ${f(cy - r)} L ${f(cx + r)} ${f(cy + r)} M ${f(cx + r)} ${f(cy - r)} L ${f(cx - r)} ${f(cy + r)}" stroke="${P.ojoRojo}" stroke-width="${f(r * 0.5)}" stroke-linecap="round"/>`;
function stars(cx, cy, n = 3, R = 26) {
  let o = '';
  for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (i - (n - 1) / 2) * 0.8; o += `<path d="${starPath(cx + Math.cos(a) * R, cy + Math.sin(a) * R, 7, 2.5, 4)}" fill="${P.llama}" stroke="${LINE}" stroke-width="1.2"/>`; }
  return o;
}
/** Hombrera / pieza de armadura de la facción. */
const armor = (x, y, w, h, r = 8) => rect(x, y, w, h, r, 'url(#m-metal)', LINE, 2.5) + rect(x + 3, y + h - 6, w - 6, 3, 1.5, P.accent, null, 0, 'opacity="0.9"');
/** Extremidad (línea gruesa con contorno). */
function limb(d, col, w = 9) {
  return `<path d="${d}" stroke="${LINE}" stroke-width="${w + 4}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="${d}" stroke="${col}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
}
/** Escamas: pequeñas medias lunas en una zona. */
function scales(x0, y0, w, h, col = REPTIL.escamaSombra) {
  let o = '';
  for (let y = y0; y < y0 + h; y += 9) for (let x = x0 + ((y / 9) % 2) * 5; x < x0 + w; x += 10)
    o += `<path d="M ${f(x - 4)} ${f(y)} Q ${f(x)} ${f(y + 5)} ${f(x + 4)} ${f(y)}" stroke="${col}" stroke-width="1.6" fill="none" opacity="0.7"/>`;
  return o;
}

// ================================================================== EXTRATERRESTRES VERDES

/** ZORG: alienígena verde clásico (cabeza grande, antenas) con armadura de la facción y pistola de rayos.
 *  frame 0|1 (andar), disparando, destruido. */
export function zorg(o = {}) {
  const fr = o.frame || 0;
  let out = o.noShadow ? '' : shadow(34);
  // piernas
  out += limb(`M -8 -34 L ${-10 - fr * 4} -2`, VERDE.pielMid, 8) + limb(`M 8 -34 L ${10 + fr * 4} -2`, VERDE.pielMid, 8);
  out += ell(-10 - fr * 4, -3, 9, 5, P.dark, LINE, 2) + ell(10 + fr * 4, -3, 9, 5, P.dark, LINE, 2);
  // cuerpo con peto
  out += ell(0, -48, 18, 20, 'url(#m-verde)', LINE, 3);
  out += armor(-16, -62, 32, 22, 9);
  // brazo con pistola
  const aim = o.disparando ? -4 : 6;
  out += limb(`M 10 -52 L 26 ${-46 + aim}`, VERDE.pielMid, 7);
  out += g(`translate(28 ${-48 + aim})`, rect(-4, -6, 26, 11, 4, P.dark, LINE, 2.5) + rect(16, -8, 9, 15, 3, P.violeta, LINE, 2) + rect(0, 3, 7, 10, 2, P.dark, LINE, 2) + circ(4, -1, 2.5, VERDE.rayo));
  if (o.disparando) out += circ(62, -48 + aim, 14, 'url(#m-rayo)') + ell(84, -48 + aim, 18, 5, VERDE.rayo, LINE, 1.5);
  // cabeza grande
  out += ell(4, -96, 30, 28, 'url(#m-verde)', LINE, 3);
  out += `<path d="M -16 -112 Q -6 -122 8 -122" stroke="#ffffff" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.6"/>`;
  // antenas
  for (const [x0, x1, y1] of [[-6, -18, -138], [12, 22, -140]]) out += limb(`M ${x0} -118 Q ${(x0 + x1) / 2} -128 ${x1} ${y1}`, VERDE.pielMid, 3.5) + circ(x1, y1, 5.5, P.accent, LINE, 2) + circ(x1 - 1.5, y1 - 1.5, 1.8, '#ffffff');
  if (o.destruido) out += xEyes(6, -96, 6) + xEyes(24, -96, 5) + stars(6, -130, 3, 28);
  else out += alienEye(6, -96, 9, 6, -20) + alienEye(25, -95, 6.5, 5, -12);
  out += `<path d="M 14 -80 Q 19 -77 24 -80" stroke="${VERDE.pielOscura}" stroke-width="2" fill="none" stroke-linecap="round"/>`;
  return { svg: out, top: -146 };
}

/** GLOOP: gelatina alienígena translúcida con dos ojos flotando dentro. Al pisarla se divide en dos pequeñas.
 *  tam 'grande'|'pequeno', frame 0|1 (aplastarse al saltar), dividiendose, destruido. */
export function gloop(o = {}) {
  const s = o.tam === 'pequeno' ? 0.55 : 1, sq = o.frame ? 1 : 0;
  if (o.dividiendose) {
    let out = shadow(60);
    out += g('translate(-30 0) rotate(-10)', gloop({ tam: 'pequeno', noShadow: true }).svg);
    out += g('translate(30 0) rotate(10)', gloop({ tam: 'pequeno', noShadow: true }).svg);
    out += stars(0, -60, 3, 30);
    return { svg: out, top: -90 };
  }
  const w = 44 * (sq ? 1.15 : 1), h = 62 * (sq ? 0.78 : 1);
  let inner = '';
  inner += `<path d="M ${-w} 0 Q ${-w} ${-h * 0.9} 0 ${-h} Q ${w} ${-h * 0.9} ${w} 0 Q ${w * 0.6} -6 0 -4 Q ${-w * 0.6} -6 ${-w} 0 Z" fill="url(#m-gel)" stroke="${LINE}" stroke-width="3"/>`;
  // burbujas y algo tragado dentro
  for (const [x, y, r] of [[-22, -18, 4], [-10, -30, 2.5], [24, -16, 3], [14, -40, 2]]) inner += circ(x, y * (h / 62), r, '#e8ffe0', null, 0, 'opacity="0.6"');
  inner += g(`translate(-16 ${f(-14 * (h / 62))}) rotate(30)`, rect(-6, -3, 12, 6, 2, P.metalHi, LINE, 1.5, 'opacity="0.6"'));
  inner += `<path d="M ${-w * 0.6} ${-h * 0.6} Q ${-w * 0.4} ${-h * 0.92} ${-w * 0.05} ${-h * 0.95}" stroke="#ffffff" stroke-width="4" fill="none" stroke-linecap="round" opacity="0.7"/>`;
  if (o.destruido) inner += xEyes(4, -h * 0.55, 6) + xEyes(22, -h * 0.55, 5);
  else inner += circ(6, -h * 0.55, 10, '#ffffff', LINE, 2) + circ(9, -h * 0.55, 5, VERDE.ojo) + circ(26, -h * 0.5, 7.5, '#ffffff', LINE, 2) + circ(28, -h * 0.5, 4, VERDE.ojo);
  // boca
  if (!o.destruido) inner += `<path d="M 4 ${f(-h * 0.28)} Q 16 ${f(-h * 0.2)} 28 ${f(-h * 0.28)}" stroke="${VERDE.pielOscura}" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;
  let out = o.noShadow ? '' : shadow(46 * s);
  out += g(`scale(${s})`, inner);
  return { svg: out, top: -h * s - 4 };
}

/** PARPADEO: alienígena alto y delgado de tres ojos que se teletransporta.
 *  fase 'visible' | 'desaparece' (se deshace en anillos) | 'aparece'. destruido. */
export function parpadeo(o = {}) {
  const fase = o.fase || 'visible';
  let body = '';
  body += limb('M -6 -40 L -9 -2', VERDE.pielMid, 6) + limb('M 6 -40 L 9 -2', VERDE.pielMid, 6);
  body += ell(-9, -3, 8, 4, P.dark, LINE, 2) + ell(9, -3, 8, 4, P.dark, LINE, 2);
  // túnica con cinturón de la facción
  body += `<path d="M -16 -38 Q -18 -82 0 -88 Q 18 -82 16 -38 Z" fill="${P.violetaDark}" stroke="${LINE}" stroke-width="3"/>`;
  body += rect(-16, -50, 32, 6, 3, P.dark, LINE, 2) + circ(0, -47, 3, P.accent, LINE, 1.5);
  body += limb('M -12 -76 Q -26 -60 -20 -46', VERDE.pielMid, 5) + limb('M 12 -76 Q 28 -66 26 -52', VERDE.pielMid, 5);
  // cuello y cabeza alargada
  body += rect(-4, -98, 8, 14, 3, VERDE.pielMid, LINE, 2);
  body += ell(2, -126, 20, 32, 'url(#m-verde)', LINE, 3);
  if (o.destruido) body += xEyes(-4, -126, 5) + xEyes(12, -126, 5) + xEyes(4, -142, 4) + stars(2, -166, 3, 24);
  else body += alienEye(-4, -124, 6, 9, 10) + alienEye(13, -124, 6, 9, -10) + alienEye(4, -143, 4.5, 4.5, 0);
  // gema de la frente (marca de teletransporte)
  body += `<path d="M 4 -156 L 9 -150 L 4 -144 L -1 -150 Z" fill="${VERDE.rayo}" stroke="${LINE}" stroke-width="1.5"/>`;
  let out = '';
  if (fase === 'visible') out = (o.noShadow ? '' : shadow(28)) + body;
  else {
    // anillos de teletransporte y cuerpo deshecho en franjas
    const id = nid('pp');
    let clip = '';
    for (let y = -170; y < 0; y += 12) clip += `<rect x="-40" y="${y}" width="80" height="${fase === 'desaparece' ? 6 : 8}"/>`;
    out += `<clipPath id="${id}">${clip}</clipPath><g clip-path="url(#${id})" opacity="${fase === 'desaparece' ? 0.55 : 0.8}">${body}</g>`;
    for (const [y, rx] of [[-20, 30], [-80, 36], [-140, 30]]) out += ell(0, y, rx, 7, 'none', VERDE.rayo, 3, 'opacity="0.85"');
    for (let i = 0; i < 8; i++) out += circ(-30 + ((i * 37) % 60), -10 - ((i * 53) % 160), 2.5, VERDE.rayo, null, 0, 'opacity="0.8"');
  }
  return { svg: out, top: -172 };
}

/** CABEZÓN: alienígena de cerebro gigante bajo una cúpula; levita en un platillo pequeño y lanza ondas psíquicas.
 *  frame 0|1, onda (anillo expandiéndose), golpeado (cúpula rota: le queda 1 golpe), destruido.
 *  Suelo y = 0 = parte inferior del platillo (vuela). */
export function cabezon(o = {}) {
  const fr = o.frame || 0;
  let out = '';
  if (o.onda) for (const [r, a] of [[70, 0.7], [96, 0.45], [122, 0.25]]) out += circ(0, -62, r, 'none', '#ff7ad8', 5, `opacity="${a}" stroke-dasharray="14 8"`);
  // platillo
  out += ell(0, -14, 34, 10, 'url(#m-metal)', LINE, 3) + ell(0, -18, 26, 4, P.violeta, LINE, 1.5);
  out += `<path d="M -14 -6 L -20 ${8 + fr * 4} L 20 ${8 + fr * 4} L 14 -6 Z" fill="${P.accent}" opacity="0.18"/>`;
  // cuerpecito
  out += ell(0, -30, 12, 12, 'url(#m-verde)', LINE, 2.5);
  out += limb('M -8 -32 L -18 -24', VERDE.pielMid, 4) + limb('M 8 -32 L 18 -24', VERDE.pielMid, 4);
  // cara pequeña bajo el cerebro
  out += ell(2, -50, 20, 14, 'url(#m-verde)', LINE, 2.5);
  if (o.destruido) out += xEyes(-4, -50, 4) + xEyes(10, -50, 4);
  else out += alienEye(-4, -51, 5, 4, -10) + alienEye(10, -51, 5, 4, 10);
  // cerebro gigante
  out += ell(2, -90, 38, 32, 'url(#m-cerebro)', LINE, 3);
  for (const d of ['M -26 -96 Q -16 -110 -4 -100 Q 6 -114 18 -102 Q 28 -112 34 -96', 'M -30 -82 Q -18 -90 -8 -82 Q 4 -92 14 -82 Q 26 -90 36 -80', 'M 2 -122 Q -2 -106 4 -92']) out += `<path d="${d}" stroke="#c0508a" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;
  // cúpula de cristal
  const broken = o.golpeado || o.destruido;
  out += `<path d="M -42 -62 Q -44 -128 2 -128 Q 48 -128 46 -62 Z" fill="#7ff6ff" fill-opacity="0.18" stroke="${LINE}" stroke-width="3"/>`;
  out += `<path d="M -30 -100 Q -24 -118 -4 -122" stroke="#ffffff" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.7"/>`;
  if (broken) out += `<path d="M 20 -126 L 12 -110 L 24 -100 L 14 -86 M 12 -110 L 0 -104" stroke="#ffffff" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;
  out += rect(-44, -66, 90, 8, 4, 'url(#m-metal)', LINE, 2.5);
  if (o.destruido) out += stars(2, -134, 4, 30);
  return { svg: out, top: -134 };
}

// ================================================================== REPTILOIDES

/** Cabeza de reptiloide de perfil (hocico a la derecha). (x, y) = centro del cráneo. */
function reptHead(x, y, s = 1, o = {}) {
  let h = '';
  h += `<path d="M -16 -6 Q -14 -24 6 -22 Q 22 -20 34 -10 Q 40 -6 38 2 Q 30 8 12 8 Q -10 12 -16 -6 Z" fill="url(#m-escama)" stroke="${LINE}" stroke-width="3" stroke-linejoin="round"/>`;
  // mandíbula / vientre del hocico
  h += `<path d="M 4 6 Q 22 6 36 2 Q 34 10 18 12 Q 6 14 4 6 Z" fill="${REPTIL.vientre}" stroke="${LINE}" stroke-width="2"/>`;
  if (o.abierta) h += `<path d="M 8 6 L 38 8 L 34 18 Q 18 18 8 10 Z" fill="#7a1a30" stroke="${LINE}" stroke-width="2"/>` + `<path d="M 14 7 L 16 11 L 18 7 M 24 7 L 26 11 L 28 7" stroke="${REPTIL.garra}" stroke-width="2" fill="none"/>`;
  // cresta
  h += `<path d="M -14 -10 L -20 -22 L -10 -18 L -12 -30 L -2 -22 L 0 -32 L 6 -22" fill="${REPTIL.escamaMid}" stroke="${LINE}" stroke-width="2" stroke-linejoin="round"/>`;
  h += circ(32, -6, 1.6, LINE);   // fosa nasal
  h += o.destruido ? xEyes(12, -12, 4.5) : slitEye(12, -12, 6, o.cerrado);
  h += `<path d="M 4 -18 L 20 -16" stroke="${LINE}" stroke-width="3" stroke-linecap="round"/>`;   // ceja enfadada
  h += scales(-12, -16, 22, 18);
  return g(`translate(${f(x)} ${f(y)}) scale(${s})`, h);
}
/** Cola de reptil desde (x, y) hacia atrás. */
function tail(x, y, curl = 0, len = 60) {
  const d = `M ${x} ${y} Q ${x - len * 0.6} ${y + 6 - curl} ${x - len} ${y - 18 - curl}`;
  return `<path d="${d}" stroke="${LINE}" stroke-width="20" fill="none" stroke-linecap="round"/>` +
    `<path d="${d}" stroke="${REPTIL.escamaMid}" stroke-width="15" fill="none" stroke-linecap="round"/>` +
    `<path d="M ${x - 4} ${y + 4} Q ${x - len * 0.6} ${y + 8 - curl} ${x - len + 4} ${y - 14 - curl}" stroke="${REPTIL.vientre}" stroke-width="4" fill="none" stroke-linecap="round" opacity="0.8"/>`;
}

/** LAGARTÓN: soldado reptiloide con escudo redondo de la facción. El escudo para el plasma por delante.
 *  frame 0|1 (andar), embiste (escudo adelante), destruido. */
export function lagarton(o = {}) {
  const fr = o.frame || 0, bash = o.embiste;
  let out = o.noShadow ? '' : shadow(46);
  out += tail(-14, -30, fr * 4, 54);
  // piernas
  out += limb(`M -6 -40 L ${-12 + fr * 6} -18 L ${-6 + fr * 6} -2`, REPTIL.escamaMid, 11) + limb(`M 10 -40 L ${16 - fr * 6} -18 L ${12 - fr * 6} -2`, REPTIL.escamaMid, 11);
  out += ell(-4 + fr * 6, -3, 11, 5, REPTIL.escamaSombra, LINE, 2) + ell(14 - fr * 6, -3, 11, 5, REPTIL.escamaSombra, LINE, 2);
  // torso con vientre y peto
  out += ell(2, -62, 24, 28, 'url(#m-escama)', LINE, 3);
  out += ell(8, -58, 13, 20, REPTIL.vientre, LINE, 2);
  for (let y = -72; y < -42; y += 7) out += `<line x1="0" y1="${y}" x2="16" y2="${y}" stroke="${REPTIL.vientreSombra}" stroke-width="1.5"/>`;
  out += armor(-22, -88, 26, 16, 7);
  out += reptHead(10, -102, 1, { destruido: o.destruido });
  // brazo trasero con lanza corta
  out += limb('M -8 -76 L -22 -60 L -10 -48', REPTIL.escamaMid, 8);
  // escudo
  const sx = bash ? 42 : 32;
  out += limb(`M 12 -74 L ${sx - 10} -64`, REPTIL.escamaMid, 8);
  out += ell(sx, -60, 14, 30, 'url(#m-metal)', LINE, 3) + ell(sx + 2, -60, 9, 22, P.violeta, LINE, 2) + `<path d="M ${sx + 2} -72 L ${sx + 8} -60 L ${sx + 2} -48 L ${sx - 4} -60 Z" fill="${P.accent}" stroke="${LINE}" stroke-width="1.5"/>`;
  if (bash) for (const y of [-80, -60, -40]) out += `<line x1="${sx + 22}" y1="${y}" x2="${sx + 40}" y2="${y}" stroke="${LINE}" stroke-width="3" stroke-linecap="round" opacity="0.4"/>`;
  if (o.destruido) out += stars(10, -132, 3, 28);
  return { svg: out, top: -136 };
}

/** RAPTOIDE: reptiloide corredor, inclinado hacia delante, cola larga y garras. Corre al ver a Nova y salta huecos.
 *  frame 0|1 (correr), salto, destruido. */
export function raptoide(o = {}) {
  const fr = o.frame || 0, jump = o.salto;
  const lift = jump ? -22 : 0;
  let out = o.noShadow || jump ? '' : shadow(52);
  let b = '';
  b += tail(-20, -52, jump ? -10 : fr * 6, 70);
  // patas traseras (de ave)
  const leg = (x, k, foot) => limb(`M ${x} -48 L ${x + k} -26 L ${x - 6 + foot} -4`, REPTIL.escamaMid, 9) +
    `<path d="M ${x - 6 + foot} -4 l 10 2 M ${x - 6 + foot} -4 l 6 4 M ${x - 6 + foot} -4 l -6 3" stroke="${REPTIL.garra}" stroke-width="3" stroke-linecap="round"/>`;
  b += jump ? leg(-8, -14, -10) + leg(4, -10, -6) : leg(-8, fr ? 14 : -10, fr ? 18 : -8) + leg(4, fr ? -10 : 14, fr ? -8 : 18);
  // cuerpo inclinado
  b += g('rotate(-14 0 -56)', ell(2, -56, 30, 18, 'url(#m-escama)', LINE, 3) + ell(10, -48, 18, 8, REPTIL.vientre, null, 0) + scales(-20, -68, 30, 14));
  b += armor(-14, -78, 24, 12, 6);
  // brazos cortos con garras
  b += limb('M 22 -58 L 32 -46', REPTIL.escamaMid, 6) + `<path d="M 32 -46 l 6 4 M 32 -46 l 2 7" stroke="${REPTIL.garra}" stroke-width="3" stroke-linecap="round"/>`;
  b += reptHead(32, -82, 0.95, { abierta: !o.destruido, destruido: o.destruido });
  if (o.destruido) b += stars(20, -108, 3, 26);
  if (!jump && !o.destruido) for (const y of [-70, -52, -34]) b += `<line x1="-60" y1="${y}" x2="${-60 - 14 - (y % 3) * 2}" y2="${y}" stroke="${LINE}" stroke-width="3" stroke-linecap="round" opacity="0.35"/>`;
  out += g(`translate(0 ${lift})`, b);
  return { svg: out, top: -112 + lift };
}

/** CAMALEÓN: reptiloide de ojos de torreta que se camufla y atrapa con la lengua.
 *  camuflado (casi invisible), lengua (lengua extendida 3 tiles), destruido. */
export function camaleon(o = {}) {
  let out = '';
  let b = '';
  // cola enroscada
  b += `<path d="M -30 -30 Q -60 -30 -58 -52 Q -56 -68 -42 -64 Q -32 -60 -38 -50 Q -44 -44 -48 -50" stroke="${LINE}" stroke-width="15" fill="none" stroke-linecap="round"/>`;
  b += `<path d="M -30 -30 Q -60 -30 -58 -52 Q -56 -68 -42 -64 Q -32 -60 -38 -50 Q -44 -44 -48 -50" stroke="${REPTIL.escamaMid}" stroke-width="10" fill="none" stroke-linecap="round"/>`;
  // patas
  for (const [x, k] of [[-20, -6], [-6, 4], [14, -4], [26, 6]]) b += limb(`M ${x} -28 L ${x + k} -14 L ${x + k + 4} -2`, REPTIL.escamaMid, 6);
  // cuerpo con cresta dorsal
  b += `<path d="M -34 -28 Q -30 -64 6 -64 Q 34 -62 40 -36 Q 34 -20 0 -20 Q -30 -20 -34 -28 Z" fill="url(#m-escama)" stroke="${LINE}" stroke-width="3"/>`;
  b += `<path d="M -24 -56 L -18 -70 L -10 -60 L -2 -72 L 6 -62 L 14 -70 L 20 -58" fill="${REPTIL.escamaMid}" stroke="${LINE}" stroke-width="2" stroke-linejoin="round"/>`;
  b += `<path d="M -24 -30 Q 4 -22 34 -32" stroke="${REPTIL.vientre}" stroke-width="5" fill="none" stroke-linecap="round"/>`;
  b += scales(-26, -54, 50, 22);
  // franjas de camuflaje
  for (const x of [-18, -2, 14]) b += `<path d="M ${x} -60 Q ${x + 4} -44 ${x} -26" stroke="${REPTIL.escamaOscura}" stroke-width="4" fill="none" opacity="0.5"/>`;
  // cabeza con ojo de torreta
  b += `<path d="M 26 -50 Q 40 -66 58 -50 Q 64 -40 56 -32 Q 40 -28 30 -34 Z" fill="url(#m-escama)" stroke="${LINE}" stroke-width="3" stroke-linejoin="round"/>`;
  b += circ(42, -50, 11, REPTIL.escamaMid, LINE, 2.5);
  b += o.destruido ? xEyes(44, -50, 5) : slitEye(44, -50, 6.5);
  // collar de la facción
  b += rect(20, -46, 10, 18, 4, 'url(#m-metal)', LINE, 2) + circ(25, -37, 2.5, P.accent);
  if (o.lengua) {
    b += `<path d="M 58 -38 L 150 -42" stroke="${LINE}" stroke-width="10" stroke-linecap="round"/><path d="M 58 -38 L 150 -42" stroke="${REPTIL.lengua}" stroke-width="6" stroke-linecap="round"/>`;
    b += circ(154, -42, 11, REPTIL.lengua, LINE, 2.5) + circ(151, -45, 3.5, '#ffd0e0');
  }
  if (o.destruido) b += stars(10, -80, 3, 26);
  if (o.camuflado) {
    out += `<g opacity="0.22">${b}</g>`;
    out += `<path d="M -34 -28 Q -30 -64 6 -64 Q 34 -62 40 -36 Q 60 -66 58 -40" stroke="${REPTIL.escama}" stroke-width="2" fill="none" stroke-dasharray="6 6" opacity="0.8"/>`;
    out += slitEye(44, -50, 6.5);   // solo el ojo se ve
  } else out += (o.noShadow ? '' : shadow(46)) + b;
  return { svg: out, top: -80 };
}
