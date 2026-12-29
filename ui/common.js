const $ = (id) => document.getElementById(id);

// Titles and descriptions come from the internet, so text is only ever set with textContent.
function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

const STORES = { epic: 'Epic', steam: 'Steam', gog: 'GOG', itch: 'itch.io', indiegala: 'IndieGala' };

function timeLeft(ms) {
  const mins = Math.max(1, Math.ceil(ms / 60000));
  const d = Math.floor(mins / 1440);
  const h = Math.floor((mins % 1440) / 60);
  const m = mins % 60;
  if (d) return `${d}d ${h}h left`;
  if (h) return `${h}h ${m}m left`;
  return `${m}m left`;
}

// Epic gives exact times. Other sources only give a day, or nothing at all.
function untilText(g) {
  if (!g.end) return 'No end date given';
  if (g.store === 'epic' || g.exact) return `Free until ${dateTime(g.end)}`;
  return `Free until about ${new Date(g.end).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}`;
}

const dateTime = (t) => new Date(t).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

function icon(path) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 12 12');
  svg.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', path);
  svg.append(p);
  return svg;
}

// Runs a page change as an animated transition. `direction` picks which way months slide.
function animate(change, direction = '') {
  const root = document.documentElement;
  root.classList.remove('forward', 'back');
  if (direction) root.classList.add(direction);
  const t = document.startViewTransition(change);
  t.ready.catch(() => {}); // skipped when hidden or interrupted; the change itself still happens
  return t.updateCallbackDone;
}
