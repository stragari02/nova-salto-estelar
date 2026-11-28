// Controles táctiles en pantalla (móvil / tablet). Capa HTML encima del juego.
// Cada botón "pulsa" una tecla virtual (TouchLeft, TouchA…) en Controls, así las escenas no cambian.
//  - Cruceta a la izquierda (se puede deslizar el pulgar entre direcciones).
//  - A (saltar / aceptar) y B (correr / disparar) a la derecha.
//  - Arriba a la derecha: pausa (o volver), opciones y, en el mapa, tienda.
// Aparece al tocar la pantalla y se oculta al usar el teclado.
import { virtualDown, virtualUp, onKeyboardUsed } from './Controls';

export type TouchMode = 'game' | 'map' | 'title' | 'menu';

let root: HTMLDivElement | null = null;
let mode: TouchMode = 'title';
let visible = false;

const CSS = `
#touch { position: fixed; inset: 0; pointer-events: none; z-index: 10; user-select: none; -webkit-user-select: none;
  touch-action: none; font-family: "Segoe UI", system-ui, sans-serif; display: none; }
#touch.on { display: block; }
#touch .b { position: absolute; pointer-events: auto; touch-action: none; display: flex; align-items: center; justify-content: center;
  border-radius: 50%; background: rgba(16,12,48,.45); border: 2px solid rgba(127,246,255,.55); color: rgba(255,255,255,.85);
  font-weight: 800; box-sizing: border-box; transition: background .06s; -webkit-tap-highlight-color: transparent; }
#touch .b.down { background: rgba(127,246,255,.45); }
#touch .pad { left: max(18px, env(safe-area-inset-left)); bottom: 18px; width: var(--pad); height: var(--pad); }
#touch .pad i { position: absolute; color: rgba(255,255,255,.75); font-style: normal; font-size: calc(var(--pad) * .16); }
#touch .pad i.l { left: 10%; top: 50%; transform: translateY(-50%); }
#touch .pad i.r { right: 10%; top: 50%; transform: translateY(-50%); }
#touch .pad i.u { top: 6%; left: 50%; transform: translateX(-50%); }
#touch .pad i.d { bottom: 6%; left: 50%; transform: translateX(-50%); }
#touch .pad .dot { position: absolute; width: 34%; height: 34%; left: 33%; top: 33%; border-radius: 50%;
  background: rgba(127,246,255,.35); transition: transform .05s; }
#touch .A { right: max(18px, env(safe-area-inset-right)); bottom: 28px; width: var(--btn); height: var(--btn); font-size: calc(var(--btn) * .4);
  border-color: rgba(76,255,122,.7); }
#touch .B { right: calc(max(18px, env(safe-area-inset-right)) + var(--btn) * 1.15); bottom: 12px; width: calc(var(--btn) * .85); height: calc(var(--btn) * .85);
  font-size: calc(var(--btn) * .32); border-color: rgba(255,194,31,.7); }
#touch .s { top: 8px; width: 42px; height: 42px; font-size: 17px; border-radius: 12px; opacity: .8; }
#touch .pause { right: max(12px, env(safe-area-inset-right)); }
#touch .opt { right: calc(max(12px, env(safe-area-inset-right)) + 50px); }
#touch .shop { right: calc(max(12px, env(safe-area-inset-right)) + 100px); width: 66px; font-size: 13px; }
#touch[data-mode="title"] .pad, #touch[data-mode="title"] .B, #touch[data-mode="title"] .pause { display: none; }
#touch[data-mode="menu"] .B, #touch[data-mode="menu"] .opt { display: none; }
#touch[data-mode="game"] .opt { display: none; }
#touch:not([data-mode="map"]) .shop { display: none; }
#touch .rotate { position: absolute; inset: 0; display: none; align-items: center; justify-content: center; text-align: center;
  background: rgba(7,6,26,.92); color: #7ff6ff; font-size: 20px; font-weight: 700; pointer-events: auto; padding: 24px; }
@media (orientation: portrait) { #touch.on .rotate { display: flex; } }
`;

/** Captura el dedo en el botón (si el navegador lo permite). */
function capture(el: HTMLElement, id: number) { try { el.setPointerCapture(id); } catch { /* sin captura */ } }

