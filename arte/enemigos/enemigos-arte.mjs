// Enemigos robot de NOVA — dibujo paramétrico en SVG.
// Sin dependencias de Node: lo usan generar.mjs (hojas de diseño) y, tras aprobarse, el juego.
// Convenciones (igual que Nova): suelo en y = 0, centrado en x = 0, mirando a la DERECHA.
import { f, rect, circ, ell, g, starPath } from '../personajePrincipal/nova-arte.mjs';

/** Altura del sprite en el juego (px). Las cajas de colisión están en shared/fisica.json / el código. */
export const ALTURA_JUEGO = { chatarrin: 32, blindo: 28, capsula: 20, blindoJet: 48, bolido: 34, garfio: 56 };
/** Cajas de colisión propuestas (ancho × alto, px). */
export const HITBOX = { chatarrin: [26, 26], blindo: [24, 20], capsula: [24, 18], blindoJet: [24, 30], bolido: [30, 22], garfio: [20, 44] };

/** Paleta de la facción robot. */
// Cuerpos: metal oscuro + violeta metálico. Luces y ojos: rojo-magenta (Chatarrín y Bólido: rojo-ámbar).
export const PALETA = {
  metal: '#3d4366', metalShade: '#262a45', metalHi: '#7880aa',
  violeta: '#8f63ff', violetaHi: '#cbb0ff', violetaDark: '#46289a',
  dark: '#1c1e36', darker: '#0b0c19', line: '#0a0b18',
  accent: '#ff2f6d',      // luces de la facción (rojo-magenta)
  hazard: '#ff2f6d',      // franjas de advertencia
  ojoAmbar: '#ff5a1f',    // rojo-ámbar (Chatarrín, Bólido)
  ojoRojo: '#ff2f6d',     // rojo-magenta (resto)
  ojoMagenta: '#ff3dc8',
  llama: '#ffb34a',
};
/** Variantes de color del caparazón de Blindo. */
export const VARIANTES_BLINDO = {
  violeta: { nombre: 'Blindo violeta', shell: '#8f63ff', shellDark: '#3a1f86', nota: 'Camina y cae por los bordes' },
  ambar: { nombre: 'Blindo ámbar', shell: '#ff9a2e', shellDark: '#8a420a', nota: 'Da la vuelta en los bordes (niveles posteriores)' },
};

const P = PALETA;
let uid = 0;
const nid = (p) => `${p}${++uid}`;

export function defsEnemigos() {
  const glow = (id, c) => `<radialGradient id="${id}"><stop offset="0" stop-color="#ffffff"/><stop offset="0.35" stop-color="${c}"/><stop offset="1" stop-color="${c}" stop-opacity="0.25"/></radialGradient>`;
  return `<defs>
    <radialGradient id="e-metal" cx="0.38" cy="0.3" r="0.85"><stop offset="0" stop-color="${P.metalHi}"/><stop offset="0.55" stop-color="${P.metal}"/><stop offset="1" stop-color="${P.metalShade}"/></radialGradient>
    <linearGradient id="e-visor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a1d58"/><stop offset="1" stop-color="#04040a"/></linearGradient>
    ${glow('e-glow-ambar', P.ojoAmbar)}${glow('e-glow-rojo', P.ojoRojo)}${glow('e-glow-magenta', P.ojoMagenta)}
    <radialGradient id="e-llama" cx="0.5" cy="0.2" r="0.9"><stop offset="0" stop-color="#ffffff"/><stop offset="0.35" stop-color="${P.llama}"/><stop offset="1" stop-color="${P.accent}" stop-opacity="0.2"/></radialGradient>
  </defs>`;
}

// ------------------------------------------------------------------ piezas comunes
/** Ojo luminoso con párpado "enfadado" (inclinado hacia delante). */
function eye(cx, cy, r, glowId, angry = true, dir = 1) {
  let o = circ(cx, cy, r * 1.35, P.darker, P.line, 2);
  o += circ(cx, cy, r, `url(#${glowId})`);
  o += circ(cx - r * 0.35, cy - r * 0.35, r * 0.25, '#ffffff', null, 0, 'opacity="0.9"');
  if (angry) {
    const a = r * 1.45;
    o += `<path d="M ${f(cx - a)} ${f(cy - a)} L ${f(cx + a)} ${f(cy - a)} L ${f(cx + a * dir)} ${f(cy - r * (dir > 0 ? 0.15 : 0.95))} L ${f(cx - a * dir)} ${f(cy - r * (dir > 0 ? 0.95 : 0.15))} Z" fill="${P.darker}"/>`;
  }
  return o;
}
function eyeX(cx, cy, r) {
  return circ(cx, cy, r * 1.35, P.darker, P.line, 2) +
    `<path d="M ${f(cx - r * 0.7)} ${f(cy - r * 0.7)} L ${f(cx + r * 0.7)} ${f(cy + r * 0.7)} M ${f(cx + r * 0.7)} ${f(cy - r * 0.7)} L ${f(cx - r * 0.7)} ${f(cy + r * 0.7)}" stroke="${P.ojoRojo}" stroke-width="${f(r * 0.45)}" stroke-linecap="round"/>`;
}
function shaded(x, y, w, h, r, fill = P.metal, shade = P.metalShade, flip = false) {
  const lit = flip ? rect(x + 1.5, y + 1.5, w * 0.72, h - 4, r * 0.85, fill)
                   : rect(x + w * 0.28, y + 1.5, w * 0.72 - 1.5, h - 4, r * 0.85, fill);
  return rect(x, y, w, h, r, shade) + lit + rect(x, y, w, h, r, 'none', P.line);
}
function hazardBand(x, y, w, h) {
  const id = nid('hz');
  let stripes = '';
  for (let i = -2; i < w / 8 + 2; i++) stripes += `<path d="M ${f(x + i * 10)} ${f(y + h)} L ${f(x + i * 10 + h)} ${f(y)} L ${f(x + i * 10 + h + 5)} ${f(y)} L ${f(x + i * 10 + 5)} ${f(y + h)} Z" fill="${P.hazard}" opacity="0.9"/>`;
  return `<clipPath id="${id}">${rect(x, y, w, h, h / 2, '#000')}</clipPath>` +
    rect(x, y, w, h, h / 2, P.darker) + `<g clip-path="url(#${id})">${stripes}</g>` + rect(x, y, w, h, h / 2, 'none', P.line, 2);
}
function antenna(x0, y0, x1, y1, tip = P.accent) {
  return `<line x1="${f(x0)}" y1="${f(y0)}" x2="${f(x1)}" y2="${f(y1)}" stroke="${P.line}" stroke-width="5" stroke-linecap="round"/>` +
    `<line x1="${f(x0)}" y1="${f(y0)}" x2="${f(x1)}" y2="${f(y1)}" stroke="${P.metalShade}" stroke-width="2" stroke-linecap="round"/>` +
    circ(x1, y1, 7, tip, null, 0, 'opacity="0.3"') + circ(x1, y1, 4.5, tip, P.line, 2);
}
function sparks(cx, cy, n = 4, R = 30) {
  let o = '';
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (i - (n - 1) / 2) * 0.7;
    o += `<path d="${starPath(cx + Math.cos(a) * R, cy + Math.sin(a) * R, 7, 2.5, 4)}" fill="${P.llama}" stroke="${P.line}" stroke-width="1.2"/>`;
  }
  return o;
}
function claw(x, y, ang, s = 1) {
  // pinza de dos dedos
  return g(`translate(${f(x)} ${f(y)}) rotate(${f(ang)}) scale(${s})`,
    circ(0, 0, 6, P.dark, P.line, 2) +
    `<path d="M 2 -4 Q 14 -10 16 -1 L 11 -1 Q 9 -5 2 -1 Z" fill="${P.violeta}" stroke="${P.line}" stroke-width="2" stroke-linejoin="round"/>` +
    `<path d="M 2 4 Q 14 10 16 1 L 11 1 Q 9 5 2 1 Z" fill="${P.violeta}" stroke="${P.line}" stroke-width="2" stroke-linejoin="round"/>`);
}

