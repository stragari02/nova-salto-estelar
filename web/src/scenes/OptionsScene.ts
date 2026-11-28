import Phaser from 'phaser';
import { VIEW_W, VIEW_H } from '../config';
import { Controls } from '../input/Controls';
import { setTouchMode, getTouchMode, TouchMode } from '../input/Touch';
import { Sfx } from '../audio/Sfx';
import { Music } from '../audio/Music';
import { settings, setSetting } from '../data/settings';
import { resetSave, load, currentSlot } from '../data/save';
import { txt, panel } from '../ui/ui';
import { ACHIEVEMENTS } from '../data/achievements';

/**
 * Menú de opciones. Se abre ENCIMA de otra escena (título o pausa), que queda en pausa:
 *   this.scene.launch('Options', { from: this.scene.key, allowReset: true }); this.scene.pause();
 * Al cerrarse, reanuda la escena de origen.
 */
interface Row { label: string; value: () => string; change?: (d: number) => void; activate?: () => void; danger?: boolean }

export class OptionsScene extends Phaser.Scene {
  private controls!: Controls;
  private prevTouch: TouchMode = 'title';
  private from = '';
  private rows: Row[] = [];
  private texts: { label: Phaser.GameObjects.Text; value: Phaser.GameObjects.Text }[] = [];
  private cursor!: Phaser.GameObjects.Graphics;
  private sel = 0;
  private confirmReset = false;
  private hint!: Phaser.GameObjects.Text;
  private panelY = 0;

  constructor() { super('Options'); }

  init(data: { from: string; allowReset?: boolean }) {
    this.from = data.from;
    this.sel = 0;
    this.confirmReset = false;
    const s = settings;
    const vol = (k: 'music' | 'sfx') => (d: number) => {
      setSetting(k, Phaser.Math.Clamp(s()[k] + d, 0, 10));
      if (k === 'sfx') Sfx.coin();
    };
    this.rows = [
      { label: 'Música', value: () => bar(s().music), change: vol('music') },
      { label: 'Efectos de sonido', value: () => bar(s().sfx), change: vol('sfx') },
      { label: 'Sacudidas de cámara', value: () => (s().shake ? 'Sí' : 'No'), change: () => setSetting('shake', !s().shake), activate: () => setSetting('shake', !s().shake) },
      {
        label: 'Respuesta rápida de pantalla', value: () => (s().lowLatency ? 'Sí' : 'No'),
        change: () => this.toggleLowLatency(), activate: () => this.toggleLowLatency(),
      },
      { label: 'Pantalla completa', value: () => (this.scale.isFullscreen ? 'Sí' : 'No'), activate: () => this.scale.toggleFullscreen(), change: () => this.scale.toggleFullscreen() },
    ];
    // Logros globales (backlog P3-21)
    this.rows.push({
      label: 'Logros', value: () => `${(load().achievements ?? []).length} / ${ACHIEVEMENTS.length}`,
      activate: () => { Sfx.select(); this.scene.launch('Achievements', { from: this.scene.key }); this.scene.pause(); },
    });
    // Desde el título, cuando ya se terminó el juego: volver a ver el final y los créditos
    if (data.allowReset && load().endingSeen) {
      this.rows.push({
        label: 'Ver el final y los créditos', value: () => '',
        activate: () => { Sfx.select(); Music.duck(false); this.scene.stop(this.from); this.scene.start('Ending'); },
      });
    }
    if (data.allowReset) {
      this.rows.push({
        label: `Borrar la partida ${currentSlot()}`, danger: true,
        value: () => (this.confirmReset ? '¿Seguro? Enter = borrar' : ''),
        activate: () => {
          if (!this.confirmReset) { this.confirmReset = true; Sfx.bump(); return; }
          resetSave(); this.confirmReset = false; Sfx.shrink();
          this.registry.set('saveReset', true);
          this.registry.remove('run');
          this.flash('Partida borrada');
        },
      });
    }
    this.rows.push({ label: 'Volver', value: () => '', activate: () => this.close() });
  }

