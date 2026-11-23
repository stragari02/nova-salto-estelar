// Hojas de diseño de los jefes (backlog P2-15).  Uso:  node arte/jefes/generar.mjs
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { f, rect, circ, g, text, defs as defsNova, side as novaSide, PROPORCIONES } from '../personajePrincipal/nova-arte.mjs';
import { PALETA, defsEnemigos } from '../enemigos/enemigos-arte.mjs';
import { defsJefes, guardian, rodillo, martillo, onda, espectro, orbe, capitan, almirante, bomba, tanque, mortero, rey, escombro } from './jefes-arte.mjs';
const DIR = dirname(fileURLToPath(import.meta.url));

function doc(W, H, title, subtitle, body) {
  let grid = '';
  for (let x = 0; x <= W; x += 40) grid += `<line x1="${x}" y1="0" x2="${x}" y2="${H}" stroke="#e4e0f4" stroke-width="1"/>`;
  for (let y = 0; y <= H; y += 40) grid += `<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="#e4e0f4" stroke-width="1"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Segoe UI, Trebuchet MS, sans-serif">
${defsNova()}${defsEnemigos()}${defsJefes()}
<rect width="${W}" height="${H}" fill="#f4f2fb"/>${grid}
${text(40, 58, title, 34, '#1c2350', 'font-weight="800"')}
${text(40, 88, subtitle, 17, '#5a5f8f')}
<rect x="40" y="100" width="120" height="4" rx="2" fill="${PALETA.accent}"/>
${body}
${text(W - 40, H - 18, 'NOVA · Salto Estelar — jefes del Imperio Gremlin, diseño original', 13, '#9a9cc0', 'text-anchor="end"')}
</svg>`;
}
const place = (fig, x, y, sc) => g(`translate(${f(x)} ${f(y)}) scale(${f(sc)})`, fig.svg);
const label = (x, y, s, size = 16) => text(x, y, s, size, '#1c2350', 'text-anchor="middle" font-weight="700"');
const card = (x, y, w, h, fill = '#ffffff') => rect(x, y, w, h, 18, fill, '#d8d4ee', 2);
const sec = (x, y, s) => text(x, y, s, 19, '#1c2350', 'font-weight="800"');
const notes = (x, y, list, size = 14) => list.map((t, k) => circ(x + 6, y + k * 25 - 5, 4, PALETA.accent) + text(x + 18, y + k * 25, t, size, '#3a3f70')).join('');
function cell(x, y, w, h, fig, sc, name, groundOff = 48) {
  const ground = y + h - groundOff;
  return card(x, y, w, h) + `<line x1="${x + 18}" y1="${ground}" x2="${x + w - 18}" y2="${ground}" stroke="#d0cce8" stroke-width="2"/>` + place(fig, x + w / 2, ground, sc) + label(x + w / 2, y + h - 16, name);
}
const CW = 230, CH = 290, NW = 480;
/** Fila: hasta 4 poses + tarjeta de notas a la derecha. */
function row(y, title, cells, list, ficha) {
  let s = sec(40, y - 12, title);
  cells.forEach(([fig, sc, name], i) => { s += cell(40 + i * (CW + 10), y, CW, CH, fig, sc, name); });
  const nx = 40 + 4 * (CW + 10);
  s += card(nx, y, NW, CH, '#fbfaff');
  s += text(nx + 22, y + 34, ficha, 15, PALETA.accent, 'font-weight="800"');
  s += notes(nx + 24, y + 68, list, 14);
  return s;
}

