// Arte del Mapa Estelar: un fondo por mundo (según su "theme" en shared/worlds.json)
// y los retos como lugares del terreno: cráteres (niveles), fortalezas, naves y castillo.
// Igual que el resto del arte: se dibuja con Canvas 2D y se puede reemplazar con un PNG
// de la misma clave en public/assets/overrides.json.
import Phaser from 'phaser';

type Ctx = CanvasRenderingContext2D;

/** Tamaño del área de retos del mapa. */
export const MAP_W = 912;
export const MAP_H = 276;

function rng(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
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
function ell(c: Ctx, x: number, y: number, rx: number, ry: number, fill: string | CanvasGradient, rot = 0) {
  c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); c.fillStyle = fill; c.fill();
}
function rrect(c: Ctx, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r);
  c.closePath();
}
/** Ancho del fondo que se está dibujando (MAP_W, o más para los mundos anchos del mapa). */
let BW = MAP_W;
/** Cráter visto desde arriba: sombra interior arriba-izquierda y borde iluminado abajo-derecha. */
function crater(c: Ctx, x: number, y: number, r: number, dark: string, light: string) {
  ell(c, x, y, r, r * 0.62, light);
  ell(c, x - r * 0.06, y - r * 0.05, r * 0.86, r * 0.52, dark);
  ell(c, x + r * 0.1, y + r * 0.08, r * 0.62, r * 0.36, 'rgba(255,255,255,0.06)');
}
/** Ondas (dunas, oleaje, bandas): líneas sinuosas horizontales. */
function waves(c: Ctx, r: () => number, n: number, col: string, amp: number, width: number) {
  c.strokeStyle = col; c.lineWidth = width; c.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const y0 = r() * MAP_H, ph = r() * 6, f = 0.012 + r() * 0.01;
    const x0 = r() * BW * 0.6, len = 160 + r() * 300;
    c.beginPath();
    for (let x = x0; x <= x0 + len; x += 8) {
      const y = y0 + Math.sin(x * f + ph) * amp;
      if (x === x0) c.moveTo(x, y); else c.lineTo(x, y);
    }
    c.stroke();
  }
}

