// Icono de la aplicación instalable (backlog P3-24): Nova de frente sobre el cielo estelar.
//
//   node tools/iconos.mjs      → web/public/icon.svg (y, con Microsoft Edge instalado, icon-192.png e icon-512.png)
//
// El icono es «maskable»: lo importante queda dentro del círculo central del 80 %.
import { writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { defs, front, PROPORCIONES, starPath } from '../arte/personajePrincipal/nova-arte.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'web', 'public');
const S = 512;

const nova = front('estandar', PROPORCIONES.pequena, { noShadow: true });
const scale = (S * 0.6) / -nova.top;
let stars = '';
const pts = [[70, 90, 10], [430, 70, 14], [400, 400, 9], [96, 380, 12], [250, 50, 7], [460, 250, 8], [40, 240, 7]];
for (const [x, y, r] of pts) stars += `<path d="${starPath(x, y, r, r * 0.35, 4)}" fill="#ffe08a"/>`;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="0 0 ${S} ${S}">${defs()}
<defs><radialGradient id="ic-bg" cx="0.5" cy="0.4" r="0.75"><stop offset="0" stop-color="#3a2a8a"/><stop offset="0.6" stop-color="#160f40"/><stop offset="1" stop-color="#07061a"/></radialGradient>
<radialGradient id="ic-halo"><stop offset="0" stop-color="#7ff6ff" stop-opacity="0.45"/><stop offset="1" stop-color="#7ff6ff" stop-opacity="0"/></radialGradient></defs>
<rect width="${S}" height="${S}" fill="url(#ic-bg)"/>${stars}
<circle cx="${S / 2}" cy="${S * 0.52}" r="${S * 0.36}" fill="url(#ic-halo)"/>
<ellipse cx="${S / 2}" cy="${S * 0.83}" rx="${S * 0.2}" ry="${S * 0.035}" fill="#000" opacity="0.35"/>
<g transform="translate(${S / 2} ${S * 0.83}) scale(${scale.toFixed(4)})">${nova.svg}</g>
</svg>`;
writeFileSync(join(out, 'icon.svg'), svg, 'utf8');
console.log('escrito web/public/icon.svg');

// PNG con Edge sin ventana (Windows), si está disponible
const edge = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
if (edge) {
  for (const n of [192, 512]) {
    const html = join(out, `_icon${n}.html`);
    writeFileSync(html, `<html><body style="margin:0;background:#07061a"><img src="icon.svg" width="${n}" height="${n}" style="display:block"></body></html>`);
    execFileSync(edge, ['--headless=new', '--disable-gpu', '--hide-scrollbars', `--screenshot=${join(out, `icon-${n}.png`)}`, `--window-size=${n},${n}`, pathToFileURL(html).href], { stdio: 'ignore' });
    execFileSync(process.platform === 'win32' ? 'cmd' : 'rm', process.platform === 'win32' ? ['/c', 'del', html] : [html]);
    console.log(`escrito web/public/icon-${n}.png`);
  }
}