// ------------------------------------------------------------------ CHATARRÍN (reemplaza a la Espora / hongo)
/** Esfera de Chatarrín: metal oscuro con anillo violeta metálico. */
function chatSphere(cx, cy, R) {
  const id = nid('cs');
  let o = `<clipPath id="${id}"><circle cx="${f(cx)}" cy="${f(cy)}" r="${R}"/></clipPath>`;
  o += circ(cx, cy, R, 'url(#e-metal)', P.line, 3);
  o += `<g clip-path="url(#${id})">` +
    rect(cx - R, cy + R * 0.28, R * 2, R * 0.3, 0, P.violeta) +
    rect(cx - R, cy + R * 0.28, R * 2, R * 0.07, 0, P.violetaHi, null, 0, 'opacity="0.7"') +
    rect(cx - R, cy + R * 0.52, R * 2, R * 0.06, 0, P.violetaDark) + `</g>`;
  o += `<path d="M ${f(cx - R * 0.62)} ${f(cy - R * 0.5)} A ${R * 0.8} ${R * 0.8} 0 0 1 ${f(cx + R * 0.1)} ${f(cy - R * 0.78)}" stroke="${P.metalHi}" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.8"/>`;
  return o;
}
/** Lente/ojo grande con aro violeta. */
function chatLens(cx, cy, r, glow = 'e-glow-ambar', angry = true) {
  return circ(cx, cy, r * 1.45, P.violetaDark, P.line, 2.5) + circ(cx, cy, r * 1.45, 'none', P.violetaHi, 1.2, 'opacity="0.6"') + eye(cx, cy, r, glow, angry, 1);
}
/** Propulsor inferior que lo mantiene flotando, con el haz de luz hacia el suelo. */
function hoverJet(cx, by, glowH) {
  return `<path d="M ${f(cx - 10)} ${f(by)} L ${f(cx - 16)} 0 L ${f(cx + 16)} 0 L ${f(cx + 10)} ${f(by)} Z" fill="${P.accent}" opacity="0.16"/>` +
    ell(cx, -2, 20, 4, P.accent, null, 0, 'opacity="0.35"') +
    rect(cx - 12, by - 8, 24, 10, 4, P.dark, P.line, 2.5) +
    ell(cx, by + 3, 9, glowH, 'url(#e-glow-rojo)');
}

/**
 * Chatarrín: esfera flotante de un solo ojo (lente rojo-ámbar). Flota a ras del suelo.
 * Al ver a Nova oscila arriba y abajo y, de forma aleatoria, carga contra ella.
 * Opciones: frame 0|1 (flotar), vista 'perfil'|'frente', alerta, carga, destruido, noShadow.
 */
export function chatarrin(o = {}) {
  const fr = o.frame || 0, front = o.vista === 'frente';
  const R = 30;
  let out = '';
  if (o.destruido) {
    // esfera caída en el suelo con una fisura grande y la lente suelta al lado
    out += o.noShadow ? '' : ell(-6, 2, 40, 5, P.line, null, 0, 'opacity="0.2"');
    let s = chatSphere(0, -R + 2, R);
    s += circ(14, -R - 4, 10, P.darker, P.line, 2.5) + circ(14, -R - 4, 6, '#000000');            // cuenca vacía
    s += `<path d="M -6 ${-2 * R + 4} L 2 ${-R - 16} L -6 ${-R - 6} L 4 ${-R + 4} L -4 ${-R + 14} L 2 ${-2}" stroke="${P.line}" stroke-width="5" fill="none" stroke-linejoin="round"/>`;
    s += `<path d="M -6 ${-2 * R + 4} L 2 ${-R - 16} L -6 ${-R - 6} L 4 ${-R + 4} L -4 ${-R + 14} L 2 ${-2}" stroke="${P.accent}" stroke-width="1.6" fill="none" stroke-linejoin="round" opacity="0.9"/>`;
    s += `<path d="M -1 ${-R - 6} L -18 ${-R - 14} M 4 ${-R + 4} L 16 ${-R + 10}" stroke="${P.line}" stroke-width="3" fill="none"/>`;
    out += g(`rotate(-18 0 ${-R})`, s);
    // lente en el piso (vista inclinada)
    out += ell(46, -5, 13, 6, P.violetaDark, P.line, 2.5) + ell(46, -5, 8, 3.6, '#7a2a20', P.line, 1.5) + ell(43, -6, 2.5, 1.2, '#ffffff', null, 0, 'opacity="0.6"');
    out += circ(-22, -78, 8, '#8a8fb0', null, 0, 'opacity="0.4"') + circ(-30, -92, 6, '#8a8fb0', null, 0, 'opacity="0.3"');
    out += sparks(6, -66, 3, 18);
    return { svg: out, top: -96 };
  }
  const alert = !!o.alerta, charge = !!o.carga;
  const bob = alert ? (fr ? -12 : 2) : (fr ? -4 : 0);       // al ver a Nova la oscilación es mayor
  const cy = -48 + bob;
  out += o.noShadow ? '' : ell(0, 2, 24 + bob * 0.6, 4, P.line, null, 0, 'opacity="0.2"');
  out += hoverJet(0, cy + R - 2, charge ? 7 : 5 + fr);
  let body = chatSphere(0, cy, R);
  if (front) {
    body += chatLens(0, cy - 4, 10, 'e-glow-ambar', true);
    body += circ(-R + 4, cy, 3, P.violeta, P.line, 1.5) + circ(R - 4, cy, 3, P.violeta, P.line, 1.5);
  } else {
    body += chatLens(14, cy - 4, alert || charge ? 10.5 : 9.5, 'e-glow-ambar', true);
    for (let i = 0; i < 3; i++) body += rect(-24, cy - 10 + i * 7, 11, 3.5, 1.5, P.darker);
    body += circ(-14, cy - 20, 2.6, P.violetaHi, P.line, 1.2);
  }
  if (charge) {
    // inclinado hacia delante, propulsor trasero encendido y líneas de velocidad
    out += `<path d="M ${-R - 2} ${cy + 4} q -30 -6 -40 0 q 10 6 40 6 z" fill="url(#e-llama)" stroke="${P.accent}" stroke-width="1.5"/>`;
    for (const [dy, l] of [[-16, 26], [0, 34], [16, 22]]) out += `<line x1="${-R - 12}" y1="${cy + dy}" x2="${-R - 12 - l}" y2="${cy + dy}" stroke="${P.line}" stroke-width="3" stroke-linecap="round" opacity="0.4"/>`;
    out += g(`rotate(16 0 ${cy})`, body);
  } else out += body;
  if (alert) out += text_(22, cy - R - 8, '!', 26, P.accent);
  return { svg: out, top: cy - R - 34 };
}
const text_ = (x, y, s, size, fill) => `<text x="${x}" y="${y}" font-size="${size}" font-weight="900" fill="${fill}" stroke="${P.line}" stroke-width="2" paint-order="stroke" font-family="Segoe UI, sans-serif">${s}</text>`;

