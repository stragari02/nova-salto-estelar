// POWER-UPS de Nova (SVG paramétrico, igual que nova-arte.mjs). Lo usan generar.mjs (hojas de diseño)
// y, una vez aprobado, el juego web (sprites).
//
//  · Traje de combate   (código: 'crystal', antes Cristal Estelar) → Nova grande con armadura blanca.
//  · Robot compañero ECO (código: 'flower', antes Flor Estelar)    → dispara él; el traje pasa a negro metálico.
//  · Campo de fuerza    (nuevo: 'shield')                          → burbuja de paneles hexagonales, 5 s.
// Todas las figuras tienen el origen (0,0) en el suelo, centradas; `top` = punto más alto (negativo).
import { f, rect, circ, ell, g } from '../personajePrincipal/nova-arte.mjs';

export const PALETA_PU = {
  blanco: '#fbfcff', placa: '#e4e8f8', sombra: '#c9cfe8', linea: '#1c2350', cian: '#38d6ff', cianLuz: '#7ff6ff',
  negro: '#0a0c18', negroMet: '#3a4060', rojo: '#ff2b6a',
  campo: '#2fa8ff', campoLuz: '#9ae4ff', campoBorde: '#1460ff',
};
const P = PALETA_PU;

export function defsPowerups() {
  return `<defs>
  <radialGradient id="pu-glow"><stop offset="0" stop-color="#ffffff"/><stop offset="0.45" stop-color="${P.cianLuz}"/><stop offset="1" stop-color="${P.cian}" stop-opacity="0"/></radialGradient>
  <radialGradient id="eco-body" cx="0.32" cy="0.26" r="0.9"><stop offset="0" stop-color="#7a84b0"/><stop offset="0.25" stop-color="#2c3150"/><stop offset="0.7" stop-color="#121528"/><stop offset="1" stop-color="#05060f"/></radialGradient>
  <radialGradient id="eco-pod" cx="0.35" cy="0.3" r="0.9"><stop offset="0" stop-color="#6a74a0"/><stop offset="0.5" stop-color="#1c2038"/><stop offset="1" stop-color="#05060f"/></radialGradient>
  <radialGradient id="campo-fill" cx="0.5" cy="0.5" r="0.5"><stop offset="0.55" stop-color="${P.campo}" stop-opacity="0.06"/><stop offset="0.92" stop-color="${P.campo}" stop-opacity="0.28"/><stop offset="1" stop-color="${P.campoLuz}" stop-opacity="0.55"/></radialGradient>
  <linearGradient id="hover-beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${P.cianLuz}" stop-opacity="0.8"/><stop offset="1" stop-color="${P.cian}" stop-opacity="0"/></linearGradient>
  </defs>`;
}

/** Peana flotante con anillo de luz (los objetos NO se mueven: solo flotan en su sitio). */
function peana(w = 30) {
  return ell(0, -4, w, 6, P.linea, null, 0, 'opacity="0.25"') +
    ell(0, -10, w * 0.8, 5, 'none', P.cian, 2.5, 'opacity="0.8"') +
    ell(0, -10, w * 0.5, 3, P.cianLuz, null, 0, 'opacity="0.5"');
}

