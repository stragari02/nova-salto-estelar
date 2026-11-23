// Acceso a los datos compartidos (../shared). Los mismos JSON los usa la versión nativa.
import worldsJson from '../../../shared/worlds.json';

export interface LevelData {
  id: string; name: string; world: number; theme: string;
  time: number; parTime: number; rows: string[];
  /** 'nivel' | 'fortaleza' | 'nave' | 'castillo' (los hechos a mano no lo traen: son niveles) */
  kind?: string;
  /** Dificultad 1-10 (se muestra en el Mapa Estelar) */
  difficulty?: number;
  /**
   * Sala bonus secreta (tools/secretos.mjs): se entra agachándose sobre el silo `entry` (tile de la boca) y se
   * sale por su silo de salida, apareciendo sobre el silo `exit` del nivel. `rows` = la sala (mismo alto que el
   * nivel; 25 tiles de ancho = una pantalla). `warp` = reto al que lleva el Portal de salto `&` (atajo entre mundos).
   */
  bonus?: { entry: [number, number]; exit: [number, number]; rows: string[]; warp?: string };
}
/** requires: retos que deben estar completados para desbloquear este (todos). */
export interface NodeData { id: string; type: 'nivel' | 'fortaleza' | 'nave' | 'castillo'; name: string; level: string | null; requires: string[] }
export interface WorldData { id: number; name: string; theme: string; color: string; nodes: NodeData[] }

// Todos los niveles de shared/levels/*.json se cargan solos (los genera tools/gen-levels.mjs;
// 1-1 y 1-2 están hechos a mano).
const files = import.meta.glob<LevelData>('../../../shared/levels/*.json', { eager: true, import: 'default' });
const LEVELS: Record<string, LevelData> = Object.fromEntries(Object.values(files).map(l => [l.id, l]));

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