const THEMES: Record<string, (c: Ctx, r: () => number) => void> = {
  // Pradera Lunar: suelo lunar gris-lila lleno de cráteres
  pradera(c, r) {
    c.fillStyle = lg(c, 0, 0, BW, MAP_H, [[0, '#5d5a78'], [0.5, '#6e6a8c'], [1, '#4b4866']]); c.fillRect(0, 0, BW, MAP_H);
    for (let i = 0; i < 260; i++) ell(c, r() * BW, r() * MAP_H, 1 + r() * 3, 1 + r() * 2, r() < 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.1)');
    for (let i = 0; i < 46; i++) {
      const rr = i < 6 ? 26 + r() * 22 : 5 + r() * 14;
      crater(c, r() * BW, r() * MAP_H, rr, 'rgba(35,30,60,0.55)', 'rgba(200,196,230,0.28)');
    }
  },
  // Dunas de Marte: arena roja con dunas onduladas y rocas
  desierto(c, r) {
    c.fillStyle = lg(c, 0, 0, BW, MAP_H, [[0, '#b4532e'], [0.5, '#cf6a3a'], [1, '#9a3f24']]); c.fillRect(0, 0, BW, MAP_H);
    waves(c, r, 26, 'rgba(255,190,130,0.28)', 10, 6);
    waves(c, r, 22, 'rgba(110,30,15,0.3)', 10, 5);
    for (let i = 0; i < 26; i++) crater(c, r() * BW, r() * MAP_H, 4 + r() * 12, 'rgba(90,25,12,0.5)', 'rgba(255,180,130,0.25)');
    for (let i = 0; i < 40; i++) ell(c, r() * BW, r() * MAP_H, 2 + r() * 4, 2 + r() * 3, 'rgba(70,25,15,0.6)');
  },
  // Océano de Europa: hielo agrietado sobre un océano azul
  oceano(c, r) {
    c.fillStyle = lg(c, 0, 0, 0, MAP_H, [[0, '#2a6fb0'], [1, '#164a86']]); c.fillRect(0, 0, BW, MAP_H);
    waves(c, r, 30, 'rgba(160,230,255,0.25)', 5, 2);
    // placas de hielo
    for (let i = 0; i < 18; i++) {
      const x = r() * BW, y = r() * MAP_H, w = 40 + r() * 90, h = 24 + r() * 40;
      c.beginPath();
      for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI * 2; c.lineTo(x + Math.cos(a) * w * (0.7 + r() * 0.3), y + Math.sin(a) * h * (0.7 + r() * 0.3)); }
      c.closePath(); c.fillStyle = 'rgba(220,240,255,0.55)'; c.fill();
    }
    c.strokeStyle = 'rgba(150,80,50,0.5)'; c.lineWidth = 1.5;
    for (let i = 0; i < 16; i++) { c.beginPath(); let x = r() * BW, y = r() * MAP_H; c.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (r() - 0.3) * 50; y += (r() - 0.5) * 30; c.lineTo(x, y); } c.stroke(); }
  },
  // Planeta Titán: bruma naranja con lagos oscuros de metano y colinas
  gigante(c, r) {
    c.fillStyle = lg(c, 0, 0, BW, MAP_H, [[0, '#b77a2a'], [0.5, '#d29a3e'], [1, '#9a6020']]); c.fillRect(0, 0, BW, MAP_H);
    for (let i = 0; i < 12; i++) ell(c, r() * BW, r() * MAP_H, 30 + r() * 60, 14 + r() * 26, 'rgba(40,30,60,0.55)', r());
    for (let i = 0; i < 30; i++) ell(c, r() * BW, r() * MAP_H, 14 + r() * 26, 8 + r() * 12, 'rgba(255,230,150,0.15)', r());
    for (let i = 0; i < 18; i++) ell(c, r() * BW, r() * MAP_H, 10 + r() * 14, 6, 'rgba(60,120,40,0.45)');
    waves(c, r, 10, 'rgba(255,240,200,0.18)', 6, 8);
  },
  // Anillos de Saturno: mar de nubes doradas atravesado por los anillos
  cielo(c, r) {
    c.fillStyle = lg(c, 0, 0, 0, MAP_H, [[0, '#4a3a8a'], [1, '#7a5aa8']]); c.fillRect(0, 0, BW, MAP_H);
    for (let i = 0; i < 40; i++) ell(c, r() * BW, r() * MAP_H, 30 + r() * 50, 10 + r() * 16, 'rgba(255,220,140,0.18)');
    c.lineWidth = 10;
    for (const [col, off] of [['rgba(255,216,76,0.35)', 0], ['rgba(255,240,190,0.25)', 16], ['rgba(200,150,80,0.3)', 30]] as [string, number][]) {
      c.strokeStyle = col; c.beginPath(); c.ellipse(BW / 2, MAP_H * 1.1, BW * 0.62 + off, MAP_H * 0.75 + off * 0.4, -0.08, Math.PI, Math.PI * 2); c.stroke();
    }
    for (let i = 0; i < 60; i++) ell(c, r() * BW, r() * MAP_H, 1.5, 1.5, 'rgba(255,255,255,0.5)');
  },
  // Glaciar de Plutón: hielo azul pálido con cristales y grietas
  hielo(c, r) {
    c.fillStyle = lg(c, 0, 0, BW, MAP_H, [[0, '#9cc8e8'], [0.5, '#c8e6f8'], [1, '#86b4d8']]); c.fillRect(0, 0, BW, MAP_H);
    c.strokeStyle = 'rgba(60,110,160,0.35)'; c.lineWidth = 1.5;
    for (let i = 0; i < 24; i++) { c.beginPath(); let x = r() * BW, y = r() * MAP_H; c.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 60; y += (r() - 0.5) * 40; c.lineTo(x, y); } c.stroke(); }
    for (let i = 0; i < 34; i++) {
      const x = r() * BW, y = r() * MAP_H, s = 5 + r() * 10;
      c.fillStyle = 'rgba(255,255,255,0.7)'; c.beginPath(); c.moveTo(x, y - s * 1.6); c.lineTo(x + s * 0.6, y); c.lineTo(x - s * 0.6, y); c.closePath(); c.fill();
      c.fillStyle = 'rgba(120,180,230,0.6)'; c.beginPath(); c.moveTo(x, y - s * 1.6); c.lineTo(x + s * 0.6, y); c.lineTo(x, y); c.closePath(); c.fill();
    }
    for (let i = 0; i < 16; i++) crater(c, r() * BW, r() * MAP_H, 6 + r() * 12, 'rgba(90,140,190,0.35)', 'rgba(255,255,255,0.4)');
  },
  // Jungla de Tubos: vegetación alienígena con silos violetas
  jungla(c, r) {
    c.fillStyle = lg(c, 0, 0, BW, MAP_H, [[0, '#1f6a3a'], [0.5, '#2a8a4a'], [1, '#165a30']]); c.fillRect(0, 0, BW, MAP_H);
    for (let i = 0; i < 70; i++) ell(c, r() * BW, r() * MAP_H, 10 + r() * 22, 8 + r() * 14, r() < 0.5 ? 'rgba(76,255,122,0.2)' : 'rgba(10,50,25,0.35)');
    for (let i = 0; i < 22; i++) {
      const x = r() * BW, y = r() * MAP_H;
      ell(c, x, y, 9, 6, '#6a4ccf'); ell(c, x, y - 1, 6, 4, '#241a50');
    }
    c.strokeStyle = 'rgba(140,255,120,0.35)'; c.lineWidth = 2;
    for (let i = 0; i < 20; i++) { c.beginPath(); const x = r() * BW, y = r() * MAP_H; c.moveTo(x, y); c.bezierCurveTo(x + 30, y - 20, x + 50, y + 20, x + 80, y); c.stroke(); }
  },
  // Núcleo Gremlin: roca oscura con ríos de magma
  nucleo(c, r) {
    c.fillStyle = lg(c, 0, 0, BW, MAP_H, [[0, '#2a1626'], [0.5, '#3a1a2a'], [1, '#1c0e1a']]); c.fillRect(0, 0, BW, MAP_H);
    for (let i = 0; i < 30; i++) crater(c, r() * BW, r() * MAP_H, 6 + r() * 16, 'rgba(10,5,10,0.6)', 'rgba(255,100,80,0.12)');
    for (let i = 0; i < 9; i++) {
      let x = r() * BW, y = r() * MAP_H;
      const pts: [number, number][] = [[x, y]];
      for (let k = 0; k < 7; k++) { x += 20 + r() * 40; y += (r() - 0.5) * 40; pts.push([x, y]); }
      for (const [w, col] of [[9, 'rgba(255,76,109,0.25)'], [4, 'rgba(255,120,60,0.85)'], [1.5, 'rgba(255,230,150,0.9)']] as [number, string][]) {
        c.strokeStyle = col; c.lineWidth = w; c.lineJoin = 'round'; c.beginPath();
        pts.forEach(([px, py], k) => (k ? c.lineTo(px, py) : c.moveTo(px, py))); c.stroke();
      }
    }
  },
};