function hojaFortalezas() {
  let b = '';
  b += row(140, 'Guardián Gremlin — fortalezas de los mundos 1 y 2', [
    [guardian({ pose: 'andar0' }), 1.15, 'Andar'], [guardian({ pose: 'andar1' }), 1.15, 'Andar 2'], [guardian({ pose: 'salto' }), 1.15, 'Salto'], [guardian({ destruido: true }), 1.15, 'Derrotado'],
  ], ['Camina hacia Nova y salta cada ~2,6 s.', 'Cada golpe lo hace más rápido.', 'Es el jefe de aprendizaje: sin ataques a distancia.', 'Escudo frontal: solo decorativo (no bloquea).'], 'Vida 2 (mundo 1) · 3 (mundo 2) · 56 × 60 px');
  b += row(490, 'Rodillo Gremlin — fortalezas de los mundos 3 y 4', [
    [rodillo({ pose: 'pie' }), 1.3, 'De pie'], [rodillo({ pose: 'bola' }), 1.3, 'Enrollado (rueda)'], [rodillo({ pose: 'mareado' }), 1.3, 'Mareado'], [rodillo({ pose: 'bola', frame: 1 }), 1.3, 'Rueda (2)'],
  ], ['Se enrolla y rueda de pared a pared (rápido).', 'Enrollado: los pinchos hieren; no se le puede pisar.', 'Al chocar con la pared queda mareado 1,4 s:', 'ese es el momento de pisarlo. Plasma: rebota.', 'A veces rueda dando saltos (hay que pasar por debajo).'], 'Vida 3 · 60 × 56 px');
  b += row(840, 'Martillo Gremlin — fortalezas de los mundos 5 y 6', [
    [martillo({ pose: 'pie' }), 0.86, 'Mazo al hombro'], [martillo({ pose: 'salto' }), 0.86, 'Salto'], [martillo({ pose: 'golpe' }), 0.86, 'Golpe al suelo'], [onda(), 1.8, 'Onda de choque'],
  ], ['Da un gran salto hacia donde está Nova.', 'Al caer golpea el suelo: tiembla la pantalla y salen', 'dos ondas de choque por el suelo (izquierda y derecha).', 'Hay que saltar las ondas. Tras el golpe se queda', 'quieto 0,8 s: buen momento para pisarlo.'], 'Vida 3 · 64 × 70 px');
  b += row(1190, 'Espectro Gremlin — fortalezas de los mundos 7 y 8', [
    [espectro({ pose: 'flota' }), 1.0, 'Flota'], [espectro({ pose: 'desvanece' }), 1.0, 'Se desvanece'], [espectro({ pose: 'conjura' }), 1.0, 'Conjura orbes'], [orbe(), 2.2, 'Orbe'],
  ], ['Flota a media altura y se desvanece (intocable).', 'Reaparece en uno de 3 puntos de la arena', '(se ve un brillo 0,5 s antes) y lanza 3 orbes lentos.', 'Justo al reaparecer es vulnerable 1,2 s: pisarlo', 'o dispararle. Con poca vida lanza 5 orbes.'], 'Vida 3 (mundo 7) · 4 (mundo 8) · 52 × 72 px');
  return doc(1520, 1560, 'Jefes de fortaleza — propuesta', 'Un jefe distinto cada dos mundos: Guardián · Rodillo · Martillo · Espectro', b);
}

function hojaNavesCastillo() {
  let b = '';
  b += row(140, 'Capitán Gremlin — naves de los mundos 1 a 3', [
    [capitan({ pose: 'andar0' }), 1.15, 'Andar'], [capitan({ pose: 'andar1' }), 1.15, 'Andar 2'], [capitan({ pose: 'disparo' }), 1.15, 'Disparo'], [capitan({ destruido: true }), 1.15, 'Derrotado'],
  ], ['Persigue a Nova, salta y dispara con el brazo-cañón.', 'Mundo 3: dispara ráfagas de 2.', 'Rediseño del actual con la estética de los enemigos.'], 'Vida 3 · 64 × 78 px');
  b += row(490, 'Almirante Jet — naves de los mundos 4 a 6', [
    [almirante({ pose: 'vuelo' }), 0.95, 'Vuela'], [almirante({ pose: 'bomba' }), 0.95, 'Suelta bomba'], [almirante({ pose: 'agotado' }), 0.95, 'Agotado (en el suelo)'], [bomba(), 2.0, 'Bomba'],
  ], ['Vuela de lado a lado por encima de la arena.', 'Suelta 3 bombas que rebotan 2 veces y estallan.', 'Luego aterriza agotado 2 s (mochila humeando):', 'solo entonces se le puede pisar. El plasma lo derriba', 'también en vuelo (1 golpe y aterriza).'], 'Vida 3 · 64 × 76 px');
  b += row(840, 'Comandante Tanque — naves de los mundos 7 y 8', [
    [tanque({ pose: 'avanza0' }), 0.8, 'Avanza'], [tanque({ pose: 'dispara' }), 0.8, 'Mortero'], [tanque({ pose: 'escotilla' }), 0.8, 'Abre la escotilla'], [mortero(), 2.0, 'Proyectil de mortero'],
  ], ['Avanza y retrocede; la oruga hiere al tocarla.', 'Dispara morteros en arco hacia donde está Nova.', 'Cada 2 disparos abre la escotilla 1,5 s para mirar:', 'pisar al comandante = 1 golpe. Plasma: no le hace nada.', 'Con 2 de vida embiste a toda velocidad.'], 'Vida 4 · 96 × 66 px');
  b += row(1190, 'Rey Gremlin — castillo (dos fases)', [
    [rey({ fase: 1 }), 0.85, 'Fase 1'], [rey({ fase: 1, frame: 1 }), 0.85, 'Fase 1 (andar)'], [rey({ fase: 2 }), 0.85, 'Fase 2: sin capa'], [escombro(), 2.0, 'Escombro'],
  ], ['Fase 1 (3 golpes): disparo en abanico y refuerzos.', 'Al perder la capa grita, la pantalla tiembla y empieza', 'la fase 2 (2 golpes): núcleo al rojo, más rápido;', 'salta alto y al caer lanza dos ondas de choque y hace', 'caer escombros del techo (su sombra avisa).'], 'Vida 3 + 2 · 92 × 104 px');
  return doc(1520, 1560, 'Jefes de nave y del castillo — propuesta', 'Capitán · Almirante Jet · Comandante Tanque · Rey Gremlin con segunda fase', b);
}

