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
}

const KEY = 'nova-salto-estelar-save';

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
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const d = JSON.parse(raw) as SaveData;
      const f = fresh();
      cache = { ...f, ...d, stats: { ...f.stats, ...d.stats } };
      return cache;
    }
  } catch { /* almacenamiento no disponible */ }
  cache = fresh();
  return cache;
}

export function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(load())); } catch { /* ignorar */ }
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

export function resetSave() { cache = fresh(); persist(); }