// ------------------------------------------------------------------ BLINDO (reemplaza al Gremlin / tortuga)
function shellDome(cx, cy, rx, ry, v, spin = 0) {
  const id = nid('sh');
  let o = `<clipPath id="${id}"><ellipse cx="${f(cx)}" cy="${f(cy)}" rx="${f(rx)}" ry="${f(ry)}"/></clipPath>`;
  o += ell(cx, cy, rx, ry, v.shell, P.line, 3);
  let plates = ell(cx - rx * 0.3, cy - ry * 0.35, rx * 0.8, ry * 0.6, '#ffffff', null, 0, 'opacity="0.18"');
  // placas hexagonales
  const hs = rx * 0.32;
  for (let row = -1; row <= 1; row++) for (let col = -2; col <= 2; col++) {
    const hx = cx + col * hs * 1.5 + ((spin * hs * 0.37) % (hs * 1.5)), hy = cy + row * hs * 0.9 + (col % 2 ? hs * 0.45 : 0);
    let d = '';
    for (let k = 0; k < 6; k++) { const a = (Math.PI / 3) * k; d += `${k ? 'L' : 'M'}${f(hx + Math.cos(a) * hs * 0.55)} ${f(hy + Math.sin(a) * hs * 0.5)} `; }
    plates += `<path d="${d}Z" fill="none" stroke="${v.shellDark}" stroke-width="2" opacity="0.55"/>`;
  }
  o += `<g clip-path="url(#${id})">${plates}</g>`;
  o += ell(cx, cy, rx, ry, 'none', P.line, 3);
  return o;
}

/**
 * Diseño bípedo anterior de Blindo. Se conserva SOLO para Blindo Jet (pendiente de rediseño).
 * Opciones: frame 0|1, vista 'perfil'|'frente', variante, jet (0|1), noShadow.
 */
function blindoBipedo(o = {}) {
  const v = VARIANTES_BLINDO[o.variante || 'violeta'];
  const fr = o.frame || 0, front = o.vista === 'frente', jet = o.jet !== undefined;
  let out = o.noShadow ? '' : ell(0, 2, jet ? 26 : 40, 5, P.line, null, 0, 'opacity="0.15"');
  const lift = jet ? -10 : 0;

  if (front) {
    // de frente: caparazón asoma a ambos lados
    out += shellDome(0, -76 + lift, 52, 42, v);
    if (jet) out += jetParts(0, lift, fr, v, true);
    for (const sx of [-1, 1]) {
      const lx = sx * 16 + (fr ? sx * -2 : 0);
      out += rect(lx - 5, -40 + lift, 10, 26, 4, P.dark, P.line, 2.5);
      out += rect(lx - 12, -15 + lift, 24, 15, 6, P.darker, P.line, 2.5) + rect(lx - 12, -6 + lift, 24, 4, 2, P.accent);
      out += circ(lx, -40 + lift, 6, P.metalShade, P.line, 2);
      out += claw(sx * 40, -60 + lift, sx > 0 ? 70 : 110, 1);
      out += rect(sx * 30 - 5, -86 + lift, 10, 26, 5, P.dark, P.line, 2.5);
    }
    out += shaded(-24, -90 + lift, 48, 52, 14);
    out += hazardBand(-22, -48 + lift, 44, 8);
    // cabeza
    out += `<path d="M -22 ${-128 + lift} L -36 ${-154 + lift} L -6 ${-134 + lift} Z" fill="${v.shell}" stroke="${P.line}" stroke-width="2.5" stroke-linejoin="round"/>`;
    out += `<path d="M 22 ${-128 + lift} L 36 ${-154 + lift} L 6 ${-134 + lift} Z" fill="${v.shell}" stroke="${P.line}" stroke-width="2.5" stroke-linejoin="round"/>`;
    out += shaded(-28, -136 + lift, 56, 46, 16);
    out += rect(-22, -124 + lift, 44, 18, 9, 'url(#e-visor)', P.line, 2.5);
    out += eye(-10, -115 + lift, 4.6, 'e-glow-rojo', true, 1) + eye(10, -115 + lift, 4.6, 'e-glow-rojo', true, -1);
    for (let i = 0; i < 4; i++) out += rect(-10 + i * 6, -101 + lift, 3, 7, 1.2, P.line);
    return { svg: out, top: -156 + lift };
  }

  // ---- perfil (mira a la derecha)
  const legs = jet ? [[-6, -8], [10, -12]] : fr ? [[-10, 0], [12, 0]] : [[6, 0], [-4, 0]];
  const leg = ([lx, ly], back) => {
    const c = back ? P.darker : P.dark;
    return rect(lx - 5, -40 + ly + lift, 10, 26, 4, c, P.line, 2.5) +
      rect(lx - 9, -15 + ly + lift, 25, 15, 6, back ? P.line : P.darker, P.line, 2.5) +
      (back ? '' : rect(lx - 9, -6 + ly + lift, 25, 4, 2, P.accent)) +
      circ(lx, -40 + ly + lift, 6, back ? P.dark : P.metalShade, P.line, 2);
  };
  out += leg(legs[1], true);
  // caparazón en la espalda, con borde metálico curvo
  out += ell(-14, -44 + lift, 42, 8, P.metalShade, P.line, 2.5);
  out += shellDome(-14, -76 + lift, 42, 38, v);
  out += `<path d="M -54 ${-50 + lift} Q -14 ${-30 + lift} 26 ${-50 + lift}" stroke="${P.metalShade}" stroke-width="7" fill="none" stroke-linecap="round"/>`;
  out += `<path d="M -54 ${-50 + lift} Q -14 ${-30 + lift} 26 ${-50 + lift}" stroke="${P.line}" stroke-width="2" fill="none" stroke-linecap="round" opacity="0.6"/>`;
  if (jet) out += jetParts(-14, lift, fr, v, false);
  out += leg(legs[0], false);
  // torso
  out += shaded(0, -92 + lift, 36, 50, 12);
  out += hazardBand(2, -52 + lift, 32, 8);
  // brazo con pinza
  out += g(`translate(26 ${-80 + lift}) rotate(${fr ? -8 : 6})`, rect(-5, -4, 10, 26, 5, P.dark, P.line, 2.5) + claw(2, 26, 60, 1));
  // cabeza
  out += `<path d="M 10 ${-128 + lift} L -12 ${-152 + lift} L 22 ${-134 + lift} Z" fill="${v.shell}" stroke="${P.line}" stroke-width="2.5" stroke-linejoin="round"/>`;
  out += shaded(4, -136 + lift, 50, 44, 15);
  out += rect(24, -124 + lift, 30, 18, 9, 'url(#e-visor)', P.line, 2.5);
  out += eye(32, -115 + lift, 4.4, 'e-glow-rojo', true, 1) + eye(46, -115 + lift, 4.4, 'e-glow-rojo', true, 1);
  for (let i = 0; i < 3; i++) out += rect(36 + i * 6, -101 + lift, 3, 7, 1.2, P.line);
  out += circ(14, -112 + lift, 5, P.metalShade, P.line, 2) + circ(14, -112 + lift, 2, v.shell);
  return { svg: out, top: -154 + lift };
}

