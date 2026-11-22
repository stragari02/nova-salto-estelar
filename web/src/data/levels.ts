// Acceso a los datos compartidos (../shared). Los mismos JSON los usa la versión nativa.
import worldsJson from '../../../shared/worlds.json';
import level11 from '../../../shared/levels/1-1.json';
import level12 from '../../../shared/levels/1-2.json';

export interface LevelData {
  id: string; name: string; world: number; theme: string;
  time: number; parTime: number; rows: string[];
}
/** requires: retos que deben estar completados para desbloquear este (todos). */
export interface NodeData { id: string; type: 'nivel' | 'fortaleza' | 'nave' | 'castillo'; name: string; level: string | null; requires: string[] }
export interface WorldData { id: number; name: string; theme: string; color: string; nodes: NodeData[] }

// Para añadir un nivel: importar su JSON y registrarlo aquí.
const LEVELS: Record<string, LevelData> = {
  '1-1': level11 as LevelData,
  '1-2': level12 as LevelData,
};

export const WORLDS: WorldData[] = (worldsJson as { worlds: WorldData[] }).worlds;

export function getLevel(id: string | null): LevelData | null {
  return id ? LEVELS[id] ?? null : null;
}

export function allNodes(): NodeData[] {
  return WORLDS.flatMap(w => w.nodes);
}

export function findNode(id: string): NodeData | undefined {
  return allNodes().find(n => n.id === id);
}
