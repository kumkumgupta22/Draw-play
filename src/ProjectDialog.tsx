import { useEffect, useState } from 'react';
import { downloadLevel, downloadLibrary, parseLibrary, validateLevel, type Project } from './projects';
import { modes, type Mode } from './modes';
import type { Item } from './level';
import { loadCloudTemplates } from './cloud';

type Props = {
  view: 'save' | 'library' | 'share' | 'cloud'; name: string; mode: Mode; items: Item[]; url: string;
  projects: Project[]; close: () => void; save: (name: string) => void;
  load: (p: Project) => void; remove: (id: string) => void;
  imported: (level: NonNullable<ReturnType<typeof validateLevel>>) => void;
  importLibrary: (projects: Project[]) => void;
  cloud: () => void;
};
export function ProjectDialog(p: Props) {
  const [name, setName] = useState(p.name);
  const [message, setMessage] = useState('');
  const [templates, setTemplates] = useState<Awaited<ReturnType<typeof loadCloudTemplates>>>([]);
  const [loading, setLoading] = useState(p.view === 'cloud');
  useEffect(() => {
    if (p.view !== 'cloud') return;
    const controller = new AbortController();
    loadCloudTemplates(controller.signal).then(setTemplates)
      .catch(() => { if (!controller.signal.aborted) setMessage('Could not load cloud templates. Check your connection and try again.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [p.view]);
  async function copy() {
    try { await navigator.clipboard.writeText(p.url); setMessage('Link copied.'); }
    catch { setMessage('Select and copy the link below.'); }
  }
  async function importFile(file?: File) {
    if (!file) return;
    try {
      if (file.size > 20 * 1024 * 1024) throw new Error('File too large');
      const data = JSON.parse(await file.text());
      const library = parseLibrary(data);
      if (library) { p.importLibrary(library); return; }
      const level = validateLevel(data);
      if (!level) throw new Error('Invalid level');
      p.imported(level);
    } catch { setMessage('Choose a valid Draw & Play level JSON file.'); }
  }
  return <div className="modal-backdrop" onClick={p.close}>
    <section className="modal project-modal" role="dialog" aria-modal="true" aria-labelledby="project-title" onClick={e => e.stopPropagation()}>
      <div className="modal-head"><h2 id="project-title">{p.view === 'save' ? 'Save project' : p.view === 'library' ? 'Project library' : p.view === 'cloud' ? 'Cloud templates' : 'Share level'}</h2>
        <button className="icon-button" aria-label="Close dialog" onClick={p.close}>×</button></div>
      {p.view === 'save' && <form onSubmit={e => { e.preventDefault(); if (name.trim()) p.save(name.trim()); }}>
        <p>Save this project on this device so you can return to it later.</p>
        <label className="field">Project name<input value={name} onChange={e => setName(e.target.value)} maxLength={60} required autoFocus/></label>
        <button className="primary" type="submit">Save project</button>
      </form>}
      {p.view === 'library' && <>
        <p>Projects saved in this browser.</p>
        <div className="library-list">
          {!p.projects.length && <div className="empty-library">No saved projects yet. Save a level from the studio to see it here.</div>}
          {p.projects.map(project => <div className="library-row" key={project.id}>
            <div><strong>{project.name}</strong><small>{modes.find(m => m.id === project.mode)?.name} · {new Date(project.updated).toLocaleDateString()}</small></div>
            <button className="secondary" onClick={() => p.load(project)}>Open</button>
            <button className="text-button" onClick={() => {
              if (window.confirm(`Delete “${project.name}” from this browser?`)) p.remove(project.id);
            }}>Delete</button>
          </div>)}
        </div>
        <div className="library-actions">
          <button className="secondary" onClick={p.cloud}>Cloud templates</button>
          <label className="secondary import-label">Import file<input type="file" accept=".json,application/json" hidden onChange={e => { void importFile(e.target.files?.[0]); e.target.value=''; }}/></label>
          <button className="secondary" disabled={!p.projects.length} onClick={() => downloadLibrary(p.projects)}>Export library</button>
        </div>
        <p>Transfer your library to another device with an exported file.</p>
      </>}
      {p.view === 'cloud' && <>
        <p>Starter levels loaded from the Draw & Play cloud catalog.</p>
        {loading && <p role="status">Loading templates…</p>}
        <div className="library-list">{templates.map(t => <div className="library-row" key={t.id}>
          <div><strong>{t.name}</strong><small>{modes.find(m => m.id === t.mode)?.name}</small></div>
          <button className="secondary" onClick={() => p.imported(t)}>Open</button>
        </div>)}</div>
      </>}
      {p.view === 'share' && <>
        <p>Anyone with the link can open the game layout. The original photo is excluded.</p>
        {p.url.length <= 15000 ? <>
          <label className="field">Level link<textarea readOnly value={p.url} onFocus={e => e.currentTarget.select()}/></label>
          <button className="primary" onClick={() => void copy()}>Copy link</button>
        </> : <p>This level is too large for a link. Download the level file instead.</p>}
        <button className="secondary download-button" onClick={() => downloadLevel(p.name, p.mode, p.items)}>Download level file</button>
      </>}
      {message && <p role="status" className="dialog-message">{message}</p>}
    </section>
  </div>;
}
