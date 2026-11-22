// Portal Estelar (meta de cada nivel) — dibujo paramétrico en SVG.
// Sin dependencias de Node: lo usan generar.mjs (hojas de diseño) y, tras aprobarse, el juego.
// Convenciones: suelo en y = 0 (base del pedestal), centrado en x = 0.
//
// Diseño propio: anillo exterior de piedra-metal con 8 LUCES TRAPEZOIDALES (ámbar, borde rojo) en
// posiciones horarias que se encienden en sentido horario; anillo interior con CONSTELACIONES que
// GIRA mientras se encienden; y una superficie central como de agua con un fuerte resplandor.
import { f, rect, circ, ell, g } from '../personajePrincipal/nova-arte.mjs';

/** Altura del sprite en el juego (px). */
export const ALTURA_JUEGO = 144;

/** Número de luces horarias (repartidas a intervalos iguales, la primera a las 12). */
export const LUCES = 8;

export const PALETA_PORTAL = {
  piedra: '#5a6080', piedraHi: '#8e96bd', piedraSombra: '#2c3050', line: '#0a0b18',
  ranura: '#1a1c30',
  luzApagada: '#3a3350', luz: '#ffb347', luzHi: '#fff1c9',          // luces horarias (ámbar)
  bordeLuz: '#ff2b2b',                                              // borde rojo de las luces encendidas
  grabado: '#1c2040', grabadoLuz: '#6ff2ff',                        // constelaciones
  agua: ['#ffffff', '#d8fbff', '#7fe3ff', '#3b9dff', '#1a3fb8'],     // centro → borde
};
const P = PALETA_PORTAL;

// Geometría (unidades de dibujo)
// rIn..rGiro = anillo interior que GIRA (constelaciones) · rGiro..rOut = anillo exterior fijo (luces)
export const GEO = { cy: -150, rOut: 104, rGiro: 88, rIn: 70, rHorizon: 68, rLuz: 97 };

let uid = 0;
const nid = (p) => `${p}${++uid}`;
const rad = (d) => (d * Math.PI) / 180;
function rng(seed) {
  return () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
}
/** Punto en el anillo: ángulo en grados desde las 12 en sentido horario. */
const pt = (cx, cy, r, deg) => [cx + Math.sin(rad(deg)) * r, cy - Math.cos(rad(deg)) * r];

function annulus(cx, cy, r1, r2) {
  return `M ${f(cx - r2)} ${f(cy)} a ${r2} ${r2} 0 1 0 ${2 * r2} 0 a ${r2} ${r2} 0 1 0 ${-2 * r2} 0 Z ` +
    `M ${f(cx - r1)} ${f(cy)} a ${r1} ${r1} 0 1 1 ${2 * r1} 0 a ${r1} ${r1} 0 1 1 ${-2 * r1} 0 Z`;
}

export function defsPortal() {
  return `<defs>
    <radialGradient id="pt-piedra" cx="0.38" cy="0.3" r="0.9"><stop offset="0" stop-color="${P.piedraHi}"/><stop offset="0.55" stop-color="${P.piedra}"/><stop offset="1" stop-color="${P.piedraSombra}"/></radialGradient>
    <radialGradient id="pt-agua" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="${P.agua[0]}"/><stop offset="0.22" stop-color="${P.agua[1]}"/><stop offset="0.5" stop-color="${P.agua[2]}"/><stop offset="0.8" stop-color="${P.agua[3]}"/><stop offset="1" stop-color="${P.agua[4]}"/></radialGradient>
    <radialGradient id="pt-resplandor" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#ffffff" stop-opacity="1"/><stop offset="0.35" stop-color="#ffffff" stop-opacity="0.75"/><stop offset="1" stop-color="#bff6ff" stop-opacity="0"/></radialGradient>
    <radialGradient id="pt-oscuro" cx="0.5" cy="0.45" r="0.6"><stop offset="0" stop-color="#1b1840"/><stop offset="1" stop-color="#06050f"/></radialGradient>
    <radialGradient id="pt-remolino" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#7fe3ff" stop-opacity="0.55"/><stop offset="0.7" stop-color="#3b6dff" stop-opacity="0.25"/><stop offset="1" stop-color="#1a1050" stop-opacity="0"/></radialGradient>
    <radialGradient id="pt-luz" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${P.luzHi}"/><stop offset="0.5" stop-color="${P.luz}"/><stop offset="1" stop-color="${P.luz}" stop-opacity="0"/></radialGradient>
  </defs>`;
}

