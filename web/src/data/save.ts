// Guardado de progreso y estadísticas en localStorage.
export interface LevelRecord {
  cleared: boolean;
  bestTime: number | null;       // segundos
  fragments: [boolean, boolean, boolean];
  bestScore: number;
  /** Logros conseguidos en este reto, del más reciente al más antiguo (t = fecha en ms). */
  log?: { t: number; text: string }[];
  /** Tarjetas ganadas al cruzar el portal ('star' | 'planet' | 'rocket'), la más reciente primero. */
  cards?: string[];
}

export interface SaveData {
  version: 1;
  stats: {
    coins: number; enemies: number; jumps: number; deaths: number;
    levelsCleared: number; playTime: number; bricks: number; powerups: number;
  };
  levels: Record<string, LevelRecord>;
  unlocked: string[];
  lastNode: string;
  /** Astrocitos gastados en la Estación de Kai (los disponibles = stats.coins − spent). */
  spent?: number;
  /** Ya se vio el final del juego (tras vencer al Rey Gremlin). */
  endingSeen?: boolean;
  /** Retos abiertos por un atajo entre mundos (Portal de salto de una sala bonus). */
  warps?: string[];
  /** Mapa animado: retos cuyo desbloqueo ya se animó y mundos cuyo «¡completado!» ya se celebró. */
  seenUnlocked?: string[];
  seenWorlds?: number[];
  /** Ayudas de la primera vez ya mostradas (correr, caja, impulso, cristal…). */
  hints?: string[];
  // ---- logros globales (backlog P3-21, ver data/achievements.ts)
  achievements?: string[];
  /** Jefes derrotados (todas las veces). */
  bosses?: number;
  /** Secretos encontrados, sin repetir: 'bloque:1-3', 'sala:1-3', 'atajo:3-1'. */
  secrets?: string[];
  /** Muertes en cada reto antes de superarlo por primera vez (para «Mundo impecable»). */
  levelDeaths?: Record<string, number>;
  /** Se consiguieron alguna vez 3 cartas iguales. */
  trio?: boolean;
}

// Partidas guardadas (backlog P3-22): 3 ranuras. La 1 usa la clave de siempre (las partidas antiguas siguen ahí).
const BASE_KEY = 'nova-salto-estelar-save';
const SLOT_KEY = 'nova-salto-estelar-ranura';
export const SLOTS = 3;
const slotKey = (n: number) => (n === 1 ? BASE_KEY : `${BASE_KEY}-${n}`);
let slot = (() => { try { const n = parseInt(localStorage.getItem(SLOT_KEY) ?? '1', 10); return n >= 1 && n <= SLOTS ? n : 1; } catch { return 1; } })();
let KEY = slotKey(slot);

export function currentSlot() { return slot; }
/** Cambia de ranura: el guardado se vuelve a leer de ella. */
export function setSlot(n: number) {
  slot = n; KEY = slotKey(n); cache = null;
  try { localStorage.setItem(SLOT_KEY, String(n)); } catch { /* ignorar */ }
}
/** Lee una ranura sin cambiar a ella (null = vacía). */
export function peekSlot(n: number): SaveData | null {
  try { return readSave(slotKey(n)); } catch { return null; }
}

// Copia de seguridad (resiliencia del guardado): antes de escribir una ranura, su contenido anterior
// (que ya se leyó bien) se copia en «<clave>-bak». Si el guardado principal está dañado, se usa la copia.
const bakKey = (key: string) => `${key}-bak`;

function parseSave(raw: string | null): SaveData | null {
  if (!raw) return null;
  try {
    const d = JSON.parse(raw) as SaveData;
    return d && typeof d === 'object' && d.stats && typeof d.stats === 'object' && d.levels && typeof d.levels === 'object' ? d : null;
  } catch { return null; }
}

/** Guardado de una clave, o su copia de seguridad si el principal falta o está dañado (null = vacía). */
function readSave(key: string): SaveData | null {
  const raw = localStorage.getItem(key);
  const main = parseSave(raw);
  if (main) return main;
  const bak = parseSave(localStorage.getItem(bakKey(key)));
  if (bak && raw !== null) console.warn(`[save] «${key}» estaba dañado: se recupera la copia de seguridad`);
  return bak;
}

