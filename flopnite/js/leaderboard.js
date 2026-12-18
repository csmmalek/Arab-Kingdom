// The publishable key is intended for browser use. RLS limits it to reading and inserting scores.
export const SUPABASE_CONFIG = Object.freeze({
  url: globalThis.FLOPNITE_SUPABASE_URL || 'https://ntdpplifefktrtqaieio.supabase.co',
  key: globalThis.FLOPNITE_SUPABASE_KEY || 'sb_publishable_rtOzYvLIQeTk5jlvTxW6Ow_ksR0P1jJ',
});

const LOCAL_KEY = 'flopnite_arena_scores_v1';

function localScores() {
  try {
    const value = JSON.parse(globalThis.localStorage?.getItem(LOCAL_KEY) || '[]');
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function saveLocal(entry) {
  try {
    const scores = localScores();
    scores.push(entry);
    scores.sort((a, b) => b.score - a.score || String(a.created_at).localeCompare(String(b.created_at)));
    globalThis.localStorage?.setItem(LOCAL_KEY, JSON.stringify(scores.slice(0, 50)));
  } catch {
    // Local storage can be unavailable in private mode; the online request still works.
  }
}

function cleanEntry(entry) {
  return {
    player_name: String(entry.player_name || 'Player').trim().slice(0, 24) || 'Player',
    score: Math.max(0, Math.min(100000000, Math.floor(Number(entry.score) || 0))),
    kills: Math.max(0, Math.min(1000, Math.floor(Number(entry.kills) || 0))),
    placement: Math.max(1, Math.min(12, Math.floor(Number(entry.placement) || 12))),
    created_at: new Date().toISOString(),
  };
}

async function request(path, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6500);
  try {
    const response = await fetch(`${SUPABASE_CONFIG.url}${path}`, {
      ...options,
      headers: {
        apikey: SUPABASE_CONFIG.key,
        Accept: 'application/json',
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...options.headers,
      },
      signal: controller.signal,
      credentials: 'omit',
    });
    if (!response.ok) throw new Error(`Supabase ${response.status}`);
    return response;
  } finally {
    clearTimeout(timeout);
  }
}

export async function fetchLeaderboard() {
  try {
    const response = await request('/rest/v1/fn_scores?select=player_name,score,kills,placement,created_at&order=score.desc,created_at.asc&limit=10');
    const rows = await response.json();
    return { rows: Array.isArray(rows) ? rows : [], online: true };
  } catch {
    const rows = localScores().sort((a, b) => b.score - a.score).slice(0, 10);
    return { rows, online: false };
  }
}

export async function submitScore(entry) {
  const clean = cleanEntry(entry);
  saveLocal(clean);
  try {
    await request('/rest/v1/fn_scores', {
      method: 'POST',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify(clean),
    });
    return { online: true, entry: clean };
  } catch {
    return { online: false, entry: clean };
  }
}
