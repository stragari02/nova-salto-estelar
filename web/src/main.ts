import Phaser from 'phaser';
import { VIEW_W, VIEW_H } from './config';
import { BootScene } from './scenes/BootScene';
import { TitleScene } from './scenes/TitleScene';
import { WorldMapScene } from './scenes/WorldMapScene';
import { GameScene } from './scenes/GameScene';
import { OptionsScene } from './scenes/OptionsScene';
import { EndingScene } from './scenes/EndingScene';
import { ShopScene } from './scenes/ShopScene';
import { Sfx } from './audio/Sfx';
import { installTouch } from './input/Touch';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: VIEW_W,
  height: VIEW_H,
  backgroundColor: '#07061a',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  render: { antialias: true, roundPixels: true, powerPreference: 'high-performance' },
  input: { gamepad: true },
  scene: [BootScene, TitleScene, WorldMapScene, GameScene, OptionsScene, EndingScene, ShopScene],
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

// Acceso desde la consola para depurar: window.game
(window as unknown as { game: Phaser.Game }).game = game;