function jetParts(x, lift, fr, v, front) {
  let o = '';
  const flameL = fr ? 34 : 22;
  // propulsor: tobera bajo el caparazón, la llama sale hacia abajo
  const thr = (tx) =>
    `<path d="M ${f(tx - 8)} ${f(-36 + lift)} q 8 ${flameL} 16 0 z" fill="url(#e-llama)" stroke="${P.accent}" stroke-width="1.5"/>` +
    rect(tx - 11, -58 + lift, 22, 24, 6, P.dark, P.line, 2.5) + rect(tx - 11, -42 + lift, 22, 5, 2, P.accent) +
    circ(tx, -51 + lift, 4, P.ojoMagenta, P.line, 1.5);
  // aletas sobre el caparazón (suben y bajan)
  const up = fr === 0;
  const wing = (wx, dir) =>
    `<path d="M ${f(wx)} ${f(-100 + lift)} L ${f(wx + dir * 44)} ${f((up ? -134 : -100) + lift)} L ${f(wx + dir * 36)} ${f((up ? -112 : -86) + lift)} L ${f(wx + dir * 4)} ${f(-86 + lift)} Z" fill="${P.metal}" stroke="${P.line}" stroke-width="2.5" stroke-linejoin="round"/>` +
    `<path d="M ${f(wx + dir * 8)} ${f(-96 + lift)} L ${f(wx + dir * 38)} ${f((up ? -126 : -96) + lift)}" stroke="${v.shell}" stroke-width="4" stroke-linecap="round"/>`;
  if (front) { o += thr(-34) + thr(34) + wing(-34, -1) + wing(34, 1); }
  else { o += thr(x - 30) + wing(x - 10, -1); }
  return o;
}

// ------------------------------------------------------------------ BLINDO araña (reemplaza al Gremlin / tortuga)
/** Pata de araña: cadera → rodilla (alta) → punta en el suelo. far = pata del lado lejano (más oscura). */
function spiderLeg(hx, hy, kx, ky, fx, fy, far) {
  const joint = far ? P.darker : P.violetaDark, metal = far ? P.metalShade : P.metalHi;
  const seg = (x1, y1, x2, y2, w) =>
    `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="${P.line}" stroke-width="${w + 4}" stroke-linecap="round"/>` +
    `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="${metal}" stroke-width="${w}" stroke-linecap="round"/>`;
  return seg(hx, hy, kx, ky, 5) + seg(kx, ky, fx, fy, 3.5) +
    circ(hx, hy, 4.5, joint, P.line, 2) + circ(kx, ky, 4, joint, P.line, 2) +
    `<path d="M ${f(fx - 4)} ${f(fy - 7)} L ${f(fx + 4)} ${f(fy - 7)} L ${f(fx)} ${f(fy + 1)} Z" fill="${far ? P.darker : P.accent}" stroke="${P.line}" stroke-width="1.5" stroke-linejoin="round"/>`;
}

/** Caparazón de la araña (vientre + cúpula). Se reutiliza en la Cápsula. */
function spiderShell(cx, cy, v, spin = 0, rx = 44, ry = 30) {
  return ell(cx, cy + ry * 0.72, rx * 0.86, 9, P.dark, P.line, 2.5) + shellDome(cx, cy, rx, ry, v, spin);
}

/** Muñón donde estaba una pata (tras destrozarse). */
function legSocket(x, y) {
  return circ(x, y, 5.5, P.darker, P.line, 2) +
    `<path d="M ${f(x - 3)} ${f(y + 3)} L ${f(x - 1)} ${f(y + 9)} L ${f(x + 2)} ${f(y + 5)} L ${f(x + 4)} ${f(y + 10)}" stroke="${P.metalShade}" stroke-width="2.5" fill="none" stroke-linejoin="round"/>`;
}

/**
 * Robot araña de 8 patas con caparazón blindado. Puede replegar las patas.
 * Al pisarlo, las patas se destrozan y solo queda el caparazón (la Cápsula).
 * Opciones: frame 0|1 (caminar), vista 'perfil'|'frente', variante 'rojo'|'ambar',
 * replegado (patas recogidas bajo el cuerpo), destrozado (frame del pisotón), noShadow.
 */
export function blindo(o = {}) {
  const v = VARIANTES_BLINDO[o.variante || 'violeta'];
  const fr = o.frame || 0, front = o.vista === 'frente';
  if (o.destrozado) return blindoDestrozado(v, o);
  const tucked = !!o.replegado;
  const by = tucked ? -34 : -62 + (fr ? -2 : 0);   // centro de la cúpula
  const hy = by + 16;                               // altura de las caderas
  let out = o.noShadow ? '' : ell(0, 2, front ? 56 : 62, 5, P.line, null, 0, 'opacity="0.15"');

  // patas: [caderaX, rodillaX, rodillaY, pieX]
  const near = [[-26, -56, -82, -72], [-10, -30, -88, -38], [8, 22, -88, 26], [22, 46, -82, 60]];
  const legFor = ([hx, kx, ky, fx], i, far) => {
    const dx = far ? 7 : 0;
    if (tucked) {
      const s = hx >= 0 ? 1 : -1;
      return spiderLeg(hx + dx, hy, hx + dx + s * 16, by - 6, hx + dx + s * 8, -3, far);
    }
    const lifted = (i % 2) === fr;                   // patas alternas levantadas al caminar
    const lift = lifted ? 10 : 0, push = lifted ? 7 : 0;
    return spiderLeg(hx + dx, hy, kx + dx + push * 0.5, ky + (far ? 8 : 0) - lift * 0.4 + (by + 62), fx + dx + push, -lift, far);
  };

  if (front) {
    const fl = [[-30, -62, -88, -74], [-22, -46, -96, -48], [22, 46, -96, 48], [30, 62, -88, 74]];
    fl.forEach((l, i) => { out += legFor([l[0] * 1.1, l[1] * 1.15, l[2], l[3] * 1.2], i, true); });
    out += spiderShell(0, by, v, 0, 52, 32);
    out += shaded(-22, by - 2, 44, 30, 12);
    out += rect(-17, by + 3, 34, 16, 8, 'url(#e-visor)', P.line, 2.5);
    out += eye(-7, by + 11, 4.2, 'e-glow-rojo', true, 1) + eye(7, by + 11, 4.2, 'e-glow-rojo', true, -1);
    out += circ(-13, by + 5, 1.8, P.ojoRojo) + circ(13, by + 5, 1.8, P.ojoRojo);
    out += claw(-12, by + 30, 100, 0.7) + claw(12, by + 30, 80, 0.7);
    fl.forEach((l, i) => { out += legFor(l, i, false); });
    return { svg: out, top: -100 };
  }

  // ---- perfil (mira a la derecha)
  near.forEach((l, i) => { out += legFor(l, i + 1, true); });    // lado lejano (desfasado)
  out += spiderShell(-4, by, v);
  near.forEach((l, i) => { out += legFor(l, i, false); });       // lado cercano
  // cabeza sensora al frente (delante de las patas)
  out += claw(62, by + 20, 70, 0.7);
  out += shaded(36, by - 10, 32, 28, 11);
  out += rect(44, by - 5, 24, 15, 7.5, 'url(#e-visor)', P.line, 2.5);
  out += eye(52, by + 2.5, 4, 'e-glow-rojo', true, 1) + eye(62, by + 2.5, 3.2, 'e-glow-rojo', true, 1);
  out += circ(46, by - 6, 1.8, P.ojoRojo, P.line, 1) + circ(54, by - 7, 1.8, P.ojoRojo, P.line, 1);
  return { svg: out, top: tucked ? -70 : -94 };
}

