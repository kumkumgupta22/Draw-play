import { predictShape } from './shape-ai';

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

// Segment pencil marks and classify their shape with the on-device model.
// The first circle becomes the player and subsequent circles become coins.
export function detectPencil(ctx: CanvasRenderingContext2D): Item[] {
  const width = 400, height = 220;
  const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
  const small = canvas.getContext('2d', { willReadFrequently: true })!;
  small.drawImage(ctx.canvas, 0, 0, width, height);
  const data = small.getImageData(0, 0, width, height).data;
  const gray = new Uint8Array(width*height);
  const integral = new Float64Array((width+1)*(height+1));
  for (let y=0; y<height; y++) {
    let sum=0;
    for (let x=0; x<width; x++) {
      const p=y*width+x, v=Math.round(data[p*4]*.299+data[p*4+1]*.587+data[p*4+2]*.114);
      gray[p]=v; sum+=v; integral[(y+1)*(width+1)+x+1]=integral[y*(width+1)+x+1]+sum;
    }
  }
  const mask = new Uint8Array(width*height), stride=width+1;
  for (let y=0; y<height; y++) for (let x=0; x<width; x++) {
    const x1=Math.max(0,x-12), x2=Math.min(width,x+13), y1=Math.max(0,y-12), y2=Math.min(height,y+13);
    const mean=(integral[y2*stride+x2]-integral[y1*stride+x2]-integral[y2*stride+x1]+integral[y1*stride+x1])/((x2-x1)*(y2-y1));
    if (gray[y*width+x] < 85 || mean-gray[y*width+x] > 24) mask[y*width+x]=1;
  }
  const queue=new Int32Array(width*height), result: Item[]=[];
  let hasPlayer=false;
  for (let p=0; p<mask.length; p++) {
    if (!mask[p]) continue;
    let head=0, tail=1, x1=width, x2=0, y1=height, y2=0;
    queue[0]=p; mask[p]=0;
    while (head<tail) {
      const n=queue[head++], x=n%width, y=Math.floor(n/width);
      x1=Math.min(x1,x); x2=Math.max(x2,x); y1=Math.min(y1,y); y2=Math.max(y2,y);
      for (const m of [x ? n-1 : -1, x<width-1 ? n+1 : -1, n-width, n+width]) {
        if (m>=0 && m<mask.length && mask[m]) { mask[m]=0; queue[tail++]=m; }
      }
    }
    const w=x2-x1+1, h=y2-y1+1;
    if (tail<20 || w<4 || h<4 || w*h>width*height*.65) continue;
    let top=0, bottom=0;
    for (let n=0; n<tail; n++) {
      const y=Math.floor(queue[n]/width);
      if (y<y1+h*.35) top++;
      if (y>y1+h*.65) bottom++;
    }
    const prediction=predictShape(queue,tail,width,x1,y1,x2,y2);
    let shape=prediction.shape;
    if (prediction.confidence<.6) {
      shape=w>h*2 ? 'rectangle' : bottom>top*1.55 && h>w*.5 ? 'triangle' : h>w*1.7 ? 'flag' : 'circle';
    }
    let kind: Kind;
    if (shape==='rectangle') kind='platform';
    else if (shape==='triangle') kind='hazard';
    else if (shape==='flag') kind='goal';
    else { kind=hasPlayer ? 'coin' : 'player'; hasPlayer=true; }
    result.push({ id: result.length+1, kind, x:x1*2, y:y1*2, w:w*2, h:h*2 });
    if (result.length>=100) break;
  }
  return result;
}

