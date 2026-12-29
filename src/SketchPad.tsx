import { useEffect, useRef, useState } from 'react';
import { colors, kinds, labels, type Kind } from './level';

type Tool = 'pen' | 'rectangle' | 'circle' | 'triangle' | 'flag';
type Point = { x: number; y: number };
type Stroke = { tool: Tool; color: string; points: Point[] };
const tools: Tool[] = ['pen', 'rectangle', 'circle', 'triangle', 'flag'];

function paint(ctx: CanvasRenderingContext2D, strokes: Stroke[]) {
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, 800, 440);
  for (const s of strokes) {
    const a = s.points[0], b = s.points[s.points.length-1];
    ctx.strokeStyle = s.color; ctx.fillStyle = s.color;
    ctx.lineWidth = 8; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    if (s.tool === 'pen') {
      ctx.moveTo(a.x, a.y);
      for (const p of s.points) ctx.lineTo(p.x, p.y);
      if (s.points.length === 1) { ctx.arc(a.x, a.y, 4, 0, Math.PI*2); ctx.fill(); } else ctx.stroke();
      continue;
    }
    const x = Math.min(a.x,b.x), y = Math.min(a.y,b.y), w = Math.abs(b.x-a.x), h = Math.abs(b.y-a.y);
    if (w < 2 || h < 2) continue;
    if (s.tool === 'rectangle') ctx.fillRect(x,y,w,h);
    if (s.tool === 'circle') { ctx.ellipse(x+w/2,y+h/2,w/2,h/2,0,0,Math.PI*2); ctx.fill(); }
    if (s.tool === 'triangle') { ctx.moveTo(x,y+h); ctx.lineTo(x+w/2,y); ctx.lineTo(x+w,y+h); ctx.closePath(); ctx.fill(); }
    if (s.tool === 'flag') {
      ctx.moveTo(x+3,y+h); ctx.lineTo(x+3,y); ctx.lineTo(x+w,y+h*.18);
      ctx.lineTo(x+3,y+h*.5); ctx.stroke();
    }
  }
}
export function SketchPad({ close, apply }: { close: () => void; apply: (canvas: HTMLCanvasElement) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<Stroke[]>([]);
  const active = useRef<Stroke | null>(null);
  const pointer = useRef<number | null>(null);
  const [tool, setTool] = useState<Tool>('pen');
  const [kind, setKind] = useState<Kind>('player');
  const [count, setCount] = useState(0);
  function redraw() {
    const ctx = canvas.current?.getContext('2d');
    if (ctx) paint(ctx, active.current ? [...strokes.current, active.current] : strokes.current);
  }
  useEffect(redraw, []);
  function position(e: React.PointerEvent<HTMLCanvasElement>): Point {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: Math.max(0,Math.min(800,(e.clientX-r.left)*800/r.width)), y: Math.max(0,Math.min(440,(e.clientY-r.top)*440/r.height)) };
  }
  function finish(e: React.PointerEvent<HTMLCanvasElement>) {
    if (pointer.current !== e.pointerId || !active.current) return;
    strokes.current.push(active.current); active.current = null; pointer.current = null;
    setCount(strokes.current.length); redraw();
  }
  return <div className="modal-backdrop" onClick={close}>
    <section className="modal sketch-modal" role="dialog" aria-modal="true" aria-labelledby="sketch-title" onClick={e => e.stopPropagation()}>
      <div className="modal-head"><h2 id="sketch-title">Draw in the studio</h2><button className="icon-button" aria-label="Close drawing pad" onClick={close}>×</button></div>
      <p>Choose a color and tool, then draw with your finger, pen or mouse.</p>
      <div className="sketch-tools">
        <label>Tool <select value={tool} onChange={e => setTool(e.target.value as Tool)}>{tools.map(t => <option key={t} value={t}>{t[0].toUpperCase()+t.slice(1)}</option>)}</select></label>
        <div className="swatches" aria-label="Drawing colors">{kinds.map(k => <button key={k} aria-label={labels[k]} aria-pressed={kind === k} title={labels[k]}
          style={{ background: colors[k] }} onClick={() => setKind(k)}/>)}</div>
      </div>
      <canvas ref={canvas} width={800} height={440} className="sketch-canvas" aria-label="Drawing canvas"
        onPointerDown={e => {
          if (pointer.current !== null) return;
          e.currentTarget.setPointerCapture(e.pointerId); pointer.current = e.pointerId;
          active.current = { tool, color: colors[kind], points: [position(e)] }; redraw();
        }}
        onPointerMove={e => {
          if (pointer.current !== e.pointerId || !active.current) return;
          const s = active.current, p = position(e);
          if (s.tool === 'pen') s.points.push(p); else s.points = [s.points[0], p];
          redraw();
        }} onPointerUp={finish} onPointerCancel={finish}/>
      <div className="sketch-actions">
        <button className="secondary" disabled={!count} onClick={() => { strokes.current.pop(); setCount(strokes.current.length); redraw(); }}>Undo</button>
        <button className="secondary" disabled={!count} onClick={() => { strokes.current = []; setCount(0); redraw(); }}>Clear</button>
        <button className="primary" disabled={!count} onClick={() => canvas.current && apply(canvas.current)}>Use drawing</button>
      </div>
    </section>
  </div>;
}
