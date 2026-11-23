// Sprites de los enemigos robot a partir del diseño aprobado (arte/enemigos/enemigos-arte.mjs).
// Igual que Nova: cada frame se dibuja como SVG y se rasteriza a una textura al arrancar.
import Phaser from 'phaser';
import {
  ALTURA_JUEGO, defsEnemigos, chatarrin, blindo, capsula, blindoJet, bolido, garfio,
  pua, medusa, mecano, llave, ovni, canon,
} from '../../../arte/enemigos/enemigos-arte.mjs';
import {
  defsMercenarios, zorg, gloop, parpadeo, cabezon, lagarton, raptoide, camaleon,
} from '../../../arte/enemigos/mercenarios-arte.mjs';
import { defs as defsNova, side as novaSide, PROPORCIONES } from '../../../arte/personajePrincipal/nova-arte.mjs';

type Fig = { svg: string; top: number };
/** Sube una figura (para las que se dibujan centradas en y = 0, como la llave). */
const lift = (fig: Fig, dy: number): Fig => ({ svg: `<g transform="translate(0 ${-dy})">${fig.svg}</g>`, top: fig.top - dy });

/** Altura en el juego (px) de los enemigos nuevos (backlog P2-12). */
export const ALTURA_NUEVOS = {
  pua: 30, medusa: 34, mecano: 42, llave: 18, ovni: 34, canon: 64,
  zorg: 40, gloop: 26, parpadeo: 46, cabezon: 44, lagarton: 42, raptoide: 36, camaleon: 28,
};

function loadSvg(svg: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = e => { URL.revokeObjectURL(url); reject(e); };
    img.src = url;
  });
}