function fresh(): SaveData {
  return {
    version: 1,
    stats: { coins: 0, enemies: 0, jumps: 0, deaths: 0, levelsCleared: 0, playTime: 0, bricks: 0, powerups: 0 },
    levels: {},
    unlocked: ['1-1'],
    lastNode: '1-1',
  };
}

let cache: SaveData | null = null;

export function load(): SaveData {
  if (cache) return cache;
  try {
    const d = readSave(KEY);
    if (d) {
      const f = fresh();
      cache = { ...f, ...d, stats: { ...f.stats, ...d.stats } };
      return cache;
    }
  } catch { /* almacenamiento no disponible */ }
  cache = fresh();
  return cache;
}

export function persist() {
  try {
    const data = JSON.stringify(load());
    // la versión anterior pasa a ser la copia de seguridad, solo si era válida (no se copia un guardado dañado)
    const prev = localStorage.getItem(KEY);
    if (prev !== null && prev !== data && parseSave(prev)) localStorage.setItem(bakKey(KEY), prev);
    localStorage.setItem(KEY, data);
  } catch { /* ignorar */ }
}

export function levelRecord(id: string): LevelRecord {
  const s = load();
  return s.levels[id] ?? { cleared: false, bestTime: null, fragments: [false, false, false], bestScore: 0 };
}

/** Retos obligatorios logrados (0-2): completar el nivel y los 3 fragmentos. */
export function challengesDone(id: string): number {
  const r = levelRecord(id);
  return (r.cleared ? 1 : 0) + (r.fragments.every(Boolean) ? 1 : 0);
}

/** Reto opcional: contrarreloj (terminar por debajo de parTime). */
export function timeChallengeDone(id: string, parTime: number | undefined): boolean {
  const r = levelRecord(id);
  return !!parTime && r.bestTime !== null && r.bestTime <= parTime;
}

/** Un reto está desbloqueado cuando todos sus requisitos están completados (o lo abrió un atajo). */
export function nodeUnlocked(requires: string[], id?: string): boolean {
  if (id && load().warps?.includes(id)) return true;
  return requires.every(r => levelRecord(r).cleared);
}

/** Los últimos n logros de un reto (más reciente primero). */
export function recentAchievements(id: string, n = 3) {
  return (levelRecord(id).log ?? []).slice(0, n);
}

/** Las últimas n tarjetas ganadas en un reto (más reciente primero). */
export function recentCards(id: string, n = 5) {
  return (levelRecord(id).cards ?? []).slice(0, n);
}

/** Astrocitos que se pueden gastar en la Estación de Kai. */
export function wallet(): number {
  const s = load();
  return Math.max(0, s.stats.coins - (s.spent ?? 0));
}

/** Fragmentos estelares conseguidos en total (todas las partidas). */
export function totalFragments(): number {
  return Object.values(load().levels).reduce((n, r) => n + r.fragments.filter(Boolean).length, 0);
}

/** Mejoras permanentes que se desbloquean al reunir fragmentos estelares (automáticas). */
export const UPGRADES = [
  { id: 'iman', need: 15, name: 'Imán de astrocitos', desc: 'Los astrocitos cercanos vuelan hacia Nova' },
  { id: 'campo', need: 40, name: 'Campo de entrada', desc: 'Cada reto empieza con 3 s de campo de fuerza' },
  { id: 'reserva', need: 90, name: 'Traje de reserva', desc: 'Tras perder una vida vuelves con el traje de combate' },
] as const;
export type UpgradeId = typeof UPGRADES[number]['id'];

export function hasUpgrade(id: UpgradeId): boolean {
  const u = UPGRADES.find(x => x.id === id)!;
  return totalFragments() >= u.need;
}

/** Borrar la partida: también su copia de seguridad (si no, un fallo posterior resucitaría la partida borrada). */
export function resetSave() {
  cache = fresh();
  try { localStorage.removeItem(bakKey(KEY)); localStorage.setItem(KEY, JSON.stringify(cache)); } catch { /* ignorar */ }
}