/** Frame del pisotón: las patas salen despedidas y solo queda el caparazón. */
function blindoDestrozado(v, o) {
  let out = o.noShadow ? '' : ell(0, 2, 48, 5, P.line, null, 0, 'opacity="0.15"');
  const piece = (x, y, ang, len) => g(`translate(${f(x)} ${f(y)}) rotate(${f(ang)})`,
    `<line x1="0" y1="0" x2="${len}" y2="0" stroke="${P.line}" stroke-width="10" stroke-linecap="round"/>` +
    `<line x1="0" y1="0" x2="${len}" y2="0" stroke="${P.metalShade}" stroke-width="6" stroke-linecap="round"/>` +
    circ(0, 0, 5, P.dark, P.line, 2));
  out += piece(-74, -58, -30, 26) + piece(-58, -92, 20, 22) + piece(62, -86, 150, 24) + piece(80, -48, 200, 20);
  out += piece(-40, -110, 60, 18) + piece(36, -112, 120, 18);
  out += capsula({ variante: o.variante, noShadow: true }).svg;
  out += sparks(-50, -40, 3, 20) + sparks(50, -40, 3, 20);
  return { svg: out, top: -118 };
}

/**
 * Cápsula: lo que queda de Blindo tras destrozarle las patas. Solo el caparazón,
 * con los muñones de las patas. Ya no despierta: se patea y rueda.
 * Opciones: giro 0..4 (al ser pateada), variante, noShadow.
 */
export function capsula(o = {}) {
  const v = VARIANTES_BLINDO[o.variante || 'violeta'];
  const spin = o.giro || 0;
  let out = o.noShadow ? '' : ell(0, 2, 44, 5, P.line, null, 0, 'opacity="0.15"');
  const cy = -34;
  out += spiderShell(0, cy, v, spin);
  // muñones de las patas (se desplazan al girar)
  for (let i = 0; i < 4; i++) {
    const x = ((i * 22 + spin * 6) % 88) - 33;
    if (x > -36 && x < 36) out += legSocket(x, cy + 18);
  }
  // cabeza retraída: ranura oscura con ojos apagados
  out += rect(18, cy - 6, 26, 12, 6, 'url(#e-visor)', P.line, 2.5);
  out += circ(27, cy, 2.2, '#5a2030') + circ(36, cy, 2.2, '#5a2030');
  if (spin) {
    for (const [dx, dy, l] of [[-58, -48, 16], [-62, -34, 22], [-56, -20, 14]]) out += `<line x1="${dx}" y1="${dy}" x2="${dx - l}" y2="${dy}" stroke="${P.line}" stroke-width="3" stroke-linecap="round" opacity="0.45"/>`;
  }
  return { svg: out, top: -66 };
}

// ------------------------------------------------------------------ BÓLIDO (dron bala: lo disparan cañones)
/** Ala gruesa y redondeada (violeta metálico con panel oscuro), como una losa inclinada. */
function slabWing(x, y, ang, len, th) {
  return g(`translate(${f(x)} ${f(y)}) rotate(${f(ang)})`,
    rect(-len / 2, -th / 2, len, th, th * 0.45, P.violeta, P.line, 3) +
    rect(-len / 2 + 2, -th / 2 + 2, len - 4, th * 0.28, th * 0.2, P.violetaHi, null, 0, 'opacity="0.55"') +
    rect(-len / 2 + 6, -th / 2 + th * 0.42, len * 0.55, th * 0.42, th * 0.2, P.darker, null, 0, 'opacity="0.9"'));
}

/**
 * Bólido: cápsula voladora con morro de cristal oscuro, motor lateral, alas gruesas y antena larga.
 * Luces y ojo rojo-ámbar. Sale de un cañón y corrige el rumbo hacia Nova (persigue).
 * En niveles altos aparece en escuadrones de 3. Opciones: frame 0|1 (llama / antena), derrotado, noShadow.
 * Suelo en y = 0 = parte más baja del sprite (es un enemigo volador).
 */
export function bolido(o = {}) {
  const fr = o.frame || 0;
  const body = (inner) => (o.derrotado ? g('rotate(24 0 -34)', inner) : inner);
  let s = '';
  // llama trasera
  if (!o.derrotado) {
    const L = fr ? 34 : 24;
    s += `<path d="M -40 -40 Q ${-40 - L} -34 ${-40 - L - 6} -32 Q ${-40 - L} -28 -40 -24 Z" fill="url(#e-llama)" stroke="${P.ojoAmbar}" stroke-width="1.5"/>`;
  }
  // ala superior grande, inclinada hacia atrás (detrás del cuerpo)
  s += slabWing(-30, -64, -38, 52, 20);
  // aleta superior pequeña
  s += slabWing(10, -60, -70, 18, 10);
  // antena
  const sway = fr ? 6 : 0;
  s += `<path d="M 2 -58 Q -2 -88 ${-14 - sway} -104" stroke="${P.line}" stroke-width="5" fill="none" stroke-linecap="round"/>`;
  s += `<path d="M 2 -58 Q -2 -88 ${-14 - sway} -104" stroke="${P.metalHi}" stroke-width="2" fill="none" stroke-linecap="round"/>`;
  s += circ(-14 - sway, -104, 9, P.ojoAmbar, null, 0, 'opacity="0.3"') + circ(-14 - sway, -104, 5, P.ojoAmbar, P.line, 2);
  // cuerpo (cápsula horizontal)
  s += ell(-2, -34, 44, 28, 'url(#e-metal)', P.line, 3);
  s += `<path d="M -36 -48 Q -14 -62 12 -58" stroke="${P.metalHi}" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.7"/>`;
  s += circ(2, -58, 5, P.violeta, P.line, 2);               // base de la antena
  s += rect(-6, -54, 22, 6, 3, P.darker, P.line, 1.5);       // ranura superior
  s += `<path d="M 14 -60 Q 8 -34 14 -8" stroke="${P.violeta}" stroke-width="2.5" fill="none"/>`; // costura
  // ala inferior trasera
  s += slabWing(-34, -10, 18, 46, 15);
  // morro de cristal con ojo
  s += ell(30, -30, 22, 22, 'url(#e-visor)', P.line, 3);
  s += `<path d="M 22 -46 Q 34 -50 44 -40" stroke="#9a8cff" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.7"/>`;
  s += circ(42, -18, 2.5, '#b98cff', null, 0, 'opacity="0.8"');
  s += o.derrotado ? eyeX(32, -30, 6) : eye(32, -30, 6, 'e-glow-ambar', true, 1);
  // motor lateral
  const gr = fr ? 11 : 9.5;
  s += circ(-14, -28, 17, P.violeta, P.line, 3);
  s += circ(-14, -28, 17, 'none', P.violetaHi, 1.5, 'opacity="0.6"');
  s += circ(-14, -28, 12.5, P.darker, P.line, 2);
  s += circ(-14, -28, gr, 'url(#e-glow-ambar)');
  s += circ(-18, -32, 2.5, '#ffffff', null, 0, 'opacity="0.8"');
  s += circ(6, -24, 3.5, P.ojoAmbar, P.line, 1.5);           // luz de estado
  if (o.derrotado) s += sparks(0, -40, 4, 40) + circ(-30, -70, 8, '#8a8fb0', null, 0, 'opacity="0.5"') + circ(-40, -84, 6, '#8a8fb0', null, 0, 'opacity="0.35"');
  let out = o.noShadow ? '' : ell(0, 14, 34, 4, P.line, null, 0, 'opacity="0.1"');
  out += body(s);
  return { svg: out, top: -104 };
}

