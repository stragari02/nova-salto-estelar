import Phaser from 'phaser';
import { VIEW_W, VIEW_H } from '../config';
import { Controls } from '../input/Controls';
import { setTouchMode, getTouchMode, TouchMode } from '../input/Touch';
import { Sfx } from '../audio/Sfx';
import { Music } from '../audio/Music';
import { load, persist, wallet, totalFragments, UPGRADES } from '../data/save';
import { getRun, RunState } from '../data/run';
import { txt, panel } from '../ui/ui';

/**
 * Estación de Kai (tienda del mapa, tecla T). Se abre encima del mapa.
 *  - Suministros: se pagan con astrocitos (los recogidos en total menos los gastados) y valen para la partida en curso.
 *  - Mejoras estelares: permanentes; se desbloquean solas al reunir fragmentos estelares (ver UPGRADES en save.ts).
 */
interface Supply { id: string; name: string; desc: string; price: number; icon: string; owned: (r: RunState) => boolean; apply: (r: RunState) => void }

const SUPPLIES: Supply[] = [
  { id: 'traje', name: 'Traje de combate', desc: 'Empiezas el próximo reto con el traje', price: 40, icon: 'pu-crystal-0', owned: r => r.power >= 1, apply: r => { r.power = 1; } },
  { id: 'eco', name: 'Robot ECO', desc: 'ECO te acompaña y dispara plasma', price: 100, icon: 'eco-0', owned: r => r.power >= 2, apply: r => { r.power = 2; } },
  { id: 'campo', name: 'Campo de fuerza', desc: '5 s de campo al empezar el próximo reto', price: 30, icon: 'pu-shield-0', owned: r => !!r.startShield, apply: r => { r.startShield = true; } },
  { id: 'vida', name: 'Vida extra', desc: '+1 vida', price: 60, icon: 'oneup', owned: r => r.lives >= 99, apply: r => { r.lives++; } },
];

export class ShopScene extends Phaser.Scene {
  private controls!: Controls;
  private prevTouch: TouchMode = 'title';
  private sel = 0;
  private rows: { name: Phaser.GameObjects.Text; price: Phaser.GameObjects.Text; desc: Phaser.GameObjects.Text; y: number }[] = [];
  private back!: Phaser.GameObjects.Text;
  private cursor!: Phaser.GameObjects.Graphics;
  private money!: Phaser.GameObjects.Text;
  private msg!: Phaser.GameObjects.Text;
  private bought = false;

  constructor() { super('Shop'); }

  create() {
    this.controls = new Controls(this);
    this.prevTouch = getTouchMode();
    setTouchMode('menu');
    this.sel = 0;
    this.bought = false;
    this.rows = [];
    Music.duck(true);
    const W = 640, H = 470, X = VIEW_W / 2 - W / 2, Y = VIEW_H / 2 - H / 2;
    this.add.rectangle(0, 0, VIEW_W, VIEW_H, 0x07061a, 0.7).setOrigin(0).setInteractive();
    panel(this, X, Y, W, H, 0.95, 0xffc21f);
    txt(this, VIEW_W / 2, Y + 30, 'ESTACIÓN DE KAI', 28, '#ffc21f').setOrigin(0.5);
    this.money = txt(this, VIEW_W / 2, Y + 62, '', 16, '#ffffff', { strokeThickness: 0 }).setOrigin(0.5);
    this.cursor = this.add.graphics();

    txt(this, X + 30, Y + 86, 'SUMINISTROS  (para la partida en curso)', 13, '#7ff6ff', { strokeThickness: 0 });
    SUPPLIES.forEach((s, i) => {
      const y = Y + 128 + i * 50;
      this.add.image(X + 52, y, s.icon).setDisplaySize(30, 30);
      const name = txt(this, X + 80, y - 9, s.name, 18, '#ffffff').setOrigin(0, 0.5);
      const desc = txt(this, X + 80, y + 11, s.desc, 12, '#b8b0e0', { strokeThickness: 0 }).setOrigin(0, 0.5);
      const price = txt(this, X + W - 36, y, '', 17, '#ffc21f').setOrigin(1, 0.5);
      this.rows.push({ name, price, desc, y });
      this.add.zone(X + 20, y - 22, W - 40, 44).setOrigin(0).setInteractive({ useHandCursor: true })
        .on('pointerdown', () => { this.sel = i; this.buy(); });
    });

    // Mejoras permanentes por fragmentos
    const frags = totalFragments();
    const uy = Y + 340;
    txt(this, X + 30, uy - 14, `MEJORAS ESTELARES  (se desbloquean con fragmentos · tienes ${frags} ★)`, 13, '#7ff6ff', { strokeThickness: 0 });
    UPGRADES.forEach((u, i) => {
      const ok = frags >= u.need;
      const y = uy + 12 + i * 22;
      txt(this, X + 40, y, ok ? '✔' : '○', 14, ok ? '#4cff7a' : '#8a84b8', { strokeThickness: 0 }).setOrigin(0, 0.5);
      txt(this, X + 62, y, `${u.name} — ${u.desc}`, 13, ok ? '#ffffff' : '#8a84b8', { strokeThickness: 0 }).setOrigin(0, 0.5);
      txt(this, X + W - 36, y, ok ? 'activa' : `${u.need} ★`, 13, ok ? '#4cff7a' : '#ff7af0', { strokeThickness: 0 }).setOrigin(1, 0.5);
    });

    this.back = txt(this, VIEW_W / 2, Y + H - 26, 'Volver', 18, '#ffffff').setOrigin(0.5).setInteractive({ useHandCursor: true });
    this.back.on('pointerdown', () => this.close());
    this.msg = txt(this, VIEW_W / 2, Y + 86 + 6, '', 13, '#4cff7a', { strokeThickness: 0 }).setOrigin(1, 0).setX(X + W - 30);
    this.refresh();
  }

