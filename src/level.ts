export type Kind = 'player' | 'platform' | 'coin' | 'hazard' | 'goal';
export type Item = { id: number; kind: Kind; x: number; y: number; w: number; h: number };
export const kinds: Kind[] = ['player', 'platform', 'coin', 'hazard', 'goal'];
export const labels: Record<Kind, string> = {
  player: 'Player', platform: 'Platforms', coin: 'Coins', hazard: 'Hazards', goal: 'Finish'
};
export const colors: Record<Kind, string> = {
  player: '#5b8ff2', platform: '#343632', coin: '#f5c848', hazard: '#ef6257', goal: '#61b77b'
};
export const sample: Item[] = [
  { id: 1, kind: 'player', x: 77, y: 283, w: 62, h: 61 },
  { id: 2, kind: 'platform', x: 39, y: 356, w: 720, h: 26 },
  { id: 3, kind: 'platform', x: 213, y: 283, w: 156, h: 21 },
  { id: 4, kind: 'platform', x: 465, y: 244, w: 124, h: 21 },
  { id: 5, kind: 'coin', x: 248, y: 239, w: 32, h: 35 },
  { id: 6, kind: 'coin', x: 308, y: 237, w: 33, h: 35 },
  { id: 7, kind: 'coin', x: 514, y: 198, w: 33, h: 34 },
  { id: 8, kind: 'hazard', x: 384, y: 313, w: 50, h: 42 },
  { id: 9, kind: 'goal', x: 688, y: 285, w: 44, h: 70 }
];

// Classify pixels by ink color, then find connected regions at half resolution.
export function detect(ctx: CanvasRenderingContext2D): Item[] {
  const small = document.createElement('canvas');
  small.width = 400; small.height = 220;
  const s = small.getContext('2d', { willReadFrequently: true })!;
  s.drawImage(ctx.canvas, 0, 0, 400, 220);
  const pixels = s.getImageData(0, 0, 400, 220).data;
  const mask = new Uint8Array(400 * 220);
  for (let i = 0; i < mask.length; i++) {
    const [r, g, b] = [pixels[i * 4], pixels[i * 4 + 1], pixels[i * 4 + 2]];
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    if (max < 85) mask[i] = 2;
    else if (max - min > 45) {
      if (b > r * 1.18 && b > g * 1.08) mask[i] = 1;
      else if (r > 135 && g > 105 && b < g * .76 && r < g * 1.65) mask[i] = 3;
      else if (r > g * 1.3 && r > b * 1.2) mask[i] = 4;
      else if (g > r * 1.12 && g > b * 1.08) mask[i] = 5;
    }
  }
  const seen = new Uint8Array(mask.length), result: Item[] = [];
  const queue = new Int32Array(mask.length);
  for (let start = 0; start < mask.length; start++) {
    const c = mask[start];
    if (!c || seen[start]) continue;
    let head = 0, tail = 1, minX = 400, minY = 220, maxX = 0, maxY = 0;
    queue[0] = start; seen[start] = 1;
    while (head < tail) {
      const p = queue[head++], x = p % 400, y = Math.floor(p / 400);
      minX = Math.min(minX, x); maxX = Math.max(maxX, x);
      minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      const neighbors = [x > 0 ? p - 1 : -1, x < 399 ? p + 1 : -1, p - 400, p + 400];
      for (const n of neighbors) if (n >= 0 && n < mask.length && !seen[n] && mask[n] === c) {
        seen[n] = 1; queue[tail++] = n;
      }
    }
    const w = maxX - minX + 1, h = maxY - minY + 1;
    if (tail < 24 || w < 4 || h < 4 || (c === 2 && w < h * 1.8)) continue;
    const kind = kinds[c - 1];
    result.push({ id: result.length + 1, kind, x: minX * 2, y: minY * 2, w: w * 2, h: h * 2 });
  }
  return result.sort((a, b) => b.w * b.h - a.w * a.h).slice(0, 60);
}