// ------------------------------------------------------------------ GARFIO (reemplaza a la Planta voraz)
/** Tubo de propulsión (mismo estilo que el del juego). y = 0 es el borde superior del tubo. */
export function tubo(w = 76, h = 90) {
  const id = nid('tb');
  // Silo de lanzamiento alienígena: metal oscuro, paneles violeta, luces rojo-magenta y escotilla de iris.
  const grad = `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#101222"/><stop offset="0.3" stop-color="#3d4366"/><stop offset="0.46" stop-color="#6d76a2"/><stop offset="0.72" stop-color="#2a2e4c"/><stop offset="1" stop-color="#0a0b16"/></linearGradient>`;
  let o = `<defs>${grad}</defs>`;
  // cuerpo
  o += rect(-w / 2 + 6, 22, w - 12, h, 0, `url(#${id})`, P.line, 3);
  for (const px of [-w / 2 + 10, w / 2 - 20]) {
    o += rect(px, 32, 10, h - 14, 3, P.violeta, P.line, 1.5) + rect(px + 2, 34, 2.5, h - 18, 1, P.violetaHi, null, 0, 'opacity="0.6"');
  }
  for (let i = 0; i < 3; i++) {
    const y = 36 + i * 20;
    o += rect(-5, y, 10, 11, 3, P.darker, P.line, 1.5) + rect(-3, y + 2, 6, 7, 2, P.accent) + rect(-7, y - 2, 14, 15, 5, P.accent, null, 0, 'opacity="0.18"');
  }
  // borde superior con escotilla
  o += rect(-w / 2, -2, w, 26, 8, `url(#${id})`, P.line, 3);
  o += rect(-w / 2 + 2, 15, w - 4, 6, 2, P.violeta, null, 0, 'opacity="0.9"');
  for (let i = 0; i < 6; i++) o += circ(-w / 2 + 9 + i * ((w - 18) / 5), 8, 2, P.metalHi, P.line, 1);
  // abertura con aro rojo-magenta y hojas de iris recogidas
  o += ell(0, 1, w * 0.36, 5.5, '#04040a', P.line, 2);
  o += ell(0, 1, w * 0.36, 5.5, 'none', P.accent, 1.8, 'opacity="0.9"');
  for (const sx of [-1, 1]) {
    for (let k = 0; k < 2; k++) {
      const x0 = sx * (w * 0.36 + 2 + k * 7);
      o += `<path d="M ${f(x0)} -2 L ${f(x0 + sx * 7)} -2 L ${f(x0 + sx * 4)} 6 L ${f(x0 - sx * 2)} 6 Z" fill="${P.metal}" stroke="${P.line}" stroke-width="1.5" stroke-linejoin="round"/>`;
    }
  }
  // chevrones de advertencia
  for (const sx of [-1, 1]) o += `<path d="M ${f(sx * (w / 2 - 6))} 4 l ${f(-sx * 5)} 4 l ${f(sx * 5)} 4" stroke="${P.accent}" stroke-width="2" fill="none"/>`;
  return o;
}

/** Mandíbula curva de la pinza (dedo izquierdo; el derecho es su espejo). */
function jaw(side) {
  return g(`scale(${side} 1)`,
    `<path d="M -4 0 C -24 -4 -30 -34 -12 -50 L -4 -44 C -16 -32 -14 -12 2 -8 Z" fill="${P.violeta}" stroke="${P.line}" stroke-width="2.5" stroke-linejoin="round"/>` +
    `<path d="M -10 -8 C -22 -14 -24 -32 -14 -44" stroke="${P.violetaHi}" stroke-width="2" fill="none" stroke-linecap="round" opacity="0.7"/>` +
    `<path d="M -12 -50 L -4 -44 L -8 -40 Z" fill="${P.accent}" stroke="${P.line}" stroke-width="1.5" stroke-linejoin="round"/>` +
    `<path d="M -16 -30 L -9 -28 M -15 -20 L -8 -19" stroke="${P.line}" stroke-width="2.5" stroke-linecap="round"/>`);
}

/**
 * Brazo mecánico con pinza que sale de un tubo y atrapa a Nova.
 * y = 0 es el borde del tubo; el brazo crece hacia arriba.
 * Opciones: salida 0..1 (cuánto asoma), abierta 0..1, atrapando (con Nova en la pinza),
 * destruido, conTubo (dibuja el tubo delante, para las hojas), frame 0|1 (balanceo).
 */
export function garfio(o = {}) {
  const ext = o.salida ?? 1, open = o.atrapando ? 0 : (o.abierta ?? 1), fr = o.frame || 0;
  const down = (1 - ext) * 160;
  const sway = o.destruido ? 52 : (fr ? 6 : -6);
  let arm = '';
  // segmento inferior con franja de peligro
  arm += shaded(-11, -74, 22, 80, 9);
  arm += hazardBand(-11, -34, 22, 9);
  arm += rect(-14, -8, 28, 12, 5, P.dark, P.line, 2.5);
  // codo + segmento superior + cabezal
  let upper = shaded(-9, -52, 18, 56, 8);
  let head = '';
  // pinza: dos mandíbulas que pivotan
  const a = 8 + open * 30;
  head += g(`translate(-8 -16) rotate(${f(-a)})`, jaw(1));
  head += g(`translate(8 -16) rotate(${f(a)})`, jaw(-1));
  if (o.atrapando && o.nova) head += g('translate(0 -44) rotate(-10) scale(0.62)', o.nova.svg);
  if (o.atrapando) {
    // al estar cerrada, las mandíbulas van por delante de Nova
    head += g(`translate(-8 -16) rotate(${f(-4)})`, jaw(1)) + g(`translate(8 -16) rotate(${f(4)})`, jaw(-1));
  }
  head += rect(-18, -24, 36, 26, 9, P.dark, P.line, 2.5);
  head += rect(-12, -19, 24, 14, 7, 'url(#e-visor)', P.line, 2);
  head += o.destruido ? eyeX(0, -12, 4.5) : eye(0, -12, 4.8, 'e-glow-rojo', !o.atrapando, 1);
  upper += g('translate(0 -52)', head);
  arm += g(`translate(0 -74) rotate(${f(sway)})`, upper + circ(0, 0, 10, P.violetaDark, P.line, 2.5) + circ(0, 0, 4, P.violetaHi, P.line, 1.5));
  if (o.destruido) arm += sparks(10, -100, 3, 26) + circ(-6, -150, 9, '#8a8fb0', null, 0, 'opacity="0.45"') + circ(4, -170, 7, '#8a8fb0', null, 0, 'opacity="0.3"');
  let out = g(`translate(0 ${f(down)})`, arm);
  if (o.conTubo) out += tubo();
  return { svg: out, top: -170 };
}