// ------------------------------------------------------------------ piezas de la armadura
/** Peto con núcleo de energía. */
export function piezaPeto(x = 0, y = 0, s = 1) {
  return g(`translate(${f(x)} ${f(y)}) scale(${f(s)})`,
    `<path d="M -22 -16 L 22 -16 L 18 10 L 0 18 L -18 10 Z" fill="${P.placa}" stroke="${P.linea}" stroke-width="3" stroke-linejoin="round"/>` +
    rect(-14, 4, 28, 3.5, 1.5, P.sombra) +
    circ(0, -4, 8.5, P.negroMet, P.linea, 2.5) + circ(0, -4, 6, 'url(#pu-glow)') + circ(0, -4, 2.4, '#ffffff') +
    ell(-12, -11, 6, 2.5, '#ffffff', null, 0, 'opacity="0.7"'));
}
/** Hombrera. */
export function piezaHombro(x = 0, y = 0, s = 1, flip = 1) {
  return g(`translate(${f(x)} ${f(y)}) scale(${f(s * flip)} ${f(s)})`,
    ell(0, 0, 13, 10, P.placa, P.linea, 3) + `<path d="M -9 4 Q 0 10 9 4" stroke="${P.cian}" stroke-width="2.2" fill="none"/>` + ell(-4, -4, 4, 2.2, '#ffffff', null, 0, 'opacity="0.7"'));
}
/** Guantelete. */
export function piezaGuante(x = 0, y = 0, s = 1) {
  return g(`translate(${f(x)} ${f(y)}) scale(${f(s)})`,
    rect(-10, -9, 20, 15, 5, P.negroMet, P.linea, 2.5) + rect(-6, -3, 12, 2.5, 1, P.cian) + circ(0, 10, 7.5, P.negroMet, P.linea, 2.5));
}
/** Rodillera / espinillera. */
export function piezaRodilla(x = 0, y = 0, s = 1) {
  return g(`translate(${f(x)} ${f(y)}) scale(${f(s)})`,
    rect(-8, -12, 16, 22, 6, P.placa, P.linea, 2.5) + circ(0, -10, 8, P.placa, P.linea, 2.5) + rect(-5, 2, 10, 2.5, 1, P.cian));
}
/** Placa de la mandíbula del casco. */
export function piezaCasco(x = 0, y = 0, s = 1) {
  return g(`translate(${f(x)} ${f(y)}) scale(${f(s)})`,
    rect(-18, -6, 36, 13, 6, P.placa, P.linea, 2.5) + rect(-3, -15, 6, 10, 3, P.cian, P.linea, 1.5));
}

// ------------------------------------------------------------------ objetos (como aparecen en el nivel)
/** Traje de combate: peto con hombreras y guanteletes flotando sobre una peana. frame 0-1 = destello. */
export function objetoTraje(frame = 0) {
  let o = peana(26);
  o += ell(0, -38, 34, 30, 'url(#pu-glow)', null, 0, `opacity="${frame ? 0.35 : 0.22}"`);
  o += piezaHombro(-24, -46, 0.75, 1) + piezaHombro(24, -46, 0.75, -1);
  o += piezaPeto(0, -38, 0.95);
  o += piezaGuante(-26, -24, 0.6) + piezaGuante(26, -24, 0.6);
  return { svg: o, top: -62 };
}

/** Campo de fuerza (objeto): emisor hexagonal azul eléctrico sobre una peana. */
export function objetoCampo(frame = 0) {
  let o = peana(24);
  o += hexagon(0, -36, 22, P.campo, 0.25, P.campoBorde, 3);
  o += hexagon(0, -36, 14, P.campoLuz, 0.45, P.campo, 2);
  o += hexagon(0, -36, 6, '#ffffff', 0.95, null, 0);
  for (let k = 0; k < 6; k++) {
    const a = Math.PI / 6 + (k * Math.PI) / 3, r0 = 26, r1 = frame ? 34 : 31;
    o += `<line x1="${f(Math.cos(a) * r0)}" y1="${f(-36 + Math.sin(a) * r0)}" x2="${f(Math.cos(a) * r1)}" y2="${f(-36 + Math.sin(a) * r1)}" stroke="${P.campoLuz}" stroke-width="2.5" stroke-linecap="round"/>`;
  }
  return { svg: o, top: -66 };
}

// ------------------------------------------------------------------ ECO, el robot compañero
/**
 * ECO (inspirado en la referencia: cuerpo redondo negro brillante, cara oscura con ojos de luz cian
 * en forma de rendija, dos brazos-cápsula con barras de luz y líneas de circuito cian; luces rojas).
 * Mira a la DERECHA. estado: 'flota' | 'dispara' | 'duerme'. frame 0-1 para la flotación.
 */