function svgDoc(fig: Fig, W: number, H: number, scale: number) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${defsNova()}${defsEnemigos()}${defsMercenarios()}` +
    `<g transform="translate(${W / 2} ${H - 0.5}) scale(${scale.toFixed(4)})">${fig.svg}</g></svg>`;
}

/**
 * Cada grupo: altura objetivo en px, figura de referencia (para la escala) y frames.
 * Las claves de textura son `${grupo}-${frame}`; todos los frames miran a la DERECHA.
 */
function groups(): { key: string; h: number; ref: Fig; frames: Record<string, Fig>; wMul?: number }[] {
  const o = { noShadow: true };
  const nova = novaSide('estandar', PROPORCIONES.pequena, 'dano', { noShadow: true, noBob: true });
  const A = ALTURA_NUEVOS;
  return [
    {
      key: 'chatarrin', h: ALTURA_JUEGO.chatarrin, ref: chatarrin(o),
      frames: {
        float0: chatarrin({ ...o, frame: 0 }), float1: chatarrin({ ...o, frame: 1 }),
        alert0: chatarrin({ ...o, alerta: true, frame: 0 }), alert1: chatarrin({ ...o, alerta: true, frame: 1 }),
        charge: chatarrin({ ...o, carga: true }), dead: chatarrin({ ...o, destruido: true }),
      },
    },
    {
      key: 'blindo', h: ALTURA_JUEGO.blindo, ref: blindo(o),
      frames: {
        walk0: blindo({ ...o, frame: 0 }), walk1: blindo({ ...o, frame: 1 }),
        tucked: blindo({ ...o, replegado: true }), broken: blindo({ ...o, destrozado: true }),
      },
    },
    {
      key: 'capsula', h: ALTURA_JUEGO.capsula, ref: capsula(o),
      frames: { 0: capsula({ ...o, giro: 0 }), 1: capsula({ ...o, giro: 1 }), 2: capsula({ ...o, giro: 2 }), 3: capsula({ ...o, giro: 3 }) },
    },
    {
      key: 'jet', h: ALTURA_JUEGO.blindoJet, ref: blindoJet({ ...o, frame: 0 }),
      frames: { 0: blindoJet({ ...o, frame: 0 }), 1: blindoJet({ ...o, frame: 1 }) },
    },
    {
      key: 'bolido', h: ALTURA_JUEGO.bolido, ref: bolido(o),
      frames: { 0: bolido({ ...o, frame: 0 }), 1: bolido({ ...o, frame: 1 }), dead: bolido({ ...o, derrotado: true }) },
    },
    {
      key: 'garfio', h: ALTURA_JUEGO.garfio, ref: garfio(), wMul: 1.2,
      frames: {
        open0: garfio({ abierta: 1, frame: 0 }), open1: garfio({ abierta: 1, frame: 1 }),
        closed: garfio({ abierta: 0 }), grab: garfio({ atrapando: true, nova }), dead: garfio({ destruido: true }),
      },
    },
    // ---- enemigos nuevos (hoja 08: robots)
    { key: 'pua', h: A.pua, ref: pua(o), frames: { walk0: pua(o), walk1: pua({ ...o, frame: 1 }), dead: pua({ ...o, destruido: true }) } },
    { key: 'medusa', h: A.medusa, ref: medusa(o), frames: { open: medusa(o), pulse: medusa({ ...o, pulso: 1 }), dead: medusa({ ...o, destruido: true }) } },
    { key: 'mecano', h: A.mecano, ref: mecano(o), frames: { idle: mecano(o), throw: mecano({ ...o, pose: 'lanzar' }), jump: mecano({ ...o, pose: 'saltar' }), dead: mecano({ ...o, destruido: true }) } },
    { key: 'llave', h: A.llave, ref: lift(llave(), 30), wMul: 3, frames: { 0: lift(llave(), 30), 1: lift(llave({ ang: 90 }), 30), 2: lift(llave({ ang: 180 }), 30), 3: lift(llave({ ang: 270 }), 30) } },
    { key: 'ovni', h: A.ovni, ref: ovni(o), wMul: 3.8, frames: { 0: ovni(o), 1: ovni({ ...o, frame: 1 }), dead: ovni({ ...o, destruido: true }) } },
    { key: 'canon', h: A.canon, ref: canon(o), wMul: 1.4, frames: { idle: canon(o), fire: canon({ ...o, disparando: true }) } },
    // ---- hoja 09: extraterrestres verdes y reptiloides
    { key: 'zorg', h: A.zorg, ref: zorg(o), frames: { walk0: zorg(o), walk1: zorg({ ...o, frame: 1 }), shoot: zorg({ ...o, disparando: true }), dead: zorg({ ...o, destruido: true }) } },
    { key: 'gloop', h: A.gloop, ref: gloop(o), wMul: 2.6, frames: { 0: gloop(o), 1: gloop({ ...o, frame: 1 }), dead: gloop({ ...o, destruido: true }) } },
    { key: 'parpadeo', h: A.parpadeo, ref: parpadeo(o), wMul: 1.3, frames: { idle: parpadeo(o), out: parpadeo({ ...o, fase: 'desaparece' }), in: parpadeo({ ...o, fase: 'aparece' }), dead: parpadeo({ ...o, destruido: true }) } },
    { key: 'cabezon', h: A.cabezon, ref: cabezon(o), frames: { 0: cabezon(o), 1: cabezon({ ...o, frame: 1 }), hit: cabezon({ ...o, golpeado: true }), dead: cabezon({ ...o, destruido: true }) } },
    { key: 'lagarton', h: A.lagarton, ref: lagarton(o), frames: { walk0: lagarton(o), walk1: lagarton({ ...o, frame: 1 }), bash: lagarton({ ...o, embiste: true }), dead: lagarton({ ...o, destruido: true }) } },
    { key: 'raptoide', h: A.raptoide, ref: raptoide(o), wMul: 2.6, frames: { run0: raptoide(o), run1: raptoide({ ...o, frame: 1 }), jump: raptoide({ ...o, salto: true }), dead: raptoide({ ...o, destruido: true }) } },
    { key: 'camaleon', h: A.camaleon, ref: camaleon(o), wMul: 2.8, frames: { idle: camaleon(o), camo: camaleon({ ...o, camuflado: true }), dead: camaleon({ ...o, destruido: true }) } },
    // la lengua llega a 3 tiles: lienzo más ancho (misma escala que el camaleón)
    { key: 'camaleonL', h: A.camaleon, ref: camaleon(o), wMul: 12, frames: { tongue: camaleon({ ...o, lengua: true }) } },
  ];
}

/** Tamaño (px) del lienzo de cada grupo, para posicionar sprites (p.ej. Garfio dentro del tubo). */
export const ENEMY_CANVAS: Record<string, { w: number; h: number }> = {};

export async function rasterizeEnemies(scene: Phaser.Scene): Promise<void> {
  const jobs: Promise<void>[] = [];
  for (const gr of groups()) {
    const scale = gr.h / -gr.ref.top;
    const H = Math.ceil(gr.h * 1.3) + 6;
    const W = Math.ceil(gr.h * (gr.wMul ?? 2.1)) + 8;
    ENEMY_CANVAS[gr.key] = { w: W, h: H };
    for (const [name, fig] of Object.entries(gr.frames)) {
      const key = `${gr.key}-${name}`;
      if (scene.textures.exists(key)) continue; // reemplazado por un PNG (overrides.json)
      jobs.push(loadSvg(svgDoc(fig, W, H, scale)).then(img => {
        if (scene.textures.exists(key)) return;
        const t = scene.textures.createCanvas(key, W, H)!;
        t.context.drawImage(img, 0, 0, W, H);
        t.refresh();
      }));
    }
  }
  await Promise.allSettled(jobs);
}