  create() {
    this.controls = new Controls(this);
    this.prevTouch = getTouchMode();
    setTouchMode('menu');
    Music.duck(true);
    this.texts = [];
    const w = 520, h = 96 + this.rows.length * 44, x = VIEW_W / 2 - w / 2;
    this.panelY = VIEW_H / 2 - h / 2;
    this.add.rectangle(0, 0, VIEW_W, VIEW_H, 0x07061a, 0.7).setOrigin(0).setInteractive();
    panel(this, x, this.panelY, w, h, 0.95);
    txt(this, VIEW_W / 2, this.panelY + 34, 'OPCIONES', 30, '#7ff6ff').setOrigin(0.5);
    this.cursor = this.add.graphics();
    this.rows.forEach((r, i) => {
      const y = this.rowY(i);
      const label = txt(this, x + 40, y, r.label, 19, r.danger ? '#ff8aa0' : '#ffffff').setOrigin(0, 0.5);
      const value = txt(this, x + w - 40, y, '', 19, '#ffc21f').setOrigin(1, 0.5);
      this.texts.push({ label, value });
      // ratón / táctil: clic en la fila = seleccionarla y activarla; en la mitad derecha, cambia el valor
      const zone = this.add.zone(x + 20, y - 20, w - 40, 40).setOrigin(0).setInteractive({ useHandCursor: true });
      zone.on('pointerdown', (p: Phaser.Input.Pointer) => {
        this.select(i);
        if (r.change) r.change(p.worldX > x + w / 2 + 60 ? 1 : p.worldX > x + w / 2 - 40 ? -1 : 1);
        else r.activate?.();
        this.refresh();
      });
    });
    this.hint = txt(this, VIEW_W / 2, this.panelY + h - 22, '↑ ↓ elegir   ← → cambiar   Enter aceptar   Esc volver', 13, '#b8b0e0', { strokeThickness: 0 }).setOrigin(0.5);
    this.scale.on('fullscreenunsupported', this.noFullscreen, this);
    this.scale.on('enterfullscreen', this.refresh, this);
    this.scale.on('leavefullscreen', this.refresh, this);
    this.events.once('shutdown', () => {
      this.scale.off('fullscreenunsupported', this.noFullscreen, this);
      this.scale.off('enterfullscreen', this.refresh, this);
      this.scale.off('leavefullscreen', this.refresh, this);
    });
    this.refresh();
  }

  private rowY(i: number) { return this.panelY + 84 + i * 44; }

  private noFullscreen() { this.flash('Este navegador no permite pantalla completa'); }

  /** Pantalla de baja latencia: el lienzo se crea así al abrir el juego, por eso el cambio se aplica después. */
  private toggleLowLatency() {
    setSetting('lowLatency', !settings().lowLatency);
    this.flash('Se aplicará la próxima vez que abras el juego');
  }

  private flash(msg: string) {
    this.hint.setText(msg).setColor('#7ff6ff');
    this.time.delayedCall(1800, () => this.hint?.setText('↑ ↓ elegir   ← → cambiar   Enter aceptar   Esc volver').setColor('#b8b0e0'));
  }

  private select(i: number) {
    if (i !== this.sel) { this.sel = i; this.confirmReset = false; Sfx.move(); }
  }

  private refresh() {
    this.rows.forEach((r, i) => {
      this.texts[i].value.setText(r.value());
      this.texts[i].label.setAlpha(i === this.sel ? 1 : 0.75);
    });
    const g = this.cursor; g.clear();
    const y = this.rowY(this.sel);
    g.fillStyle(0x7ff6ff, 0.14); g.fillRoundedRect(VIEW_W / 2 - 240, y - 19, 480, 38, 10);
    g.lineStyle(2, 0x7ff6ff, 0.7); g.strokeRoundedRect(VIEW_W / 2 - 240, y - 19, 480, 38, 10);
  }

  private close() {
    Sfx.select();
    Music.duck(false);
    setTouchMode(this.prevTouch);
    this.scene.resume(this.from);
    this.scene.stop();
  }

  update() {
    const c = this.controls;
    c.update();
    if (c.downPressed) this.select((this.sel + 1) % this.rows.length);
    if (c.upPressed) this.select((this.sel + this.rows.length - 1) % this.rows.length);
    const r = this.rows[this.sel];
    if (c.rightPressed) r.change?.(1);
    if (c.leftPressed) r.change?.(-1);
    if (c.backPressed || c.pausePressed) { this.close(); return; }
    if (c.confirmPressed) { if (r.activate) r.activate(); else r.change?.(1); }
    if (this.scene.isActive()) this.refresh();
  }
}

/** Barra de volumen: ▮▮▮▮▮▯▯▯▯▯  6 */
function bar(v: number) { return '▮'.repeat(v) + '▯'.repeat(10 - v) + `  ${v}`; }
