// Sprites de los enemigos robot a partir del diseño aprobado (arte/enemigos/enemigos-arte.mjs).
// Igual que Nova: cada frame se dibuja como SVG y se rasteriza a una textura al arrancar.
import Phaser from 'phaser';
import {
  ALTURA_JUEGO, defsEnemigos, chatarrin, blindo, capsula, blindoJet, bolido, garfio,
} from '../../../arte/enemigos/enemigos-arte.mjs';
import { defs as defsNova, side as novaSide, PROPORCIONES } from '../../../arte/personajePrincipal/nova-arte.mjs';

type Fig = { svg: string; top: number };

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
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${defsNova()}${defsEnemigos()}` +
    `<g transform="translate(${W / 2} ${H - 0.5}) scale(${scale.toFixed(4)})">${fig.svg}</g></svg>`;
}

/**
 * Cada grupo: altura objetivo en px, figura de referencia (para la escala) y frames.
 * Las claves de textura son `${grupo}-${frame}`; todos los frames miran a la DERECHA.
 */
function groups(): { key: string; h: number; ref: Fig; frames: Record<string, Fig>; wMul?: number }[] {
  const o = { noShadow: true };
  const nova = novaSide('estandar', PROPORCIONES.pequena, 'dano', { noShadow: true, noBob: true });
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
