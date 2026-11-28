import Phaser from 'phaser';
import { VIEW_W, VIEW_H } from './config';
import { BootScene } from './scenes/BootScene';
import { TitleScene } from './scenes/TitleScene';
import { WorldMapScene } from './scenes/WorldMapScene';
import { GameScene } from './scenes/GameScene';
import { OptionsScene } from './scenes/OptionsScene';
import { AchievementsScene } from './scenes/AchievementsScene';
import { EndingScene } from './scenes/EndingScene';
import { ShopScene } from './scenes/ShopScene';
import { Sfx } from './audio/Sfx';
import { installTouch } from './input/Touch';
import { RS, applyRenderScale } from './render';
import { settings } from './data/settings';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: VIEW_W * RS,
  height: VIEW_H * RS,
  backgroundColor: '#07061a',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  // desynchronized: el navegador muestra cada frame sin esperar a componer la página (menos retraso de
  // entrada); se puede desactivar en Opciones si en algún equipo se ve un corte horizontal
  render: { antialias: true, roundPixels: true, powerPreference: 'high-performance', desynchronized: settings().lowLatency },
  input: { gamepad: true },
  scene: [BootScene, TitleScene, WorldMapScene, GameScene, OptionsScene, EndingScene, ShopScene, AchievementsScene],
});

// Nitidez: cada escena, al crearse, pone sus cámaras al zoom de render (ver render.ts)
game.events.once(Phaser.Core.Events.READY, () => {
  for (const s of game.scene.scenes) s.sys.events.on(Phaser.Scenes.Events.CREATE, () => applyRenderScale(s));
});

// Controles táctiles en pantalla (aparecen al tocar la pantalla)
installTouch();

// Los navegadores exigen un gesto del usuario antes de reproducir audio.
const unlock = () => Sfx.unlock();
window.addEventListener('keydown', unlock, { once: true });
window.addEventListener('pointerdown', unlock, { once: true });

// En desarrollo: si ocurre un error, mostrarlo sobre el juego (para poder reportarlo).
if (import.meta.env.DEV) {
  const show = (msg: string) => {
    let box = document.getElementById('error-box');
    if (!box) {
      box = document.createElement('pre');
      box.id = 'error-box';
      box.style.cssText = 'position:fixed;left:8px;right:8px;bottom:8px;max-height:40%;overflow:auto;margin:0;padding:10px 12px;' +
        'background:#2a0614ee;color:#ffd0dc;font:12px/1.4 Consolas,monospace;border:1px solid #ff2f6d;border-radius:8px;z-index:99;white-space:pre-wrap';
      box.title = 'Clic para cerrar';
      box.onclick = () => box!.remove();
      document.body.appendChild(box);
    }
    box.textContent = `⚠ Error en el juego (clic para cerrar):\n${msg}\n\n` + (box.textContent ?? '').slice(0, 2000);
  };
  window.addEventListener('error', e => show(`${e.message}\n${e.error?.stack ?? ''}`));
  window.addEventListener('unhandledrejection', e => show(String(e.reason?.stack ?? e.reason)));
}

// Aplicación instalable que funciona sin conexión (backlog P3-24). Solo en la versión compilada:
// en desarrollo el service worker estorbaría a la recarga en caliente de Vite.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => { /* sin SW: el juego va igual */ }); });
}

// Acceso desde la consola para depurar: window.game
(window as unknown as { game: Phaser.Game }).game = game;