export function eco({ estado = 'flota', frame = 0 } = {}) {
  const fy = estado === 'duerme' ? 0 : frame ? -2 : 0;
  const cy = -40 + fy;
  const dorm = estado === 'duerme';
  let o = '';
  // haz de flotación
  if (!dorm) o += `<path d="M -10 ${f(cy + 22)} L 10 ${f(cy + 22)} L 16 ${f(-2)} L -16 ${f(-2)} Z" fill="url(#hover-beam)" opacity="${frame ? 0.55 : 0.4}"/>`;
  else o += ell(0, -3, 22, 4, P.linea, null, 0, 'opacity="0.25"');
  // brazo trasero
  o += g(`translate(-24 ${f(cy + 8)}) rotate(${dorm ? 30 : 18})`,
    ell(0, 0, 13, 8, 'url(#eco-pod)', '#05060f', 2.5) + rect(-11, -2, 6, 4, 2, dorm ? '#2a3050' : P.cian));
  // cuerpo
  o += ell(0, cy, 30, 26, 'url(#eco-body)', '#05060f', 3);
  // placa superior trasera y circuitos cian
  o += `<path d="M -26 ${f(cy - 4)} Q -20 ${f(cy - 24)} 2 ${f(cy - 26)}" stroke="#4a5480" stroke-width="5" fill="none" stroke-linecap="round"/>`;
  const c = dorm ? '#24406a' : P.cian;
  o += `<path d="M -22 ${f(cy + 4)} L -12 ${f(cy + 4)} L -6 ${f(cy + 12)} L 4 ${f(cy + 12)}" stroke="${c}" stroke-width="2" fill="none"/>`;
  o += `<path d="M -18 ${f(cy - 14)} L -8 ${f(cy - 14)} L -4 ${f(cy - 8)}" stroke="${c}" stroke-width="2" fill="none"/>`;
  // cara oscura con los ojos
  o += ell(12, cy - 2, 17, 13, '#03040a', '#202640', 2);
  if (dorm) {
    o += rect(3, cy - 3, 8, 2, 1, '#2a4a70') + rect(15, cy - 3, 8, 2, 1, '#2a4a70');
  } else {
    o += ell(12, cy - 2, 16, 11, 'url(#pu-glow)', null, 0, 'opacity="0.25"');
    o += `<path d="M 3 ${f(cy - 5)} L 11 ${f(cy - 3)} L 10 ${f(cy)} L 3 ${f(cy - 2)} Z" fill="${P.cianLuz}"/>`;
    o += `<path d="M 15 ${f(cy - 3)} L 23 ${f(cy - 5)} L 23 ${f(cy - 2)} L 16 ${f(cy)} Z" fill="${P.cianLuz}"/>`;
  }
  // brillo del cuerpo y luces rojas
  o += ell(-10, cy - 14, 10, 5, '#ffffff', null, 0, 'opacity="0.35"');
  o += circ(-2, cy - 22, 2.6, dorm ? '#5a1a2a' : P.rojo) + rect(-20, cy + 10, 5, 2.5, 1, dorm ? '#5a1a2a' : P.rojo);
  // brazo delantero (cápsula con barra de luz en la punta); al disparar se estira hacia delante
  const ax = estado === 'dispara' ? 30 : 24, ar = estado === 'dispara' ? -4 : dorm ? -20 : -10;
  o += g(`translate(${ax} ${f(cy + 12)}) rotate(${ar})`,
    ell(0, 0, 15, 9, 'url(#eco-pod)', '#05060f', 2.5) + rect(8, -5, 6, 10, 3, dorm ? '#24406a' : P.cian) +
    rect(-8, -6, 8, 2, 1, dorm ? '#5a1a2a' : P.rojo));
  if (estado === 'dispara') o += circ(ax + 20, cy + 11, 9, 'url(#pu-glow)') + circ(ax + 20, cy + 11, 3.5, '#ffffff');
  return { svg: o, top: cy - 28 };
}

