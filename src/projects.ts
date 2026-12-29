import { kinds, type Item } from './level';
import { drawingFor, isMode, type Mode } from './modes';

export type Project = { id: string; name: string; mode: Mode; items: Item[]; image: string; updated: number };
const KEY = 'draw-play-projects-v1';

export function readProjects(): Project[] {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(KEY) || '[]');
    if (!Array.isArray(data)) return [];
    return data.flatMap(p => {
      const level = validateLevel(p);
      if (!level || typeof p.id !== 'string' || typeof p.updated !== 'number') return [];
      const image = typeof p.image === 'string' && /^(data:image\/(png|jpeg|webp|svg\+xml)[;,]|\/sample-drawing\.svg$)/.test(p.image)
        ? p.image : drawingFor(level.items);
      return [{ ...level, id: p.id, updated: p.updated, image }];
    });
  } catch { return []; }
}
export function writeProjects(projects: Project[]) {
  localStorage.setItem(KEY, JSON.stringify(projects));
}
export function validateLevel(value: unknown): { name: string; mode: Mode; items: Item[] } | null {
  if (!value || typeof value !== 'object') return null;
  const p = value as Record<string, unknown>;
  if (!isMode(p.mode) || typeof p.name !== 'string' || !Array.isArray(p.items) || !p.items.length || p.items.length > 250) return null;
  const items: Item[] = [];
  for (const raw of p.items) {
    if (!raw || typeof raw !== 'object') return null;
    const i = raw as Item;
    if (!kinds.includes(i.kind) || ![i.x,i.y,i.w,i.h].every(Number.isFinite)
      || i.x < 0 || i.y < 0 || i.w < 2 || i.h < 2 || i.x+i.w > 800.01 || i.y+i.h > 440.01) return null;
    items.push({ id: items.length+1, kind: i.kind, x: i.x, y: i.y, w: i.w, h: i.h });
  }
  return { name: p.name.trim().slice(0, 60) || 'Untitled level', mode: p.mode, items };
}
export function shareUrl(name: string, mode: Mode, items: Item[]) {
  const compact = JSON.stringify({ name, mode, items: items.map(i => ({ ...i,
    x: Math.round(i.x), y: Math.round(i.y), w: Math.round(i.w), h: Math.round(i.h) })) });
  const bytes = new TextEncoder().encode(compact);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  const encoded = btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${location.origin}${location.pathname}#level=${encoded}`;
}
export function readShared() {
  const encoded = new URLSearchParams(location.hash.slice(1)).get('level');
  if (!encoded) return null;
  try {
    if (encoded.length > 60000) return null;
    const binary = atob(encoded.replace(/-/g, '+').replace(/_/g, '/'));
    const bytes = Uint8Array.from(binary, c => c.charCodeAt(0));
    return validateLevel(JSON.parse(new TextDecoder().decode(bytes)));
  } catch { return null; }
}
export function downloadLevel(name: string, mode: Mode, items: Item[]) {
  const blob = new Blob([JSON.stringify({ name, mode, items }, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = (name.replace(/[^a-z0-9-]+/gi, '-').toLowerCase() || 'level') + '.json';
  a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