// ------------------------------------------------------------------ piezas
/** Pedestal de piedra con dos escalones. */
function pedestal() {
  let o = '';
  o += rect(-96, -22, 192, 22, 4, P.piedraSombra, P.line, 3);
  o += rect(-96, -22, 192, 6, 3, P.piedraHi, null, 0, 'opacity="0.5"');
  o += rect(-74, -44, 148, 24, 4, P.piedra, P.line, 3);
  o += rect(-74, -44, 148, 6, 3, P.piedraHi, null, 0, 'opacity="0.5"');
  for (const x of [-60, -20, 20, 60]) o += rect(x - 1, -40, 2, 16, 1, P.line, null, 0, 'opacity="0.4"');
  // soportes que sujetan el anillo
  o += `<path d="M -60 -44 L -44 -78 L -28 -78 L -36 -44 Z" fill="${P.piedraSombra}" stroke="${P.line}" stroke-width="3" stroke-linejoin="round"/>`;
  o += `<path d="M 60 -44 L 44 -78 L 28 -78 L 36 -44 Z" fill="${P.piedraSombra}" stroke="${P.line}" stroke-width="3" stroke-linejoin="round"/>`;
  return o;
}

/** Constelaciones grabadas entre cada par de luces. activo = brillan en cian. */
function constelaciones(cx, cy, activo) {
  let o = '';
  const R = rng(7);
  for (let s = 0; s < 12; s++) {
    const base = s * 30 + 15;
    const n = 3 + Math.floor(R() * 2);
    const pts = Array.from({ length: n }, () => pt(cx, cy, GEO.rIn + 4 + R() * (GEO.rGiro - GEO.rIn - 8), base - 11 + R() * 22));
    const col = activo ? P.grabadoLuz : P.grabado;
    o += `<path d="${pts.map((p, i) => `${i ? 'L' : 'M'} ${f(p[0])} ${f(p[1])}`).join(' ')}" stroke="${col}" stroke-width="1.4" fill="none" opacity="${activo ? 0.85 : 0.7}"/>`;
    pts.forEach(([x, y], i) => { o += circ(x, y, i === 0 ? 2.2 : 1.5, col, null, 0, `opacity="${activo ? 1 : 0.8}"`); });
  }
  return o;
}

/**
 * Luz horaria i (0..LUCES-1, 0 = las 12, en sentido horario).
 * Forma de TRAPECIO SIMÉTRICO: el lado largo mira al centro del portal y el corto hacia fuera.
 * Encendida: ámbar con borde rojo.
 */
function luzHoraria(cx, cy, i, encendida) {
  const deg = (i * 360) / LUCES;
  const [x, y] = pt(cx, cy, GEO.rLuz, deg);
  // en coordenadas locales, -y apunta hacia fuera del anillo y +y hacia el centro
  const trap = (wOut, wIn, hOut, hIn) => `M ${-wOut} ${hOut} L ${wOut} ${hOut} L ${wIn} ${hIn} L ${-wIn} ${hIn} Z`;
  let o = '';
  // carcasa que sujeta la luz (sobresale del anillo)
  const housing = `<path d="${trap(9, 17, -15, 13)}" fill="${P.piedraSombra}" stroke="${P.line}" stroke-width="2.5" stroke-linejoin="round"/>` +
    `<path d="M -9 -15 L 9 -15" stroke="${P.piedraHi}" stroke-width="2.5" opacity="0.6"/>`;
  const lamp = `<path d="${trap(5.5, 12.5, -10, 8.5)}" fill="${encendida ? 'url(#pt-luz)' : P.luzApagada}" stroke="${encendida ? P.bordeLuz : P.line}" stroke-width="${encendida ? 2.2 : 1.6}" stroke-linejoin="round"/>` +
    (encendida ? `<path d="M 0 -8 L 0 6" stroke="${P.luzHi}" stroke-width="1.2" opacity="0.8"/>` : '');
  if (encendida) o += circ(x, y, 20, 'url(#pt-luz)', null, 0, 'opacity="0.55"');
  o += g(`translate(${f(x)} ${f(y)}) rotate(${f(deg)})`, housing + lamp);
  return o;
}