function button(cls: string, label: string, code: string) {
  const el = document.createElement('div');
  el.className = `b ${cls}`;
  el.textContent = label;
  const down = (e: PointerEvent) => { e.preventDefault(); capture(el, e.pointerId); el.classList.add('down'); virtualDown(code); };
  const up = () => { el.classList.remove('down'); virtualUp(code); };
  el.addEventListener('pointerdown', down);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('lostpointercapture', up);
  return el;
}

/** Cruceta: la dirección sale del punto tocado respecto al centro (permite diagonales y deslizar). */
function dpad() {
  const el = document.createElement('div');
  el.className = 'b pad';
  el.innerHTML = '<i class="l">◀</i><i class="r">▶</i><i class="u">▲</i><i class="d">▼</i><div class="dot"></div>';
  const dot = el.querySelector('.dot') as HTMLDivElement;
  const dirs = { TouchLeft: false, TouchRight: false, TouchUp: false, TouchDown: false };
  let id: number | null = null;
  // centro y radio de la cruceta: se miden una vez al empezar a tocarla (no se mueve mientras el dedo
  // está encima), no en cada pointermove; así deslizar el pulgar no obliga al navegador a recalcular estilos
  let cx = 0, cy = 0, R = 1;
  const measure = () => { const r = el.getBoundingClientRect(); R = r.width / 2 || 1; cx = r.left + R; cy = r.top + R; };
  const set = (code: keyof typeof dirs, on: boolean) => {
    if (dirs[code] === on) return;
    dirs[code] = on;
    if (on) virtualDown(code); else virtualUp(code);
  };
  const move = (e: PointerEvent) => {
    if (e.pointerId !== id) return;
    const dx = (e.clientX - cx) / R, dy = (e.clientY - cy) / R;
    set('TouchLeft', dx < -0.3); set('TouchRight', dx > 0.3);
    set('TouchUp', dy < -0.5); set('TouchDown', dy > 0.5);
    const k = Math.min(1, Math.hypot(dx, dy));
    const a = Math.atan2(dy, dx);
    dot.style.transform = `translate(${Math.cos(a) * k * R * 0.45}px, ${Math.sin(a) * k * R * 0.45}px)`;
  };
  const end = (e: PointerEvent) => {
    if (e.pointerId !== id) return;
    id = null;
    (Object.keys(dirs) as (keyof typeof dirs)[]).forEach(c => set(c, false));
    dot.style.transform = '';
    el.classList.remove('down');
  };
  el.addEventListener('pointerdown', e => { e.preventDefault(); id = e.pointerId; measure(); capture(el, e.pointerId); el.classList.add('down'); move(e); });
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  return el;
}

function sizes() {
  if (!root) return;
  const vmin = Math.min(window.innerWidth, window.innerHeight);
  root.style.setProperty('--pad', `${Math.round(Math.max(120, Math.min(190, vmin * 0.36)))}px`);
  root.style.setProperty('--btn', `${Math.round(Math.max(64, Math.min(96, vmin * 0.18)))}px`);
}

function show(on: boolean) {
  if (!root || visible === on) return;
  visible = on;
  root.classList.toggle('on', on);
}

/** Crea la capa táctil (una sola vez). */
export function installTouch() {
  if (root) return;
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  root = document.createElement('div');
  root.id = 'touch';
  root.dataset.mode = mode;
  root.append(
    dpad(),
    button('A', 'A', 'TouchA'),
    button('B', 'B', 'TouchB'),
    button('s pause', 'II', 'TouchPause'),
    button('s opt', '⚙', 'TouchOptions'),
    button('s shop', 'Tienda', 'TouchShop'),
  );
  const rotate = document.createElement('div');
  rotate.className = 'rotate';
  rotate.textContent = 'Gira el dispositivo para jugar en horizontal ↻';
  root.appendChild(rotate);
  document.body.appendChild(root);
  sizes();
  window.addEventListener('resize', sizes);
  // aparece con el primer toque; se oculta si se usa el teclado
  window.addEventListener('touchstart', () => show(true), { passive: true });
  window.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') show(true); });
  onKeyboardUsed(() => show(false));
  if (window.matchMedia?.('(pointer: coarse)').matches) show(true);
  // evitar el zoom con doble toque y el menú contextual al mantener pulsado
  document.addEventListener('contextmenu', e => { if (visible) e.preventDefault(); });
}

export function getTouchMode() { return mode; }

/** Cada escena indica qué botones necesita. */
export function setTouchMode(m: TouchMode) {
  mode = m;
  if (root) root.dataset.mode = m;
}
