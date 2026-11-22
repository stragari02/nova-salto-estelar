// Sprites del Portal Estelar a partir del diseño aprobado (arte/portal/portal-arte.mjs).
// El portal se separa en capas para poder ROTAR el anillo interior en el juego:
//   portal-front-0..8   pedestal + anillo exterior + luces (una versión por nº de luces encendidas)
//   portal-inner-off/on anillo interior con constelaciones (se rota como sprite)
//   portal-dark         interior apagado · portal-swirl remolino · portal-water-0..3 superficie de agua
import Phaser from 'phaser';
import { portalCapa, defsPortal, ALTURA_JUEGO, GEO, LUCES } from '../../../arte/portal/portal-arte.mjs';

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

/** Medidas del portal en el juego (px), para colocar las capas. */
export const PORTAL = {
  scale: 0,
  /** distancia vertical desde el suelo hasta el centro del anillo */
  centerUp: 0,
  frontW: 0, frontH: 0, square: 0,
  height: ALTURA_JUEGO,
  luces: LUCES,
};

export async function rasterizePortal(scene: Phaser.Scene): Promise<void> {
  const ref = portalCapa('frente', { estado: 'apagado' }) as Fig;
  const s = ALTURA_JUEGO / -ref.top;
  PORTAL.scale = s;
  PORTAL.centerUp = -GEO.cy * s;
  PORTAL.frontW = Math.ceil((GEO.rOut + 22) * 2 * s) + 6;
  PORTAL.frontH = ALTURA_JUEGO + 6;
  PORTAL.square = Math.ceil(GEO.rOut * 2 * s) + 6;

  // capa "frente": anclada al suelo (abajo-centro)
  const frontDoc = (fig: Fig) => {
    const W = PORTAL.frontW, H = PORTAL.frontH;
    return { W, H, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${defsPortal()}` +
      `<g transform="translate(${W / 2} ${H - 0.5}) scale(${s.toFixed(4)})">${fig.svg}</g></svg>` };
  };
  // capas centradas en el anillo (fondo e interior): lienzo cuadrado con el centro del anillo en el centro
  const squareDoc = (fig: Fig) => {
    const S = PORTAL.square;
    return { W: S, H: S, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="0 0 ${S} ${S}">${defsPortal()}` +
      `<g transform="translate(${S / 2} ${S / 2}) scale(${s.toFixed(4)}) translate(0 ${-GEO.cy})">${fig.svg}</g></svg>` };
  };

  const jobs: [string, { W: number; H: number; svg: string }][] = [];
  for (let n = 0; n <= LUCES; n++) {
    jobs.push([`portal-front-${n}`, frontDoc(portalCapa('frente', { estado: n === 0 ? 'apagado' : 'activando', luces: n }) as Fig)]);
  }
  jobs.push(['portal-inner-off', squareDoc(portalCapa('interior', { estado: 'apagado' }) as Fig)]);
  jobs.push(['portal-inner-on', squareDoc(portalCapa('interior', { estado: 'activando', luces: 1 }) as Fig)]);
  jobs.push(['portal-dark', squareDoc(portalCapa('fondo', { estado: 'apagado' }) as Fig)]);
  jobs.push(['portal-swirl', squareDoc(portalCapa('fondo', { estado: 'activando', luces: LUCES }) as Fig)]);
  for (let fr = 0; fr < 4; fr++) jobs.push([`portal-water-${fr}`, squareDoc(portalCapa('fondo', { estado: 'activo', frame: fr }) as Fig)]);

  await Promise.allSettled(jobs.map(([key, d]) => {
    if (scene.textures.exists(key)) return Promise.resolve();
    return loadSvg(d.svg).then(img => {
      if (scene.textures.exists(key)) return;
      const t = scene.textures.createCanvas(key, d.W, d.H)!;
      t.context.drawImage(img, 0, 0, d.W, d.H);
      t.refresh();
    });
  }));
}