/**
 * ECO ×2 (PROPUESTA, pendiente de aprobación): versión mejorada, más fiel a la referencia.
 * Caparazón negro brillante por capas con bordes de luz cian, cara oscura con ojos-rendija en ángulo,
 * dos brazos-cápsula grandes con anillos de luz cian en la punta (los dos disparan) y luces rojas.
 * Mira a la DERECHA. estado: 'flota' | 'dispara'. frame 0-1.
 */
export function ecoX2({ estado = 'flota', frame = 0 } = {}) {
  const cy = -44 + (frame ? -2 : 0);
  const shoot = estado === 'dispara';
  let o = '';
  // haz de flotación
  o += `<path d="M -12 ${f(cy + 26)} L 12 ${f(cy + 26)} L 18 -2 L -18 -2 Z" fill="url(#hover-beam)" opacity="${frame ? 0.6 : 0.45}"/>`;
  // brazo trasero (también dispara): cápsula con anillo de luz
  const arm = (x, y, rot, front) => g(`translate(${f(x)} ${f(y)}) rotate(${rot})`,
    ell(0, 0, 17, 10.5, 'url(#eco-pod)', '#05060f', 2.5) +
    `<path d="M -10 -6 Q 0 -11 10 -6" stroke="${P.cian}" stroke-width="2" fill="none" opacity="${front ? 1 : 0.6}"/>` +
    rect(-12, 2, 6, 2.4, 1, P.rojo) +
    ell(14, 0, 4.5, 9, '#03040a', P.cian, 3) + ell(14, 0, 2.5, 6.5, P.cianLuz, null, 0, `opacity="${front ? 0.95 : 0.6}"`));
  o += arm(-20, cy - 2, shoot ? -6 : 12, false);
  // cuerpo: cúpula con capas de caparazón
  o += ell(0, cy, 32, 28, 'url(#eco-body)', '#05060f', 3);
  for (const [r0, op] of [[26, 0.9], [19, 0.75]]) {
    o += `<path d="M ${f(-r0)} ${f(cy + 6)} Q ${f(-r0 - 2)} ${f(cy - r0)} ${f(r0 * 0.25)} ${f(cy - r0 - 2)}" stroke="#3e4870" stroke-width="5" fill="none" stroke-linecap="round" opacity="${op}"/>`;
    o += `<path d="M ${f(-r0 + 2)} ${f(cy + 4)} Q ${f(-r0)} ${f(cy - r0 + 3)} ${f(r0 * 0.2)} ${f(cy - r0)}" stroke="${P.cian}" stroke-width="1.6" fill="none" opacity="${op}"/>`;
  }
  // circuitos y luces rojas
  o += `<path d="M -24 ${f(cy + 12)} L -12 ${f(cy + 12)} L -6 ${f(cy + 18)} L 6 ${f(cy + 18)}" stroke="${P.cian}" stroke-width="2" fill="none"/>`;
  o += circ(-4, cy - 25, 3, P.rojo) + rect(-22, cy + 16, 6, 2.5, 1, P.rojo) + circ(8, cy - 18, 1.8, P.rojo);
  // cara: placa oscura con borde de luz y ojos-rendija en ángulo
  o += ell(13, cy - 2, 18.5, 14, '#03040a', P.cian, 1.8);
  o += ell(13, cy - 2, 17, 12, 'url(#pu-glow)', null, 0, 'opacity="0.22"');
  o += `<path d="M 3 ${f(cy - 7)} L 12 ${f(cy - 3)} L 11 ${f(cy + 1)} L 3 ${f(cy - 3)} Z" fill="${P.cianLuz}"/>`;
  o += `<path d="M 16 ${f(cy - 3)} L 25 ${f(cy - 7)} L 25 ${f(cy - 3)} L 17 ${f(cy + 1)} Z" fill="${P.cianLuz}"/>`;
  o += ell(-12, cy - 15, 11, 5, '#ffffff', null, 0, 'opacity="0.35"');
  // brazo delantero
  o += arm(shoot ? 30 : 25, cy + 14, shoot ? -2 : -10, true);
  if (shoot) {
    o += circ(52, cy + 13, 10, 'url(#pu-glow)') + circ(52, cy + 13, 3.8, '#ffffff');
    o += circ(-2, cy - 6, 8, 'url(#pu-glow)', null, 0, 'opacity="0.8"');
  }
  return { svg: o, top: cy - 31 };
}

