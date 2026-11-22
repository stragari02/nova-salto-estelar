// Guardado de progreso y estadísticas en localStorage.
export interface LevelRecord {
  cleared: boolean;
  bestTime: number | null;       // segundos
  fragments: [boolean, boolean, boolean];
  bestScore: number;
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

export function resetSave() { cache = fresh(); persist(); }