/** Blindo Jet (diseño bípedo, se mantiene por ahora). frame 0|1 (aleteo / llama). */
export function blindoJet(o = {}) { return blindoBipedo({ ...o, jet: o.frame || 0 }); }

// ================================================================== NUEVOS (propuesta, backlog P2-12)
// Púa, Medusa espacial, Mecano, OVNI piloto, Cañón de Bólidos y Blindo colgado.

/** Púa: robot bajo de cúpula cubierta de pinchos; anda sobre dos orugas. NO se puede pisar. frame 0|1, destruido. */
export function pua(o = {}) {
  const fr = o.frame || 0;
  let out = o.noShadow ? '' : ell(0, 2, 50, 5, P.line, null, 0, 'opacity="0.15"');
  // orugas
  out += rect(-44, -20, 88, 20, 10, P.dark, P.line, 3);
  for (let i = 0; i < 5; i++) out += circ(-34 + i * 17, -10, 5.5, P.metalShade, P.line, 2) + circ(-34 + i * 17, -10, 2, P.metalHi);
  for (let i = 0; i < 9; i++) out += rect(-42 + ((i * 10 + fr * 5) % 84), -21, 4, 3, 1, P.metalHi, null, 0, 'opacity="0.7"');
  // pinchos (detrás de la cúpula)
  const spikes = o.destruido ? [] : [[-44, -38, -150], [-36, -58, -130], [-18, -74, -105], [4, -80, -85], [24, -72, -62], [40, -54, -40], [46, -34, -20]];
  for (const [x, y, ang] of spikes) {
    out += g(`translate(${f(x)} ${f(y)}) rotate(${f(ang)})`,
      `<path d="M 0 -9 L 26 0 L 0 9 Z" fill="${P.violeta}" stroke="${P.line}" stroke-width="2.5" stroke-linejoin="round"/>` +
      `<path d="M 2 -4 L 18 0 L 2 1 Z" fill="${P.violetaHi}" opacity="0.6"/>` + circ(24, 0, 2.5, P.accent));
  }
  // cúpula
  out += `<path d="M -40 -20 Q -40 -76 2 -76 Q 44 -76 44 -20 Z" fill="url(#e-metal)" stroke="${P.line}" stroke-width="3"/>`;
  out += `<path d="M -28 -50 Q -18 -66 2 -68" stroke="${P.metalHi}" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.8"/>`;
  out += hazardBand(-40, -30, 84, 9);
  // visor con ojo
  out += rect(10, -56, 30, 16, 8, 'url(#e-visor)', P.line, 2.5);
  out += o.destruido ? eyeX(26, -48, 5) : eye(26, -48, 5, 'e-glow-rojo', true, 1);
  if (o.destruido) out += sparks(0, -60, 4, 34);
  return { svg: out, top: -100 };
}

/** Medusa espacial: campana translúcida con aro de metal, ojo y 4 cables. Nada a impulsos (solo en el agua).
 *  pulso: 0 abierta (tentáculos separados) · 1 contraída (impulso hacia arriba). destruido. */