/**
 * ECO ×3 (PROPUESTA, pendiente de aprobación): el tercer ECO, dibujado a partir de la imagen de referencia del
 * robot (2026-11-29). Lo que la define:
 *  · cúpula única negra muy brillante (cabeza y cuerpo en una pieza), algo inclinada hacia delante, con un
 *    gran reflejo arriba y una luz roja cuadrada en lo alto;
 *  · visor oscuro abajo-delante con dos ojos-rendija cian inclinados hacia el centro (mirada decidida);
 *  · caparazón trasero segmentado: placas gris azulado con filos de luz cian y trazos cortos rojos;
 *  · brazos extendidos con articulaciones mecánicas visibles (hombro y codo) que terminan en cañones grandes
 *    con varias barras de luz cian apiladas en la boca y una luz roja.
 * Mira a la DERECHA. estado: 'flota' | 'dispara'. frame 0-1 para la flotación.
 */
export function ecoX3({ estado = 'flota', frame = 0 } = {}) {
  const cy = -46 + (frame ? -2 : 0);
  const shoot = estado === 'dispara';
  const steel = '#3e4870', steelHi = '#5a6694', joint = '#151a30';
  let o = '';
  // haz de flotación, más ancho
  o += `<path d="M -14 ${f(cy + 28)} L 14 ${f(cy + 28)} L 21 -2 L -21 -2 Z" fill="url(#hover-beam)" opacity="${frame ? 0.62 : 0.48}"/>`;

  /** Cañón: cápsula grande con filo cian, luz roja y boca con 3 barras de luz apiladas. */
  const cannon = (front) => {
    const lit = front ? 1 : 0.65;
    let c = ell(0, 0, 19, 11.5, 'url(#eco-pod)', '#05060f', 2.5);
    c += `<path d="M -13 -6.5 Q 0 -12.5 13 -6.5" stroke="${P.cian}" stroke-width="1.8" fill="none" opacity="${lit}"/>`;
    c += rect(-14, 3, 7, 2.4, 1, P.rojo) + circ(-4, -7.5, 1.6, P.rojo);
    // boca: anillo oscuro con 3 barras de luz cian
    c += ell(16, 0, 5.5, 10.5, '#03040a', P.cian, 2.2);
    for (const by of [-5.2, 0, 5.2]) c += rect(13.2, by - 1.3, 6, 2.6, 1.3, P.cianLuz, null, 0, `opacity="${front ? 0.95 : 0.6}"`);
    return c;
  };
  /** Brazo articulado: hombro → codo (piezas mecánicas) → cañón. */
  const arm = (sx, sy, ex, ey, rot, front) => {
    let a = `<path d="M ${f(sx)} ${f(sy)} L ${f(ex)} ${f(ey)}" stroke="${joint}" stroke-width="7" stroke-linecap="round"/>`;
    a += `<path d="M ${f(sx)} ${f(sy)} L ${f(ex)} ${f(ey)}" stroke="${steel}" stroke-width="3" stroke-linecap="round" opacity="0.8"/>`;
    a += circ(sx, sy, 5.5, joint, '#05060f', 1.5) + circ(sx, sy, 2.2, P.cian, null, 0, `opacity="${front ? 0.9 : 0.6}"`);
    a += circ(ex, ey, 4.5, joint, '#05060f', 1.5) + circ(ex, ey, 1.8, steelHi);
    a += g(`translate(${f(ex + 13)} ${f(ey)}) rotate(${rot})`, cannon(front));
    return a;
  };

  // brazo trasero (detrás de la cúpula, más alto)
  o += arm(-14, cy - 4, -30, cy - 14, shoot ? -4 : 8, false);
  // caparazón trasero segmentado (placas por detrás de la cúpula)
  for (const [k, op] of [[0, 1], [1, 0.9], [2, 0.8]]) {
    const r0 = 30 - k * 3, a0 = -14 - k * 8;
    const x1 = -r0 + a0 * 0.2, y1 = cy + 10 - k * 4;
    o += `<path d="M ${f(x1)} ${f(y1)} Q ${f(-r0 - 9 + k * 2)} ${f(cy - r0 * 0.55)} ${f(-6 - k * 6)} ${f(cy - r0 - 2 + k * 2)} L ${f(-2 - k * 6)} ${f(cy - r0 + 5 + k * 2)} Q ${f(-r0 + 2 + k * 2)} ${f(cy - r0 * 0.45)} ${f(x1 + 6)} ${f(y1 - 2)} Z" fill="${steel}" stroke="#05060f" stroke-width="2" stroke-linejoin="round" opacity="${op}"/>`;
    o += `<path d="M ${f(x1 + 1)} ${f(y1 - 3)} Q ${f(-r0 - 6 + k * 2)} ${f(cy - r0 * 0.55)} ${f(-5 - k * 6)} ${f(cy - r0 + 1 + k * 2)}" stroke="${P.cian}" stroke-width="1.4" fill="none" opacity="${op}"/>`;
  }
  // cúpula: cabeza y cuerpo en una pieza, inclinada hacia delante
  o += g(`rotate(-10 0 ${f(cy)})`,
    ell(0, cy, 31, 28, 'url(#eco-body)', '#05060f', 3) +
    // reflejo grande arriba y otro pequeño
    `<path d="M -20 ${f(cy - 12)} Q -12 ${f(cy - 26)} 6 ${f(cy - 26)}" stroke="#ffffff" stroke-width="4.5" fill="none" stroke-linecap="round" opacity="0.38"/>` +
    ell(-14, cy - 16, 5, 2.6, '#ffffff', null, 0, 'opacity="0.55"') +
    // luz roja cuadrada en lo alto
    rect(-3, cy - 27.5, 5, 5, 1, P.rojo) + rect(-1.8, cy - 26.3, 2.4, 2.4, 0.6, '#ffd0dc', null, 0, 'opacity="0.8"'));
  // trazos cortos rojos y líneas cian del caparazón sobre el costado
  o += `<path d="M -22 ${f(cy + 14)} L -12 ${f(cy + 14)} L -7 ${f(cy + 20)} L 4 ${f(cy + 20)}" stroke="${P.cian}" stroke-width="1.8" fill="none"/>`;
  o += rect(-27, cy - 2, 7, 2.2, 1, P.rojo) + rect(-24, cy + 4, 5, 2, 1, P.rojo, null, 0, 'opacity="0.85"');
  // visor oscuro abajo-delante, con filo cian, y ojos-rendija inclinados hacia el centro
  o += ell(15, cy + 6, 16.5, 12.5, '#03040a', '#1f2a52', 2);
  o += `<path d="M 2 ${f(cy - 2)} Q 15 ${f(cy - 9)} 30 ${f(cy + 1)}" stroke="${P.cian}" stroke-width="1.4" fill="none" opacity="0.75"/>`;
  o += ell(15, cy + 6, 15, 10, 'url(#pu-glow)', null, 0, 'opacity="0.2"');
  o += `<path d="M 4 ${f(cy + 1)} L 13 ${f(cy + 5)} L 12 ${f(cy + 8)} L 4 ${f(cy + 4)} Z" fill="${P.cianLuz}"/>`;
  o += `<path d="M 18 ${f(cy + 5)} L 27 ${f(cy + 1)} L 27 ${f(cy + 4)} L 19 ${f(cy + 8)} Z" fill="${P.cianLuz}"/>`;
  // brazo delantero (por delante, más bajo; el codo se ve bien separado del cuerpo)
  o += arm(8, cy + 17, 26, cy + 27, shoot ? -2 : -8, true);
  if (shoot) {
    // las dos bocas se encienden
    o += circ(61, cy + 26, 12, 'url(#pu-glow)') + circ(61, cy + 26, 4.2, '#ffffff');
    o += circ(5, cy - 15, 10, 'url(#pu-glow)', null, 0, 'opacity="0.85"') + circ(5, cy - 15, 3, '#ffffff', null, 0, 'opacity="0.8"');
  }
  return { svg: o, top: cy - 33 };
}

