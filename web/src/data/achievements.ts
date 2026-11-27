// Logros globales (backlog P3-21). Se calculan a partir del guardado; los conseguidos se recuerdan en
// save.achievements para avisar solo una vez. checkAchievements() devuelve los nuevos.
import { load, persist, levelRecord, timeChallengeDone, totalFragments, SaveData } from './save';
import { WORLDS, getLevel, allNodes } from './levels';

export interface Achievement {
  id: string; name: string; desc: string; icon: string;
  /** Meta (por defecto 1) y valor actual, para mostrar el progreso. */
  goal?: number;
  value: (s: SaveData) => number;
}

const worldsDone = () => WORLDS.filter(w => w.nodes.every(n => levelRecord(n.id).cleared));
const timeDone = () => allNodes().filter(n => timeChallengeDone(n.id, getLevel(n.level)?.parTime)).length;
const b = (v: boolean) => (v ? 1 : 0);

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'despegue', icon: '🚀', name: 'Despegue', desc: 'Supera tu primer reto', value: s => s.stats.levelsCleared },
  { id: 'medio', icon: '🪐', name: 'Medio camino', desc: 'Completa 4 mundos enteros', goal: 4, value: () => worldsDone().length },
  { id: 'libertadora', icon: '👑', name: 'Libertadora', desc: 'Derrota al Rey Gremlin', value: () => b(levelRecord('8-C').cleared) },
  { id: 'robots100', icon: '🤖', name: 'Cazarrobots', desc: 'Derrota a 100 robots', goal: 100, value: s => s.stats.enemies },
  { id: 'robots500', icon: '⚙️', name: 'Chatarrería', desc: 'Derrota a 500 robots', goal: 500, value: s => s.stats.enemies },
  { id: 'jefes', icon: '💥', name: 'Rompejefes', desc: 'Derrota a 10 jefes', goal: 10, value: s => s.bosses ?? 0 },
  { id: 'astrocitos', icon: '🪙', name: 'Bolsillos llenos', desc: 'Reúne 1000 astrocitos', goal: 1000, value: s => s.stats.coins },
  { id: 'ladrillos', icon: '🧱', name: 'Demoledora', desc: 'Rompe 200 bloques de chatarra', goal: 200, value: s => s.stats.bricks },
  { id: 'frag30', icon: '⭐', name: 'Cazafragmentos', desc: 'Encuentra 30 fragmentos estelares', goal: 30, value: () => totalFragments() },
  { id: 'frag270', icon: '🌌', name: 'Constelación completa', desc: 'Encuentra los 270 fragmentos', goal: 270, value: () => totalFragments() },
  { id: 'reloj10', icon: '⏱️', name: 'Contra el reloj', desc: 'Supera 10 contrarrelojes', goal: 10, value: () => timeDone() },
  {
    id: 'impecable', icon: '🛡️', name: 'Mundo impecable', desc: 'Completa un mundo sin morir en ninguno de sus retos',
    value: s => b(worldsDone().some(w => w.nodes.every(n => !(s.levelDeaths?.[n.id])))),
  },
  { id: 'secretos', icon: '🔍', name: 'Buscatesoros', desc: 'Descubre 10 secretos (bloques ocultos y salas)', goal: 10, value: s => (s.secrets ?? []).length },
  { id: 'atajo', icon: '🌀', name: 'Atajo estelar', desc: 'Cruza un Portal de salto', value: s => b((s.secrets ?? []).some(x => x.startsWith('atajo:'))) },
  { id: 'trio', icon: '🃏', name: 'Tres iguales', desc: 'Consigue 3 tarjetas iguales seguidas', value: s => b(!!s.trio) },
  {
    id: 'cien', icon: '🏆', name: '100 %', desc: 'Supera todos los retos con sus 3 fragmentos',
    value: () => b(allNodes().every(n => { const r = levelRecord(n.id); return r.cleared && r.fragments.every(Boolean); })),
  },
];

/** Comprueba los logros; guarda y devuelve los que se acaban de conseguir. */
export function checkAchievements(): Achievement[] {
  const s = load();
  const have = new Set(s.achievements ?? []);
  const fresh = ACHIEVEMENTS.filter(a => !have.has(a.id) && a.value(s) >= (a.goal ?? 1));
  if (fresh.length) { s.achievements = [...have, ...fresh.map(a => a.id)]; persist(); }
  return fresh;
}

/** Apunta un secreto encontrado (sin repetir). */
export function noteSecret(key: string) {
  const s = load();
  if ((s.secrets ?? []).includes(key)) return;
  s.secrets = [...(s.secrets ?? []), key];
  persist();
}