export function medusa(o = {}) {
  const c = o.pulso ? 1 : 0;
  let out = '';
  const bw = c ? 36 : 46, bh = c ? 58 : 46, by = -92;
  // tentáculos (cables con luces)
  for (let i = 0; i < 4; i++) {
    const x0 = -21 + i * 14, spread = (i - 1.5) * (c ? 4 : 16);
    const d = `M ${f(x0)} ${f(by + 4)} Q ${f(x0 + spread * 0.5 + (i % 2 ? 8 : -8))} ${f(by + 40)} ${f(x0 + spread)} ${f(c ? -6 : -14)}`;
    out += `<path d="${d}" stroke="${P.line}" stroke-width="7" fill="none" stroke-linecap="round"/>`;
    out += `<path d="${d}" stroke="${P.metalHi}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
    out += circ(x0 + spread, c ? -6 : -14, 4, P.accent, P.line, 1.5);
  }
  // aro inferior de metal
  out += ell(0, by + 6, bw * 0.95, 10, 'url(#e-metal)', P.line, 3);
  // campana translúcida
  out += `<path d="M ${-bw} ${by + 4} Q ${-bw} ${by - bh} 0 ${by - bh} Q ${bw} ${by - bh} ${bw} ${by + 4} Z" fill="#7ff6ff" fill-opacity="0.35" stroke="${P.line}" stroke-width="3"/>`;
  out += `<path d="M ${-bw * 0.6} ${by - bh * 0.5} Q ${-bw * 0.4} ${by - bh * 0.85} ${-bw * 0.05} ${by - bh * 0.9}" stroke="#ffffff" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.7"/>`;
  // núcleo con ojo dentro de la campana
  out += circ(0, by - bh * 0.35, 13, P.violetaDark, P.line, 2.5);
  out += o.destruido ? eyeX(0, by - bh * 0.35, 6) : eye(0, by - bh * 0.35, 6, 'e-glow-magenta', true, 1);
  if (o.destruido) out += sparks(0, by - bh, 3, 24);
  return { svg: out, top: by - bh - 4 };
}

/** Llave inglesa que lanza Mecano (gira en el aire). ang: rotación. y = 0 es su centro. */
export function llave(o = {}) {
  const inner = rect(-22, -5, 36, 10, 5, P.metalHi, P.line, 2.5) +
    `<path d="M 12 -12 L 26 -12 L 26 -4 L 20 -4 L 20 4 L 26 4 L 26 12 L 12 12 Z" fill="${P.metalHi}" stroke="${P.line}" stroke-width="2.5" stroke-linejoin="round"/>` +
    circ(-22, 0, 8, P.metalHi, P.line, 2.5) + circ(-22, 0, 3.5, P.darker);
  return { svg: g(`rotate(${f(o.ang || 0)})`, inner), top: -28 };
}

/** Mecano: robot mecánico bípedo con gafas-visor y mochila de herramientas; lanza llaves en arco y salta.
 *  pose: 'quieto' | 'lanzar' | 'saltar'. destruido. */
export function mecano(o = {}) {
  const pose = o.pose || 'quieto';
  const jump = pose === 'saltar', throwing = pose === 'lanzar';
  let out = o.noShadow || jump ? '' : ell(0, 2, 36, 5, P.line, null, 0, 'opacity="0.15"');
  const lift = jump ? -14 : 0;
  // piernas
  const leg = (x, bend) => `<path d="M ${x} ${-38 + lift} L ${x + bend} ${-18 + lift} L ${x} ${lift - 2}" stroke="${P.line}" stroke-width="10" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M ${x} ${-38 + lift} L ${x + bend} ${-18 + lift} L ${x} ${lift - 2}" stroke="${P.metalShade}" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` +
    rect(x - 10, lift - 8, 22, 9, 4, P.dark, P.line, 2.5);
  out += leg(-12, jump ? -10 : -4) + leg(10, jump ? 8 : 4);
  // mochila de herramientas
  out += rect(-36, -86 + lift, 18, 34, 5, P.violetaDark, P.line, 2.5) + rect(-33, -92 + lift, 6, 8, 2, P.metalHi, P.line, 1.5);
  // cuerpo
  out += shaded(-24, -90 + lift, 46, 54, 14);
  out += hazardBand(-24, -50 + lift, 46, 8);
  // cabeza con gafas-visor
  out += shaded(-18, -122 + lift, 40, 34, 12);
  out += rect(-12, -114 + lift, 36, 14, 7, 'url(#e-visor)', P.line, 2.5);
  out += o.destruido ? eyeX(8, -107 + lift, 4.5) + eyeX(19, -107 + lift, 3.5) : eye(8, -107 + lift, 4.5, 'e-glow-rojo', true, 1) + eye(19, -107 + lift, 3.5, 'e-glow-rojo', true, 1);
  out += antenna(-4, -122 + lift, -10, -140 + lift);
  // brazo con llave
  if (throwing) {
    out += `<path d="M 6 -78 L 18 -104 L 22 -128" stroke="${P.line}" stroke-width="10" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
    out += `<path d="M 6 -78 L 18 -104 L 22 -128" stroke="${P.metal}" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
    out += g('translate(24 -136) scale(0.8)', llave({ ang: -60 }).svg);
  } else {
    out += `<path d="M 6 ${-78 + lift} L 22 ${-62 + lift} L 34 ${-70 + lift}" stroke="${P.line}" stroke-width="10" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
    out += `<path d="M 6 ${-78 + lift} L 22 ${-62 + lift} L 34 ${-70 + lift}" stroke="${P.metal}" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
    if (!o.destruido) out += g(`translate(40 ${-76 + lift}) scale(0.7)`, llave({ ang: -35 }).svg);
  }
  if (o.destruido) out += sparks(0, -100, 4, 34);
  return { svg: out, top: -150 + lift };
}

/** OVNI piloto: platillo con cúpula y piloto Gremlin (un ojo); sigue a Nova desde arriba y suelta Púas.
 *  frame 0|1 (luces), soltando (escotilla abierta con una Púa), destruido. Suelo y = 0 = parte inferior. */
export function ovni(o = {}) {
  const fr = o.frame || 0;
  let out = '';
  // haz de la escotilla
  if (o.soltando) out += `<path d="M -16 -16 L -30 30 L 30 30 L 16 -16 Z" fill="${P.accent}" opacity="0.18"/>` + g('translate(0 28) scale(0.36)', pua({ noShadow: true }).svg);
  // cúpula con piloto
  out += `<path d="M -26 -42 Q -26 -82 0 -82 Q 26 -82 26 -42 Z" fill="#7ff6ff" fill-opacity="0.3" stroke="${P.line}" stroke-width="3"/>`;
  out += circ(0, -56, 15, 'url(#e-metal)', P.line, 2.5);
  out += o.destruido ? eyeX(4, -58, 6) : eye(4, -58, 6, 'e-glow-rojo', true, 1);
  out += `<path d="M -16 -72 Q -8 -80 4 -80" stroke="#ffffff" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.7"/>`;
  // platillo
  out += ell(0, -36, 62, 16, 'url(#e-metal)', P.line, 3);
  out += ell(0, -40, 50, 7, P.violeta, P.line, 2);
  for (let i = 0; i < 5; i++) out += circ(-44 + i * 22, -32, 4, (i + fr) % 2 ? P.ojoAmbar : P.accent, P.line, 1.5);
  // escotilla inferior
  out += ell(0, -22, 18, 6, o.soltando ? P.darker : P.dark, P.line, 2.5);
  if (o.destruido) out += sparks(0, -60, 4, 40) + g('rotate(18)', '');
  const svg = o.destruido ? g('rotate(-18 0 -40)', out) : out;
  return { svg, top: -86 };
}

/** Cañón de Bólidos: torreta de 1 tile de ancho y 2 de alto (base + cañón). Apunta a la DERECHA (se voltea).
 *  disparando: fogonazo en la boca. y = 0 es el suelo; 64 unidades = 1 tile. */
export function canon(o = {}) {
  let out = '';
  // base
  out += shaded(-32, -64, 64, 64, 6);
  out += hazardBand(-30, -16, 60, 10);
  for (const [x, y] of [[-24, -56], [24, -56], [-24, -26], [24, -26]]) out += circ(x, y, 3, P.metalHi, P.line, 1.5);
  // cabeza giratoria
  out += rect(-30, -122, 60, 58, 12, 'url(#e-metal)', P.line, 3);
  out += rect(-18, -112, 30, 14, 7, 'url(#e-visor)', P.line, 2);
  out += eye(-3, -105, 4.5, 'e-glow-ambar', true, 1);
  // tubo del cañón
  out += rect(10, -104, 38, 28, 6, P.dark, P.line, 3);
  out += rect(44, -108, 12, 36, 5, P.violeta, P.line, 3);
  out += ell(56, -90, 4, 12, P.darker, P.line, 2);
  if (o.disparando) {
    out += `<path d="M 58 -90 L 82 -110 L 76 -94 L 96 -90 L 76 -86 L 82 -70 Z" fill="${P.llama}" stroke="${P.ojoAmbar}" stroke-width="2" stroke-linejoin="round"/>`;
    out += circ(64, -90, 10, '#ffffff', null, 0, 'opacity="0.8"');
  }
  return { svg: out, top: -128 };
}

/** Blindo colgado: Blindo con las patas replegadas, colgado del techo por un cable magnético.
 *  Cae cuando Nova pasa debajo, despliega las patas y camina. y = 0 es el techo (cuelga hacia abajo). */
export function blindoColgado(o = {}) {
  const cable = o.cayendo ? 0 : 40;
  let out = '';
  if (cable) {
    out += rect(-12, 0, 24, 8, 3, P.dark, P.line, 2.5);
    out += `<line x1="0" y1="8" x2="0" y2="${8 + cable}" stroke="${P.line}" stroke-width="5"/><line x1="0" y1="8" x2="0" y2="${8 + cable}" stroke="${P.metalHi}" stroke-width="2"/>`;
    out += rect(-9, 6 + cable, 18, 10, 4, P.violeta, P.line, 2);
  }
  const b = blindo({ replegado: true, noShadow: true });
  out += g(`translate(0 ${f(16 + cable + 70)})`, b.svg);
  if (o.cayendo) out += [[-40, 20], [0, 10], [40, 20]].map(([x, y]) => `<line x1="${x}" y1="${y}" x2="${x}" y2="${y + 26}" stroke="${P.line}" stroke-width="3" stroke-linecap="round" opacity="0.35"/>`).join('');
  return { svg: out, top: 0, bottom: 16 + cable + 70 };
}