function hojaReparto() {
  let b = '';
  const y = 140, sh = 420, gy = y + sh - 50;
  b += sec(40, y - 12, 'Todos juntos a escala real ×2, con Nova pequeña');
  b += rect(40, y, 1440, sh, 18, '#120d33', '#3a2f7a', 2);
  b += `<clipPath id="rp"><rect x="40" y="${y}" width="1440" height="${sh}" rx="18"/></clipPath><g clip-path="url(#rp)">`;
  b += rect(40, gy, 1440, 50, 0, '#3e3e62') + rect(40, gy, 1440, 6, 0, '#9aa2cc');
  const nova = novaSide('estandar', PROPORCIONES.pequena, 'reposo', { noShadow: true });
  b += place(nova, 90, gy, 80 / -nova.top);   // Nova pequeña: 40 px de juego = 80 unidades
  const lineup = [[guardian(), 190], [rodillo(), 330], [martillo(), 490], [espectro(), 640], [capitan(), 780], [almirante(), 930], [tanque(), 1110], [rey({ fase: 2 }), 1360]];
  const names = ['Guardián', 'Rodillo', 'Martillo', 'Espectro', 'Capitán', 'Almirante', 'Tanque', 'Rey (fase 2)'];
  lineup.forEach(([fig, x], i) => { b += place(fig, x, gy, 1) + text(x, gy + 34, names[i], 15, '#ffffff', 'text-anchor="middle" font-weight="700"'); });
  b += text(90, gy + 34, 'Nova', 15, '#ffffff', 'text-anchor="middle" font-weight="700"');
  b += `</g>`;
  // tabla de reparto
  const ty = 620;
  b += sec(40, ty - 12, 'Reparto por mundo');
  b += card(40, ty, 1440, 380);
  const cols = [70, 300, 720, 1110];
  const head = ['Mundo', 'Fortalezas', 'Nave(s)', 'Otros'];
  head.forEach((h, i) => { b += text(cols[i], ty + 42, h, 16, PALETA.accent, 'font-weight="800"'); });
  const rows = [
    ['1 · Pradera', 'Guardián (2 golpes)', 'Capitán', ''],
    ['2 · Desierto', 'Guardián (3 golpes)', 'Capitán', ''],
    ['3 · Océano', 'Rodillo (las dos)', 'Capitán (ráfagas de 2)', ''],
    ['4 · Gigante','Rodillo (las dos)', 'Almirante Jet', ''],
    ['5 · Cielo', 'Martillo (las dos)', 'Almirante Jet', ''],
    ['6 · Hielo', 'Martillo (las tres)', 'Almirante Jet (4 bombas)', ''],
    ['7 · Jungla','Espectro (3 golpes)', 'Comandante Tanque', ''],
    ['8 · Núcleo', 'Espectro (4 golpes)', 'Tanques: Comandante Tanque · Flotas: Almirante Jet', 'Castillo: Rey Gremlin (2 fases)'],
  ];
  rows.forEach((r, k) => {
    const yy = ty + 80 + k * 36;
    if (k % 2 === 0) b += rect(54, yy - 24, 1412, 34, 8, '#f4f2fb');
    r.forEach((c, i) => { b += text(cols[i], yy, c, 15, '#2a2f60', i === 0 ? 'font-weight="700"' : ''); });
  });
  b += card(40, 1040, 1440, 150, '#fbfaff');
  b += notes(70, 1080, [
    'Los niveles no cambian: X (fortaleza) e Y (nave) eligen el jefe según el mundo; Z sigue siendo el Rey.',
    'Todos mantienen las reglas actuales: parpadean invulnerables tras cada golpe, la barra de vida y el portal al caer.',
    'El campo de fuerza los empuja sin quitar vida. Música de jefe al despertar; el bot solo llega a la arena (no cambia).',
    'Cada jefe tiene un momento claro para golpearlo (mareado, agotado, escotilla, al reaparecer…), señalado por su pose.',
  ], 15);
  return doc(1520, 1240, 'Reparto de jefes — propuesta', 'Ocho jefes distintos en lugar de tres, con su escala real y en qué mundo aparece cada uno', b);
}

writeFileSync(join(DIR, '01-fortalezas.svg'), hojaFortalezas(), 'utf8');
writeFileSync(join(DIR, '02-naves-castillo.svg'), hojaNavesCastillo(), 'utf8');
writeFileSync(join(DIR, '03-reparto.svg'), hojaReparto(), 'utf8');
console.log('escrito 01-fortalezas.svg, 02-naves-castillo.svg, 03-reparto.svg');
