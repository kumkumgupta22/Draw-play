import { colors, sample, type Item } from './level';

export type Mode = 'platformer' | 'maze' | 'racer';
export const modes: { id: Mode; name: string; description: string }[] = [
  { id: 'platformer', name: 'Platformer', description: 'Jump and collect' },
  { id: 'maze', name: 'Maze', description: 'Find your way' },
  { id: 'racer', name: 'Racer', description: 'Drive to the flag' }
];
export const isMode = (value: unknown): value is Mode => modes.some(m => m.id === value);

export function drawingFor(items: Item[]) {
  const shapes = items.map(i => {
    const { x, y, w, h, kind } = i;
    if (kind === 'platform') return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="${colors[kind]}"/>`;
    if (kind === 'hazard') return `<path d="M${x} ${y+h} L${x+w/2} ${y} L${x+w} ${y+h}Z" fill="${colors[kind]}" stroke="#343632" stroke-width="2"/>`;
    if (kind === 'goal') return `<path d="M${x+3} ${y+h} V${y} L${x+w} ${y+h*.2} L${x+3} ${y+h*.48}" fill="${colors[kind]}" stroke="#343632" stroke-width="3"/>`;
    return `<ellipse cx="${x+w/2}" cy="${y+h/2}" rx="${w/2}" ry="${h/2}" fill="${colors[kind]}" stroke="#343632" stroke-width="2"/>`;
  }).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 440"><defs><pattern id="d" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="10" cy="10" r="1" fill="#d9d8ce"/></pattern></defs><path fill="#fffdf5" d="M0 0h800v440H0z"/><path fill="url(#d)" d="M0 0h800v440H0z"/>${shapes}</svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

function mazeExample(): Item[] {
  const cols = 19, rows = 9;
  const open = Array.from({ length: rows }, () => Array<boolean>(cols).fill(false));
  let seed = 329;
  const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const stack: [number, number][] = [[1, 1]];
  open[1][1] = true;
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const next = [[2, 0], [-2, 0], [0, 2], [0, -2]]
      .map(([dx, dy]) => [x + dx, y + dy, dx, dy])
      .filter(([nx, ny]) => nx > 0 && nx < cols-1 && ny > 0 && ny < rows-1 && !open[ny][nx]);
    if (!next.length) { stack.pop(); continue; }
    const [nx, ny, dx, dy] = next[Math.floor(random() * next.length)];
    open[y+dy/2][x+dx/2] = true; open[ny][nx] = true; stack.push([nx, ny]);
  }
  const cw = 40, ch = 42, ox = 20, oy = 31;
  const out: Item[] = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols;) {
      if (open[y][x]) { x++; continue; }
      const start = x;
      while (x < cols && !open[y][x]) x++;
      out.push({ id: out.length+1, kind: 'platform', x: ox+start*cw, y: oy+y*ch, w: (x-start)*cw, h: ch });
    }
  }
  out.push({ id: out.length+1, kind: 'player', x: ox+cw+6, y: oy+ch+7, w: 28, h: 28 });
  out.push({ id: out.length+1, kind: 'goal', x: ox+17*cw+6, y: oy+7*ch+6, w: 28, h: 30 });
  return out;
}

export function example(mode: Mode): { items: Item[]; image: string } {
  if (mode === 'platformer') return { items: sample.map(i => ({ ...i })), image: '/sample-drawing.svg' };
  const items: Item[] = mode === 'maze' ? mazeExample() : [
    { id: 1, kind: 'player', x: 65, y: 330, w: 28, h: 28 },
    { id: 2, kind: 'platform', x: 30, y: 32, w: 740, h: 16 },
    { id: 3, kind: 'platform', x: 30, y: 392, w: 740, h: 16 },
    { id: 4, kind: 'platform', x: 30, y: 48, w: 16, h: 344 },
    { id: 5, kind: 'platform', x: 754, y: 48, w: 16, h: 344 },
    { id: 6, kind: 'platform', x: 200, y: 160, w: 380, h: 110 },
    { id: 7, kind: 'hazard', x: 130, y: 300, w: 28, h: 28 },
    { id: 8, kind: 'coin', x: 650, y: 295, w: 20, h: 20 },
    { id: 9, kind: 'coin', x: 390, y: 84, w: 20, h: 20 },
    { id: 10, kind: 'goal', x: 80, y: 74, w: 30, h: 35 }
  ];
  return { items, image: drawingFor(items) };
}