/** Superficie central "de agua" con resplandor. frame 0..3 mueve las ondas. */
function horizonte(cx, cy, frame, intensidad = 1) {
  const r = GEO.rHorizon;
  const clip = nid('hc'), filt = nid('hf'), caus = nid('ca');
  let o = `<clipPath id="${clip}"><circle cx="${f(cx)}" cy="${f(cy)}" r="${r}"/></clipPath>`;
  // ondas: anillos concéntricos deformados con ruido (aspecto de agua)
  o += `<filter id="${filt}" x="-20%" y="-20%" width="140%" height="140%">
    <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="2" seed="${3 + frame * 11}" result="n"/>
    <feDisplacementMap in="SourceGraphic" in2="n" scale="${9 + frame}" xChannelSelector="R" yChannelSelector="G"/>
  </filter>`;
  // cáusticas: el ruido "turbulence" tiene valores casi 0 en venas finas; invertirlo da una red de líneas brillantes
  o += `<filter id="${caus}" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="turbulence" baseFrequency="0.055" numOctaves="1" seed="${21 + frame * 7}" result="t"/>
    <feColorMatrix in="t" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  -7 0 0 0 1.35"/>
  </filter>`;
  let inner = circ(cx, cy, r, 'url(#pt-agua)');
  // anillos de onda
  let rings = '';
  for (let i = 0; i < 8; i++) {
    const rr = 10 + ((i * 9 + frame * 2.4) % 66);
    rings += circ(cx, cy, rr, 'none', '#ffffff', 2.2, `opacity="${f(0.15 + 0.35 * (1 - rr / 70))}"`);
  }
  inner += `<g filter="url(#${filt})">${rings}</g>`;
  inner += `<rect x="${f(cx - r)}" y="${f(cy - r)}" width="${2 * r}" height="${2 * r}" filter="url(#${caus})" opacity="${f(0.7 * Math.min(1, intensidad))}"/>`;
  // fuerte luz central + rayos
  inner += circ(cx, cy, r * 0.75, 'url(#pt-resplandor)', null, 0, `opacity="${f(0.95 * intensidad)}"`);
  for (let k = 0; k < 8; k++) {
    const a = k * 45 + frame * 6;
    const [x1, y1] = pt(cx, cy, 8, a), [x2, y2] = pt(cx, cy, r * (k % 2 ? 0.55 : 0.8), a);
    inner += `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="#ffffff" stroke-width="${k % 2 ? 1.5 : 2.5}" opacity="${f(0.45 * intensidad)}" stroke-linecap="round"/>`;
  }
  inner += circ(cx, cy, 9, '#ffffff');
  // sombra del borde para dar profundidad
  inner += circ(cx, cy, r - 2, 'none', '#0b1a5a', 6, 'opacity="0.45"');
  o += `<g clip-path="url(#${clip})">${inner}</g>`;
  return o;
}

/**
 * Portal Estelar.
 * Opciones:
 *  estado: 'apagado' | 'activando' | 'activo' | 'entrando'
 *  luces: 0..LUCES encendidas (sentido horario desde las 12). Por defecto: 0, o todas si activo.
 *  giro: grados que ha girado el anillo interior (gira mientras se encienden las luces)
 *  frame: 0..3 (animación de la superficie)
 *  sinBase: omite el pedestal
 */
export function portal(o = {}) {
  const p = portalPartes(o);
  const out = p.glow + p.pedestal + p.interior + p.outer + g(`rotate(${f(o.giro || 0)} 0 ${GEO.cy})`, p.inner) + p.grooves + p.lights + p.flash;
  return { svg: out, top: GEO.cy - GEO.rOut - 16 };
}

/**
 * Capas separadas para el juego (el anillo interior se rota como sprite aparte):
 *  'fondo'    → lo que se ve por dentro del anillo (agua, oscuro o remolino)
 *  'interior' → el anillo interior con constelaciones, sin rotar
 *  'frente'   → pedestal + anillo exterior + ranuras + luces
 * Todas comparten el mismo sistema de coordenadas que portal().
 */
export function portalCapa(capa, o = {}) {
  const p = portalPartes(o);
  const svg = capa === 'fondo' ? p.interior : capa === 'interior' ? p.inner : p.pedestal + p.outer + p.grooves + p.lights;
  return { svg, top: GEO.cy - GEO.rOut - 16 };
}

