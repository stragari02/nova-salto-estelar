// Menú de pausa de un nivel (extraído de GameScene): resumen del intento y Continuar, Reintentar,
// Opciones y Salir al mapa. Se maneja con flechas/Enter, mando o ratón.
import Phaser from 'phaser';
import { VIEW_W, VIEW_H } from '../../config';
import { Sfx } from '../../audio/Sfx';
import { Music } from '../../audio/Music';
import { txt, panel } from '../../ui/ui';
import type { Controls } from '../../input/Controls';
import type { GameScene } from '../GameScene';

/** Lo que el menú pide a la escena (ella decide cómo reiniciar o salir). */
export interface PauseActions {
  resume(): void;
  retry(): void;
  toMap(): void;
  options(): void;
}

interface Item { text: Phaser.GameObjects.Text; act: () => void }

export class PauseMenu {
  private ui: Phaser.GameObjects.Container | null = null;
  private cursor: Phaser.GameObjects.Graphics | null = null;
  private items: Item[] = [];
  private sel = 0;
  private readonly keyQ: Phaser.Input.Keyboard.Key;

  constructor(private readonly scene: GameScene, private readonly actions: PauseActions) {
    this.keyQ = scene.input.keyboard!.addKey('Q');
  }

  get isOpen() { return this.ui !== null; }

  open() {
    const s = this.scene;
    Sfx.pause();
    Music.duck(true);
    s.tweens.pauseAll();
    const c = s.add.container(0, 0).setScrollFactor(0).setDepth(300);
    const W = 460, X = VIEW_W / 2 - W / 2, Y = 96, H = 360;
    const shade = s.add.rectangle(0, 0, VIEW_W, VIEW_H, 0x07061a, 0.6).setOrigin(0).setInteractive();
    const g = panel(s, X, Y, W, H, 0.94);
    const title = txt(s, VIEW_W / 2, Y + 38, 'PAUSA', 38, '#7ff6ff').setOrigin(0.5);
    // resumen del intento: reto, fragmentos y tiempo
    const at = s.attempt, lv = s.level;
    const frags = `${at.fragments.filter(Boolean).length} / 3`;
    const name = txt(s, VIEW_W / 2, Y + 78, `${lv.id} · ${lv.name}`, 16, '#ffffff', { strokeThickness: 0 }).setOrigin(0.5);
    const par = lv.parTime ? ` / ${lv.parTime} s` : '';
    const info = txt(s, VIEW_W / 2, Y + 102, `Fragmentos  ${frags}      Tiempo  ${Math.floor(at.elapsed)} s${par}`, 15, '#ffc21f', { strokeThickness: 0 }).setOrigin(0.5);
    this.cursor = s.add.graphics();
    c.add([shade, g, title, name, info, this.cursor]);
    const a = this.actions;
    const items: [string, () => void][] = [
      ['Continuar', () => a.resume()],
      ['Reintentar el reto', () => a.retry()],
      ['Opciones', () => a.options()],
      ['Salir al mapa', () => a.toMap()],
    ];
    this.items = items.map(([label, act], i) => {
      const text = txt(s, VIEW_W / 2, Y + 150 + i * 46, label, 22, i === 3 ? '#ffc21f' : '#ffffff').setOrigin(0.5);
      text.setInteractive({ useHandCursor: true }).on('pointerdown', () => { this.sel = i; act(); });
      c.add(text);
      return { text, act };
    });
    c.add(txt(s, VIEW_W / 2, Y + H - 20, '↑ ↓ elegir   Enter aceptar   Esc continuar', 13, '#b8b0e0', { strokeThickness: 0 }).setOrigin(0.5));
    this.sel = 0;
    this.ui = c;
    this.drawCursor();
  }

  /** Quita el menú (la escena decide qué pasa después). */
  close() {
    this.scene.tweens.resumeAll();
    this.ui?.destroy();
    this.ui = null;
    this.cursor = null;
    this.items = [];
  }

  update(c: Controls) {
    if (!this.ui) return;
    if (c.pausePressed || c.backPressed) { this.actions.resume(); return; }
    const n = this.items.length;
    if (c.downPressed) { this.sel = (this.sel + 1) % n; Sfx.move(); this.drawCursor(); }
    if (c.upPressed) { this.sel = (this.sel + n - 1) % n; Sfx.move(); this.drawCursor(); }
    if (c.confirmPressed) { this.items[this.sel].act(); return; }
    if (Phaser.Input.Keyboard.JustDown(this.keyQ)) this.actions.toMap();
  }

  private drawCursor() {
    const g = this.cursor; if (!g) return;
    g.clear();
    const t = this.items[this.sel].text;
    g.fillStyle(0x7ff6ff, 0.14); g.fillRoundedRect(VIEW_W / 2 - 170, t.y - 19, 340, 38, 10);
    g.lineStyle(2, 0x7ff6ff, 0.7); g.strokeRoundedRect(VIEW_W / 2 - 170, t.y - 19, 340, 38, 10);
    this.items.forEach((it, i) => it.text.setAlpha(i === this.sel ? 1 : 0.7));
  }
}