/** Robot compañero como objeto: ECO dormido sobre su peana (no se mueve hasta que Nova lo toca). */
export function objetoEco(frame = 0) {
  const e = eco({ estado: 'duerme' });
  let o = peana(28) + g('translate(0 -8)', e.svg);
  if (frame) o += circ(-2, -78, 3, P.rojo, null, 0, 'opacity="0.9"');   // luz de "dormido" que parpadea
  return { svg: o, top: e.top - 8 };
}

// ------------------------------------------------------------------ campo de fuerza (desplegado)
function hexagon(cx, cy, r, fill, fa, stroke, sw) {
  let d = '';
  for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + (k * Math.PI) / 3; d += `${k ? 'L' : 'M'}${f(cx + Math.cos(a) * r)} ${f(cy + Math.sin(a) * r)} `; }
  return `<path d="${d}Z" fill="${fill}" fill-opacity="${fa}"${stroke ? ` stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"` : ''}/>`;
}
/**
 * Burbuja de paneles hexagonales azul eléctrico, transparente. R = radio (unidades de dibujo).
 * frame 0-3: brillo que recorre los paneles. fin = true → parpadeo de los últimos segundos (más tenue).
 */
export function campo({ R = 60, frame = 0, fin = false } = {}) {
  const cy = -R, hex = R / 4.2, dx = hex * Math.sqrt(3), dy = hex * 1.5;
  const id = `cc${frame}${fin ? 'f' : ''}${Math.round(R)}`;
  let o = `<clipPath id="${id}"><circle cx="0" cy="${f(cy)}" r="${f(R)}"/></clipPath>`;
  o += circ(0, cy, R, 'url(#campo-fill)');
  let cells = '';
  for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) {
    const x = i * dx + (j % 2 ? dx / 2 : 0), y = cy + j * dy;
    const d = Math.hypot(x, y - cy);
    if (d > R + hex) continue;
    const lit = (i * 3 + j * 5 + frame * 7) % 11 === 0;
    const edge = d > R * 0.7;
    // líneas de conexión finas (revisión 2026-11-29: 1,2 → 0,7 px; celdas encendidas 2,2 → 1,4 px)
    cells += hexagon(x, y, hex * 0.92, lit ? P.campoLuz : P.campo, lit ? 0.45 : edge ? 0.16 : 0.06, P.campoLuz, lit ? 1.4 : 0.7);
  }
  o += `<g clip-path="url(#${id})" opacity="${fin ? 0.45 : 1}">${cells}</g>`;
  o += circ(0, cy, R, 'none', P.campoBorde, 2.5, `opacity="${fin ? 0.5 : 0.9}"`);
  o += circ(0, cy, R - 2.5, 'none', P.campoLuz, 1, 'opacity="0.8"');
  o += ell(-R * 0.35, cy - R * 0.5, R * 0.28, R * 0.12, '#ffffff', null, 0, `opacity="${fin ? 0.15 : 0.35}" transform="rotate(-30 ${f(-R * 0.35)} ${f(cy - R * 0.5)})"`);
  return { svg: o, top: cy - R };
}
