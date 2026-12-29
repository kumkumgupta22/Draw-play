import { validateLevel } from './projects';

// Supabase publishable keys are intended for browser clients.
const url = 'https://idwrulrbzgljfmnwbqhj.supabase.co';
const publishableKey = 'sb_publishable__8TlALUAlRsx6pgvA53ugg_AMiWwqIh';
export async function loadCloudTemplates(signal?: AbortSignal) {
  const response = await fetch(`${url}/rest/v1/game_templates?select=id,name,mode,items&order=id`, {
    headers: { apikey: publishableKey }, signal
  });
  if (!response.ok) throw new Error('Cloud templates are unavailable.');
  const rows: unknown = await response.json();
  if (!Array.isArray(rows)) throw new Error('Invalid cloud catalog.');
  return rows.flatMap(row => {
    const level = validateLevel(row);
    return level && typeof row.id === 'string' ? [{ ...level, id: row.id }] : [];
  });
}
