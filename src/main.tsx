import { useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Icon } from './Icons';
import { Game } from './Game';
import { TopDown } from './TopDown';
import { ProjectDialog } from './ProjectDialog';
import { SketchPad } from './SketchPad';
import { colors, detect, detectPencil, kinds, labels, type Item, type Kind } from './level';
import { drawingFor, example, modes, type Mode } from './modes';
import { readProjects, readShared, shareUrl, writeProjects, type Project } from './projects';
import './style.css';

function Shape({ kind }: { kind: Kind }) {
  return <span className={`shape shape-${kind}`} style={{ '--ink': colors[kind] } as React.CSSProperties} aria-hidden="true">
    {kind === 'goal' && <svg viewBox="0 0 28 28"><path d="M7 24V4l15 4-4 7-11-3" fill={colors.goal} stroke="#33764b" strokeWidth="2.3" strokeLinejoin="round"/></svg>}
    {kind === 'hazard' && <svg viewBox="0 0 28 28"><path d="M3 23 14 4l11 19Z" fill={colors.hazard} stroke="#a83e38" strokeWidth="2" strokeLinejoin="round"/></svg>}
  </span>;
}

function App() {
  const [shared] = useState(readShared);
  const [mode, setMode] = useState<Mode>(shared?.mode ?? 'platformer');
  const [items, setItems] = useState<Item[]>(() => shared?.items ?? example('platformer').items);
  const [image, setImage] = useState(() => shared ? drawingFor(shared.items) : '/sample-drawing.svg');
  const [filename, setFilename] = useState(shared?.name ?? 'Example drawing');
  const [name, setName] = useState(shared?.name ?? 'Untitled level');
  const [isExample, setIsExample] = useState(!shared);
  const [projectId, setProjectId] = useState<string | null>(null);
  const [projects, setProjects] = useState<Project[]>(readProjects);
  const [dialog, setDialog] = useState<'save' | 'library' | 'share' | 'cloud' | null>(null);
  const [notice, setNotice] = useState('');
  const [scanStyle, setScanStyle] = useState<'color' | 'pencil'>('color');
  const [sketching, setSketching] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [regions, setRegions] = useState(false);
  const [guide, setGuide] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [addKind, setAddKind] = useState<Kind>('coin');
  const upload = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const drag = useRef<{ id: number; dx: number; dy: number } | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const gameSection = useRef<HTMLElement>(null);
  const active = items.find(i => i.id === selected);

  function changed() { setIsExample(false); setPlaying(false); setNotice(''); }
  function changeMode(next: Mode) {
    if (next === mode) return;
    setMode(next); setPlaying(false); setSelected(null); setNotice('');
    if (isExample) {
      const ex = example(next); setItems(ex.items); setImage(ex.image);
      setFilename('Example drawing'); setRegions(false);
    }
  }
  function saveProject(projectName: string) {
    const id = projectId ?? crypto.randomUUID();
    const p: Project = { id, name: projectName, mode, items, image, updated: Date.now() };
    const next = [p, ...projects.filter(x => x.id !== id)];
    try { writeProjects(next); setProjects(next); setProjectId(id); setName(projectName); setDialog(null); setNotice('Project saved on this device.'); }
    catch { setNotice('Storage is full. Download a level file from Share to keep a copy.'); setDialog(null); }
  }
  function removeProject(id: string) {
    const next = projects.filter(p => p.id !== id);
    try { writeProjects(next); setProjects(next); if (projectId === id) setProjectId(null); }
    catch { setNotice('Could not update local storage.'); setDialog(null); }
  }
  function importLibrary(incoming: Project[]) {
    const next = [...incoming, ...projects];
    try { writeProjects(next); setProjects(next); setDialog(null); setNotice(`Imported ${incoming.length} projects.`); }
    catch { setDialog(null); setNotice('Storage is full. Import fewer projects or remove an old one.'); }
  }
  function openLevel(level: { name: string; mode: Mode; items: Item[] }, p?: Project) {
    setMode(level.mode); setItems(level.items.map(i => ({ ...i }))); setName(level.name);
    setImage(p?.image ?? drawingFor(level.items)); setFilename(p ? p.name : 'Imported level');
    setProjectId(p?.id ?? null); setIsExample(false); setPlaying(false); setSelected(null);
    setRegions(true); setDialog(null); setNotice('Level opened in the studio.');
  }

  function loadFile(file?: File) {
    if (!file) return;
    if (!file.type.startsWith('image/')) { setError('Please choose an image file.'); return; }
    if (file.size > 20 * 1024 * 1024) { setError('Please choose an image under 20 MB.'); return; }
    setBusy(true); setError('');
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas'); canvas.width = 800; canvas.height = 440;
        const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
        ctx.fillStyle = '#fffdf5'; ctx.fillRect(0, 0, 800, 440);
        const scale = Math.min(800 / img.width, 440 / img.height);
        const w = img.width * scale, h = img.height * scale;
        ctx.drawImage(img, (800 - w) / 2, (440 - h) / 2, w, h);
        setItems(scanStyle === 'pencil' ? detectPencil(ctx) : detect(ctx)); setImage(canvas.toDataURL('image/jpeg', .82)); setFilename(file.name);
        changed();
        setSelected(null); setRegions(true); setPlaying(false);
      } catch { setError('This image could not be processed. Try another photo.'); }
      finally { URL.revokeObjectURL(url); setBusy(false); }
    };
    img.onerror = () => { URL.revokeObjectURL(url); setBusy(false); setError('This image format could not be opened. Try a PNG or JPG.'); };
    img.src = url;
  }
  function resetSample() {
    const ex = example(mode); setItems(ex.items); setImage(ex.image); setFilename('Example drawing');
    setSelected(null); setRegions(false); setPlaying(false); setError('');
    setIsExample(true); setProjectId(null); setName('Untitled level'); setNotice('');
  }
  function rescan() {
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas'); canvas.width = 800; canvas.height = 440;
        const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
        ctx.drawImage(img, 0, 0, 800, 440);
        setItems(scanStyle === 'pencil' ? detectPencil(ctx) : detect(ctx));
        setSelected(null); setRegions(true); changed(); setError('');
      } catch { setError('Could not scan this drawing.'); }
    };
    img.onerror = () => setError('Could not open this drawing.');
    img.src = image;
  }
  function useSketch(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    setItems(scanStyle === 'pencil' ? detectPencil(ctx) : detect(ctx));
    setImage(canvas.toDataURL('image/png')); setFilename('Digital sketch');
    setSelected(null); setRegions(true); setSketching(false); changed(); setError('');
  }
  function selectKind(kind: Kind) {
    const matching = items.filter(i => i.kind === kind);
    if (!matching.length) return;
    const index = matching.findIndex(i => i.id === selected);
    setSelected(matching[(index + 1) % matching.length].id); setRegions(true);
  }
  function addObject() {
    const id = Math.max(0, ...items.map(i => i.id)) + 1;
    setItems(old => [...old, { id, kind: addKind, x: 365, y: 185, w: addKind === 'platform' ? 100 : 32, h: addKind === 'platform' ? 18 : 32 }]);
    setSelected(id); setRegions(true); changed();
  }
  function point(e: React.PointerEvent<SVGElement>) {
    const rect = svg.current!.getBoundingClientRect();
    return { x: (e.clientX - rect.left) * 800 / rect.width, y: (e.clientY - rect.top) * 440 / rect.height };
  }
  function generate() {
    setPlaying(true);
    setTimeout(() => gameSection.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  }
  return <div className="app">
    <header className="topbar">
      <div className="topbar-inner">
        <div className="brand"><span className="brand-mark"><Icon name="logo" size={27}/></span><span>Draw <i>&</i> Play</span></div>
        <div className="top-actions"><span className="studio-tag"><span/> Creative Studio</span><button className="help-button" onClick={() => setDialog('library')}><Icon name="layers" size={18}/> Library</button><button className="help-button" onClick={() => setGuide(true)}><Icon name="help" size={18}/> How it works</button></div>
      </div>
    </header>
    <main className="shell">
      <section className="intro">
        <svg className="intro-art" viewBox="0 0 230 120" aria-hidden="true">
          <g fill="none" stroke="#7963cb" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M15 83 Q38 55 61 74 T110 63" strokeDasharray="4 6"/>
            <path d="m39 26 3 9 9 3-9 3-3 9-3-9-9-3 9-3z" fill="#f6cf70" stroke="#a7792c"/>
            <path d="m190 65 2 7 7 2-7 2-2 7-2-7-7-2 7-2z" fill="#d2c4ff"/>
            <g transform="rotate(-13 139 57)">
              <rect x="105" y="22" width="69" height="76" rx="9" fill="#e5ddff" stroke="#5642a1"/>
              <path d="m116 75 15-18 10 10 12-17 12 25z" fill="#9b87ef" stroke="#5642a1"/>
              <circle cx="125" cy="42" r="6" fill="#f6cf70" stroke="#a7792c"/>
            </g>
            <path d="m81 90 27-27 6 6-27 27-9 3z" fill="#f6cf70" stroke="#806328"/>
            <path d="m78 99 4-9 5 6z" fill="#fff5df" stroke="#806328"/>
          </g>
        </svg>
        <div className="eyebrow"><Icon name="spark" size={15}/> CREATIVE WORKSPACE</div>
        <h1>Draw it. <span>Play it.</span></h1>
        <p>Turn a sketch on paper into a playable game.</p>
      </section>
      <section className="mode-section" aria-label="Game mode">
        <div className="mode-title"><strong>Choose a game</strong><span>Pick how your drawing plays.</span></div>
        <div className="mode-options">{modes.map(m => <button key={m.id} className={`mode-option ${mode === m.id ? 'selected' : ''}`} aria-pressed={mode === m.id} onClick={() => changeMode(m.id)}>
          <strong>{m.name}</strong><small>{m.description}</small></button>)}</div>
      </section>
      <div className="project-bar"><span>Current project <strong>{name}</strong></span>
        <div><button className="secondary" onClick={() => setDialog('save')} disabled={!items.length}>Save project</button>
          <button className="secondary" onClick={() => setDialog('share')} disabled={!items.length}>Share level</button></div>
      </div>
      {notice && <p className="notice" role="status">{notice}</p>}
      <div className="steps" aria-label="Creation steps">
        <div className="step current"><b>01</b> Scan drawing</div><span className="step-line"/>
        <div className={`step ${regions ? 'current' : ''}`}><b>02</b> Review objects</div><span className="step-line"/>
        <div className={`step ${playing ? 'current' : ''}`}><b>03</b> Play level</div>
      </div>
      <div className="workspace">
        <section className="panel drawing-panel">
          <div className="panel-heading">
            <div className="heading-icon"><Icon name="scan" size={22}/></div>
            <div><div className="kicker">STEP 01</div><h2>Drawing scanner</h2></div>
          </div>
          <p className="panel-copy">Upload a photo of your drawing or capture one with your camera.</p>
          <div className="preview">
            <img src={image} alt="Drawing to be converted into a game level"/>
            <svg ref={svg} className="regions" viewBox="0 0 800 440" preserveAspectRatio="none"
              onPointerMove={e => {
                if (!drag.current) return;
                const p = point(e), d = drag.current;
                setItems(old => old.map(i => i.id === d.id ? { ...i, x: Math.max(0, Math.min(800 - i.w, p.x - d.dx)), y: Math.max(0, Math.min(440 - i.h, p.y - d.dy)) } : i)); changed();
              }}
              onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
              {regions && items.map(i => <rect key={i.id} x={i.x} y={i.y} width={i.w} height={i.h} rx="4"
                fill={selected === i.id ? '#8b72ff33' : 'transparent'} stroke={selected === i.id ? '#653de4' : '#7656d8'}
                strokeWidth={selected === i.id ? 4 : 2} strokeDasharray={selected === i.id ? undefined : '7 4'}
                onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); const p = point(e); drag.current = { id: i.id, dx: p.x - i.x, dy: p.y - i.y }; setSelected(i.id); }}/>)}
            </svg>
            <div className="preview-label"><Icon name="image" size={14}/> {filename}</div>
          </div>
          <div className="preview-tools">
            <button className={`text-button ${regions ? 'enabled' : ''}`} onClick={() => { setRegions(!regions); setSelected(null); }}><Icon name="eye" size={17}/> {regions ? 'Hide regions' : 'Show regions'}</button>
            <button className="text-button" onClick={resetSample}>Reset example</button>
          </div>
          <div className="upload-actions">
            <button className="secondary" onClick={() => upload.current?.click()}><Icon name="upload"/> Upload image</button>
            <button className="secondary" onClick={() => camera.current?.click()}><Icon name="camera"/> Use camera</button>
            <button className="secondary" onClick={() => setSketching(true)}><Icon name="logo"/> Draw here</button>
            <input ref={upload} type="file" accept="image/*" hidden onChange={e => { loadFile(e.target.files?.[0]); e.target.value = ''; }}/>
            <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={e => { loadFile(e.target.files?.[0]); e.target.value = ''; }}/>
          </div>
          <div className="scan-options"><label>Scan style <select value={scanStyle} onChange={e => setScanStyle(e.target.value as 'color' | 'pencil')}>
            <option value="color">Color coded</option><option value="pencil">AI pencil shapes</option></select></label>
            <button className="text-button" onClick={rescan}>Rescan drawing</button></div>
          {busy && <p role="status">Scanning drawing…</p>}
          {error && <p className="error" role="alert">{error}</p>}
        </section>
        <section className="panel objects-panel">
          <div className="panel-heading">
            <div className="heading-icon mint"><Icon name="layers" size={22}/></div>
            <div><div className="kicker">STEP 02</div><h2>Detected objects</h2></div>
          </div>
          <p className="panel-copy">Review the pieces found in your drawing.</p>
          <div className="object-list">
            {kinds.map(kind => {
              const count = items.filter(i => i.kind === kind).length;
              return <button className={`object-row ${active?.kind === kind ? 'chosen' : ''}`} key={kind} onClick={() => selectKind(kind)} disabled={!count}>
                <Shape kind={kind}/><span>{labels[kind]}</span><b>{count}</b>
              </button>;
            })}
          </div>
          {active && <div className="edit-box">
            <label>Selected object
              <select value={active.kind} onChange={e => { setItems(old => old.map(i => i.id === active.id ? { ...i, kind: e.target.value as Kind } : i)); changed(); }}>
                {kinds.map(k => <option key={k} value={k}>{labels[k]}</option>)}
              </select>
            </label>
            <button className="icon-button" aria-label="Delete selected object" onClick={() => { setItems(old => old.filter(i => i.id !== selected)); setSelected(null); changed(); }}><Icon name="trash" size={17}/></button>
          </div>}
          {active && <div className="size-fields">{(['w','h'] as const).map(key => <label key={key}>{key === 'w' ? 'Width' : 'Height'}
            <input type="number" min="2" max={key === 'w' ? 800-active.x : 440-active.y} value={Math.round(active[key])}
              onChange={e => {
                const n = Number(e.target.value), max = key === 'w' ? 800-active.x : 440-active.y;
                if (n >= 2 && n <= max) { setItems(old => old.map(i => i.id === active.id ? { ...i, [key]: n } : i)); changed(); }
              }}/></label>)}</div>}
          <div className="add-row">
            <select aria-label="Object type to add" value={addKind} onChange={e => setAddKind(e.target.value as Kind)}>{kinds.map(k => <option key={k} value={k}>{labels[k]}</option>)}</select>
            <button className="text-button" onClick={addObject}><Icon name="plus" size={16}/> Add object</button>
          </div>
          <div className="generate-area">
            <button className="primary generate" onClick={generate} disabled={!items.length}><Icon name="play" size={19}/> Generate level <Icon name="arrow" size={19}/></button>
            <span className="local-note"><Icon name="check" size={14}/> Processed on your device</span>
          </div>
        </section>
      </div>
      {playing && <section className="panel play-panel" ref={gameSection}>
        <div className="play-heading"><div className="panel-heading"><div className="heading-icon"><Icon name="play"/></div><div><div className="kicker">STEP 03</div><h2>Your playable level</h2></div></div>
          <button className="secondary" onClick={() => setPlaying(false)}>Close level</button></div>
        {mode === 'platformer' ? <Game items={items}/> : <TopDown items={items} mode={mode}/>}
      </section>}
      <section className="guide-strip">
        <div className="strip-icon"><Icon name="grid" size={20}/></div>
        <div><strong>Drawing guide</strong><p>Use these colors for the clearest scan.</p></div>
        <div className="legend">{kinds.map(k => <span key={k}><Shape kind={k}/>{labels[k]}</span>)}</div>
      </section>
      <footer>Draw & Play <span>·</span> Creative Studio</footer>
    </main>
    {guide && <div className="modal-backdrop" onClick={() => setGuide(false)}>
      <section className="modal" role="dialog" aria-modal="true" aria-labelledby="guide-title" onClick={e => e.stopPropagation()}>
        <div className="modal-head"><h2 id="guide-title">How it works</h2><button className="icon-button" aria-label="Close guide" onClick={() => setGuide(false)}>×</button></div>
        <ol><li>Draw a blue player, black platforms, yellow coins, red hazards and a green finish flag on white paper.</li>
          <li>Upload a clear photo or use your camera. Keep the page flat and well lit.</li>
          <li>Review detected objects. Select a region to change its type, drag it to move it, or delete it.</li>
          <li>Choose Platformer, Maze or Racer. Black platforms become walls in top-down games.</li>
          <li>Generate the level. Use the arrow keys or WASD. In Platformer, jump with Space or W.</li>
          <li>Save projects in your browser or share a link to the layout. AI pencil recognition works best with simple shapes. Check the detected objects.</li></ol>
        <button className="primary" onClick={() => setGuide(false)}>Got it</button>
      </section>
    </div>}
    {dialog && <ProjectDialog key={dialog} view={dialog} name={name} mode={mode} items={items}
      url={shareUrl(name, mode, items)} projects={projects} close={() => setDialog(null)}
      save={saveProject} remove={removeProject} load={p => openLevel(p, p)} imported={level => openLevel(level)} importLibrary={importLibrary} cloud={() => setDialog('cloud')}/>}
    {sketching && <SketchPad close={() => setSketching(false)} apply={useSketch}/>}
  </div>;
}

createRoot(document.getElementById('root')!).render(<App/>);