function portalPartes(o = {}) {
  const estado = o.estado || 'activo';
  const activo = estado === 'activo' || estado === 'entrando';
  const luces = o.luces ?? (activo ? LUCES : 0);
  const fr = o.frame || 0;
  const { cy, rOut, rIn } = GEO, cx = 0;
  const parts = { glow: '', pedestal: '', interior: '', outer: '', inner: '', grooves: '', lights: '', flash: '' };
  let out = '';
  // resplandor exterior cuando está activo
  if (activo) parts.glow = circ(cx, cy, rOut + 26, 'url(#pt-luz)', null, 0, 'opacity="0.18"');
  if (!o.sinBase) parts.pedestal = pedestal();
  // interior
  if (activo) out += horizonte(cx, cy, fr, estado === 'entrando' ? 1.4 : 1);
  else {
    out += circ(cx, cy, rIn, 'url(#pt-oscuro)');
    // estrellas lejanas vistas a través del anillo
    const R = rng(3);
    for (let i = 0; i < 22; i++) { const [x, y] = pt(cx, cy, R() * 62, R() * 360); out += circ(x, y, 0.6 + R() * 1.1, '#ffffff', null, 0, `opacity="${f(0.3 + R() * 0.5)}"`); }
    if (estado === 'activando') {
      // remolino tenue que crece con las luces encendidas
      const k = luces / LUCES;
      out += circ(cx, cy, rIn * (0.3 + 0.7 * k), 'url(#pt-remolino)');
      for (let i = 0; i < 3; i++) out += `<path d="M ${f(cx)} ${f(cy)} m ${f(-20 - i * 14)} 0 a ${20 + i * 14} ${20 + i * 14} 0 0 1 ${f(40 + i * 28)} 0" stroke="#7fe3ff" stroke-width="2" fill="none" opacity="${f(0.2 + 0.4 * k)}" transform="rotate(${fr * 25 + i * 60} ${cx} ${cy})"/>`;
    }
  }
  parts.interior = out;
  out = '';
  const { rGiro } = GEO;
  // anillo exterior (fijo): sostiene las luces
  out += `<path d="${annulus(cx, cy, rGiro, rOut)}" fill="url(#pt-piedra)" fill-rule="evenodd" stroke="${P.line}" stroke-width="3.5"/>`;
  out += `<path d="${annulus(cx, cy, rOut - 5, rOut)}" fill="${P.piedraHi}" fill-rule="evenodd" opacity="0.55"/>`;
  for (let i = 0; i < 24; i++) {
    const [x1, y1] = pt(cx, cy, rGiro + 2, i * 15 + 7.5), [x2, y2] = pt(cx, cy, rOut - 6, i * 15 + 7.5);
    out += `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="${P.ranura}" stroke-width="1.6" opacity="0.6"/>`;
  }
  parts.outer = out;
  // anillo interior (gira): constelaciones grabadas
  let inner = `<path d="${annulus(cx, cy, rIn, rGiro - 2)}" fill="${P.piedra}" fill-rule="evenodd" stroke="${P.line}" stroke-width="2.5"/>`;
  inner += `<path d="${annulus(cx, cy, rIn, rIn + 5)}" fill="${P.piedraSombra}" fill-rule="evenodd"/>`;
  inner += `<path d="${annulus(cx, cy, rGiro - 6, rGiro - 2)}" fill="${P.piedraHi}" fill-rule="evenodd" opacity="0.45"/>`;
  for (let i = 0; i < 36; i++) {
    const [x1, y1] = pt(cx, cy, rIn + 5, i * 10 + 5), [x2, y2] = pt(cx, cy, rGiro - 6, i * 10 + 5);
    inner += `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="${P.ranura}" stroke-width="1.3" opacity="0.55"/>`;
  }
  // marca de referencia: deja ver que el anillo gira
  const [mx, my] = pt(cx, cy, (rIn + rGiro) / 2, 0);
  inner += `<path d="M ${f(mx - 4)} ${f(my + 3)} L ${f(mx + 4)} ${f(my + 3)} L ${f(mx)} ${f(my - 4)} Z" fill="${P.grabadoLuz}" opacity="${activo || luces > 0 ? 1 : 0.5}"/>`;
  inner += constelaciones(cx, cy, activo || luces > 0);
  parts.inner = inner;
  // ranura entre anillos
  parts.grooves = circ(cx, cy, rGiro - 1, 'none', P.line, 3) + circ(cx, cy, rIn, 'none', P.line, 2.5);
  for (let i = 0; i < LUCES; i++) parts.lights += luzHoraria(cx, cy, i, i < luces);
  // destello al entrar
  if (estado === 'entrando') {
    parts.flash = circ(cx, cy, rOut + 40, 'url(#pt-resplandor)', null, 0, 'opacity="0.85"') +
      ell(cx, cy, rOut + 70, 10, '#ffffff', null, 0, 'opacity="0.7"');
  }
  return parts;
}
