// Past giveaways (a public, community-kept list) and matching them to games you own.
const LIST = 'https://raw.githubusercontent.com/josephmate/EpicFreeGamesList/main/epic_free_games.json';
const STORE = 'https://store.epicgames.com/';

// "Alien: Isolation™" and "ALIEN ISOLATION" both become "alienisolation".
function norm(title) {
  return String(title).replace(/[™®©]/g, '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/&/g, 'and').replace(/[^\p{L}\p{N}]/gu, '');
}

function parseHistory(rows) {
  if (!Array.isArray(rows)) throw new Error('The giveaway list has an unexpected format.');
  const seen = new Map();
  for (const r of rows) {
    // Mobile giveaways are separate; this app follows the PC store. Older rows leave platform blank.
    if (r.platform && r.platform !== 'pc') continue;
    if (!r.gameTitle || !/^\d{4}-\d\d-\d\d$/.test(r.freeDate)) continue;
    const id = `${r.freeDate}:${norm(r.gameTitle)}`;
    const url = String(r.epicStoreLink).startsWith(STORE) ? r.epicStoreLink : null;
    if (!seen.has(id)) seen.set(id, { id, date: r.freeDate, title: String(r.gameTitle), url });
  }
  if (!seen.size) throw new Error('The giveaway list was empty.');
  return [...seen.values()].sort((a, b) => a.date.localeCompare(b.date));
}

// Add what Epic's own feed says right now, in case the list has not caught up.
function mergeFeed(history, { current, upcoming }) {
  const ids = new Set(history.map((g) => g.id));
  const extra = [...current, ...upcoming].map((g) => {
    const date = new Date(g.start).toISOString().slice(0, 10);
    return { id: `${date}:${norm(g.title)}`, date, title: g.title, url: g.url };
  }).filter((g) => !ids.has(g.id));
  return [...history, ...extra];
}

// Compares whole cells or lines, never parts of them, so owning "Remote Control" does not count as "Control".
function matchOwned(text, history) {
  const lines = new Set();
  const add = (s) => {
    lines.add(norm(s));
    lines.add(norm(s.replace(/[\s:–-]*standard edition\s*$/i, '')));
  };
  for (const cell of String(text).split(/[\r\n\t]+/)) {
    add(cell);
    if (cell.includes(', ')) cell.split(', ').forEach(add);
  }
  lines.delete('');
  return [...new Set(history.map((g) => norm(g.title)))].filter((t) => t && lines.has(t));
}

const DAY = 86400000;
const pad = (n) => String(n).padStart(2, '0');
const localDate = (t) => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const daysApart = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) / DAY;

// Only Epic has a public history, so the app keeps its own record of what other stores give away.
// Returns true when something changed and needs saving.
function recordSeen(log, games, now = Date.now()) {
  let changed = false;
  const today = localDate(now);
  for (const g of games) {
    const name = `${g.store}:${norm(g.title)}`;
    // The same game back after a month away is a new giveaway, not the old one still running.
    const old = Object.values(log).find((e) => e.id.startsWith(`${name}@`) && daysApart(e.lastSeen, today) <= 30);
    const date = g.start ? localDate(g.start) : old?.date || today;
    const entry = { id: old?.id || `${name}@${date}`, store: g.store, title: g.title, url: g.url, date, end: g.end || null, lastSeen: today };
    if (JSON.stringify(old) !== JSON.stringify(entry)) { log[entry.id] = entry; changed = true; }
  }
  return changed;
}

// Calendar entries for recorded giveaways, plus a "last day" entry for those still running.
function logEntries(log, epicHistory, now = Date.now()) {
  return Object.values(log)
    .filter((e) => e.store !== 'epic' || !epicHistory.some((h) => norm(h.title) === norm(e.title) && daysApart(h.date, e.date) < 14))
    .flatMap((e) => {
      const free = { id: e.id, store: e.store, title: e.title, url: e.url, date: e.date, kind: 'free' };
      const endDate = e.end && localDate(e.end);
      return e.end > now && endDate !== e.date ? [free, { ...free, id: `${e.id}:end`, date: endDate, kind: 'end' }] : [free];
    });
}

async function fetchHistory(fetchFn) {
  const res = await fetchFn(LIST, { signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`Giveaway list replied with error ${res.status}.`);
  return parseHistory(await res.json());
}

module.exports = { norm, parseHistory, mergeFeed, matchOwned, recordSeen, logEntries, fetchHistory };