  private refresh() {
    const r = getRun(this), money = wallet();
    this.money.setText(`Astrocitos para gastar: ${money}      Vidas: ${r.lives}`);
    SUPPLIES.forEach((s, i) => {
      const row = this.rows[i];
      const owned = s.owned(r);
      row.price.setText(owned ? (s.id === 'vida' ? 'máximo' : 'ya lo tienes') : `${s.price} ✦`);
      row.price.setColor(owned ? '#4cff7a' : money >= s.price ? '#ffc21f' : '#ff6a8a');
      row.name.setAlpha(i === this.sel ? 1 : 0.75);
    });
    this.back.setAlpha(this.sel === SUPPLIES.length ? 1 : 0.7);
    const g = this.cursor; g.clear();
    const y = this.sel < SUPPLIES.length ? this.rows[this.sel].y : this.back.y;
    const w = 600;
    g.fillStyle(0xffc21f, 0.12); g.fillRoundedRect(VIEW_W / 2 - w / 2, y - 23, w, 46, 10);
    g.lineStyle(2, 0xffc21f, 0.7); g.strokeRoundedRect(VIEW_W / 2 - w / 2, y - 23, w, 46, 10);
  }

  private say(s: string, col = '#4cff7a') {
    this.msg.setText(s).setColor(col);
    this.time.delayedCall(1600, () => this.msg?.setText(''));
  }

  private buy() {
    if (this.sel === SUPPLIES.length) { this.close(); return; }
    const s = SUPPLIES[this.sel], r = getRun(this);
    if (s.owned(r)) { Sfx.bump(); this.say('Ya lo tienes', '#b8b0e0'); this.refresh(); return; }
    if (wallet() < s.price) { Sfx.bump(); this.say('Te faltan astrocitos', '#ff6a8a'); this.refresh(); return; }
    const save = load();
    save.spent = (save.spent ?? 0) + s.price;
    persist();
    s.apply(r);
    if (s.id === 'eco') { r.ecoDouble = false; r.ecoTriple = false; }
    this.bought = true;
    if (s.id === 'vida') Sfx.oneup(); else Sfx.powerup();
    this.say(`¡${s.name}!`);
    this.refresh();
  }

  private close() {
    Sfx.select();
    Music.duck(false);
    setTouchMode(this.prevTouch);
    if (this.bought) this.registry.set('shopBought', true);
    this.scene.resume('WorldMap');
    this.scene.stop();
  }

  update() {
    const c = this.controls;
    c.update();
    const n = SUPPLIES.length + 1;
    if (c.downPressed) { this.sel = (this.sel + 1) % n; Sfx.move(); }
    if (c.upPressed) { this.sel = (this.sel + n - 1) % n; Sfx.move(); }
    if (c.backPressed || c.pausePressed) { this.close(); return; }
    if (c.confirmPressed) this.buy();
    if (c.downPressed || c.upPressed) this.refresh();
  }
}