/** Fondo de un mundo del mapa de ancho w (el Núcleo ocupa dos pantallas: backlog P3-17). i = índice del mundo (semilla). */
export function drawMapBg(scene: Phaser.Scene, theme: string, i: number, w: number, key: string) {
  if (scene.textures.exists(key)) return;
  const t = scene.textures.createCanvas(key, w, MAP_H)!;
  const c = t.context;
  BW = w;
  c.save();
  rrect(c, 0, 0, w, MAP_H, 26); c.clip();
  (THEMES[theme] ?? THEMES.pradera)(c, rng(101 + i * 977));
  // viñeta: bordes más oscuros para que resalten los retos (elíptica, sigue el ancho)
  c.save(); c.scale(w / MAP_W, 1);
  c.fillStyle = rg(c, MAP_W / 2, MAP_H / 2, MAP_W * 0.62, [[0.55, 'rgba(8,6,26,0)'], [1, 'rgba(8,6,26,0.7)']]); c.fillRect(0, 0, MAP_W, MAP_H);
  c.restore();
  // franja superior oscura para el título del mundo
  c.fillStyle = lg(c, 0, 0, 0, 56, [[0, 'rgba(8,6,26,0.75)'], [1, 'rgba(8,6,26,0)']]); c.fillRect(0, 0, w, 56);
  c.restore();
  BW = MAP_W;
  t.refresh();
}

/** Dibuja los fondos de cada mundo y los iconos de los retos. */
export function generateMapArt(scene: Phaser.Scene, themes: string[]) {
  const tex = (key: string, w: number, h: number, draw: (c: Ctx) => void) => {
    if (scene.textures.exists(key)) return;
    const t = scene.textures.createCanvas(key, w, h)!;
    draw(t.context);
    t.refresh();
  };

  themes.forEach((theme, i) => drawMapBg(scene, theme, i, MAP_W, `map-bg-${theme}`));

  // Nivel: valle/cráter con su borde iluminado
  tex('mapn-level', 56, 40, c => {
    ell(c, 28, 24, 26, 15, 'rgba(0,0,0,0.35)');
    ell(c, 28, 21, 25, 15, lg(c, 0, 6, 0, 36, [[0, '#f2ecff'], [1, '#8c84b8']]));
    ell(c, 27, 19, 20, 11, lg(c, 0, 8, 0, 30, [[0, '#251c4a'], [1, '#4a3f80']]));
    ell(c, 30, 23, 12, 5, 'rgba(127,246,255,0.35)');
    // borde luminoso: distingue el valle de un reto de los cráteres del terreno
    c.strokeStyle = 'rgba(127,246,255,0.8)'; c.lineWidth = 2;
    c.beginPath(); c.ellipse(28, 21, 25, 15, 0, 0, Math.PI * 2); c.stroke();
  });
  // Fortaleza: torre de metal sobre una base
  tex('mapn-fort', 56, 56, c => {
    ell(c, 28, 48, 24, 8, 'rgba(0,0,0,0.35)');
    ell(c, 28, 45, 22, 8, '#8c84b8');
    c.fillStyle = lg(c, 14, 0, 42, 0, [[0, '#5a5490'], [0.5, '#c0c8e8'], [1, '#4a4478']]);
    c.fillRect(16, 16, 24, 30);
    for (let k = 0; k < 4; k++) c.fillRect(14 + k * 8, 10, 5, 8);
    c.fillStyle = '#ff2b6a'; c.fillRect(24, 24, 8, 8);
    c.fillStyle = '#241a50'; c.fillRect(24, 36, 8, 10);
  });
  // Nave Gremlin: platillo con cúpula y luces rojas
  tex('mapn-ship', 60, 48, c => {
    ell(c, 30, 42, 22, 5, 'rgba(0,0,0,0.35)');
    ell(c, 30, 26, 27, 9, lg(c, 0, 18, 0, 34, [[0, '#d4d8f0'], [1, '#4a4478']]));
    ell(c, 30, 20, 12, 10, rg(c, 27, 16, 12, [[0, '#ffb0c8'], [1, '#c01a50']]));
    for (let k = 0; k < 5; k++) ell(c, 12 + k * 9, 28, 2.2, 2.2, '#ff2b6a');
  });
  // Castillo del Rey Gremlin
  tex('mapn-castle', 64, 60, c => {
    ell(c, 32, 52, 28, 7, 'rgba(0,0,0,0.4)');
    c.fillStyle = lg(c, 0, 10, 0, 52, [[0, '#a0a8d0'], [1, '#3a3470']]);
    c.fillRect(8, 22, 12, 30); c.fillRect(44, 22, 12, 30); c.fillRect(18, 30, 28, 22);
    c.fillRect(24, 12, 16, 22);
    for (const x of [8, 14, 44, 50, 24, 30, 36]) c.fillRect(x, x >= 24 && x <= 36 ? 7 : 17, 4, 6);
    c.fillStyle = '#ff2b6a'; c.fillRect(29, 18, 6, 6);
    c.fillStyle = '#120c34'; c.beginPath(); c.arc(32, 52, 6, Math.PI, 0); c.fill();
  });
  // Marca de peligro (retos con jefe): placa roja con una calavera robot dibujada
  tex('map-danger', 20, 20, c => {
    c.fillStyle = '#7a0a2a'; c.beginPath(); c.arc(10, 10, 9.5, 0, Math.PI * 2); c.fill();
    c.fillStyle = rg(c, 8, 7, 10, [[0, '#ff7a9a'], [1, '#d8204e']]); c.beginPath(); c.arc(10, 10, 8.2, 0, Math.PI * 2); c.fill();
    // cráneo
    c.fillStyle = '#ffffff';
    c.beginPath(); c.arc(10, 9, 5, Math.PI, 0); c.lineTo(15, 11); c.lineTo(13, 13); c.lineTo(7, 13); c.lineTo(5, 11); c.closePath(); c.fill();
    c.fillRect(7.2, 13, 5.6, 2.4);
    // ojos y dientes
    c.fillStyle = '#7a0a2a';
    c.beginPath(); c.arc(8, 10, 1.4, 0, Math.PI * 2); c.arc(12, 10, 1.4, 0, Math.PI * 2); c.fill();
    c.fillRect(9, 13.4, 0.9, 2); c.fillRect(10.6, 13.4, 0.9, 2);
  });
  // Bandera plantada (reto completado)
  tex('map-flag', 22, 30, c => {
    c.fillStyle = '#e8ecff'; c.fillRect(3, 2, 2.5, 26);
    c.fillStyle = '#4cff7a'; c.beginPath(); c.moveTo(5.5, 3); c.lineTo(20, 8); c.lineTo(5.5, 14); c.closePath(); c.fill();
    c.fillStyle = '#ffffff'; c.beginPath(); c.arc(10, 8.5, 2, 0, Math.PI * 2); c.fill();
  });
}
