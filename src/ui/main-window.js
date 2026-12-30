let state = null;
let drawn = ''; // what is on screen, so unchanged updates do not redraw or flicker
let justClaimed = new Set();

function gameCard(g) {
  const get = el('button', { className: g.claimed ? '' : 'primary', textContent: g.claimed ? 'Open store page' : `Get it on ${STORES[g.store]}` });
  get.onclick = () => watcher.openStore(g.key);
  const mark = el('button', { textContent: g.claimed ? 'Not claimed after all' : 'I’ve claimed it' });
  mark.onclick = () => watcher.setClaimed(g.key, !g.claimed);

  const status = g.claimed
    ? el('p', {}, el('span', { className: 'badge' }, icon('M3 6.200l2.200 2.200L9 4'), 'In your library'))
    : el('p', {}, ...(g.store === 'epic' ? [el('span', { className: 'left', textContent: timeLeft(g.end - Date.now()) }), ' · '] : [`${STORES[g.store]} · `]), untilText(g));
  const words = el('div', {}, el('h2', { textContent: g.title }));
  if (g.description) words.append(el('p', { textContent: g.description }));
  words.append(status);
  const info = el('div', { className: 'info' }, words, el('div', { className: 'actions' }, mark, get));

  const card = el('article', { className: `game${g.claimed ? ' claimed' : ''}${justClaimed.has(g.key) ? ' just-claimed' : ''}` });
  if (g.image) {
    const art = el('img', { className: 'art', alt: `${g.title} artwork` });
    art.onload = () => art.classList.add('loaded');
    art.src = g.image;
    if (art.complete) art.classList.add('loaded');
    card.append(art);
  }
  card.append(info);
  return card;
}

function moreRow(g) {
  const get = el('button', { textContent: 'Get' });
  get.setAttribute('aria-label', `Get ${g.title} on ${g.storeName}`);
  get.onclick = () => watcher.openStore(g.key);
  const mark = el('button', { className: `tick${g.claimed ? ' on' : ''}`, title: g.claimed ? 'Marked as claimed' : 'Mark as claimed' }, icon('M3 6.200l2.200 2.200L9 4'));
  mark.setAttribute('aria-label', `${g.title} claimed`);
  mark.setAttribute('aria-pressed', g.claimed);
  mark.onclick = () => watcher.setClaimed(g.key, !g.claimed);
  return el('div', { className: 'row' }, mark,
    el('span', {}, el('b', { textContent: g.title }), el('small', { textContent: `${g.storeName} · ${untilText(g)}` })), get);
}

function soonCard(g) {
  const card = el('article', { className: 'soon' });
  if (g.image) card.append(el('img', { src: g.image, alt: '' }));
  card.append(el('div', {}, el('h3', { textContent: g.title }), el('p', { textContent: `Free from ${dateTime(g.start)}` })));
  return card;
}

function render(s) {
  const before = new Set((state?.current || []).filter((g) => !g.claimed).map((g) => g.key));
  justClaimed = new Set(s.current.filter((g) => g.claimed && before.has(g.key)).map((g) => g.key));
  state = s;
  renderCalendar(s.calendar);
  $('auto-open').checked = s.settings.autoOpen;
  $('set-steam').checked = s.settings.steam;
  $('set-gog').checked = s.settings.gog;
  $('set-more').checked = s.settings.more;
  $('set-luna').checked = s.settings.luna;
  $('luna').hidden = !s.settings.luna;
  $('store-errors').hidden = !s.storeErrors.length;
  $('store-errors').textContent = `Couldn’t check ${s.storeErrors.join(' or ')} just now. The app will try again by itself.`;
  $('autostart').checked = s.autostart;
  $('error').hidden = !s.error;
  $('error').textContent = s.error || '';
  $('checked').textContent = s.checkedAt ? `Checked ${new Date(s.checkedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : '';
  const next = JSON.stringify([s.current, s.more, s.settings.more, s.upcoming, Boolean(s.checkedAt), s.error]);
  if (next === drawn) return;
  drawn = next;
  if (s.checkedAt) {
    $('current').replaceChildren(...(s.current.length
      ? s.current.map(gameCard)
      : [el('p', { className: 'empty', textContent: 'No free game right now. You’ll get a pop-up when the next one starts.' })]));
  } else if (s.error) {
    $('current').replaceChildren();
  }
  $('more').hidden = !s.settings.more;
  $('more-list').replaceChildren(...(s.more.length ? s.more.map(moreRow) : [el('p', { className: 'row', textContent: 'Nothing else right now.' })]));
  $('next').hidden = !s.upcoming.length;
  $('upcoming').replaceChildren(...s.upcoming.map(soonCard));
}

const VIEWS = ['now', 'calendar', 'settings'];
function showView(name, animated = true) {
  if (!$(`view-${name}`).hidden) return;
  $('pill').parentElement.className = `on-${VIEWS.indexOf(name)}`;
  const change = () => {
    for (const n of VIEWS) {
      $(`view-${n}`).hidden = n !== name;
      $(`tab-${n}`).toggleAttribute('aria-current', n === name);
    }
    $('view-title').textContent = $(`tab-${name}`).textContent;
    document.querySelector('main').scrollTop = 0;
  };
  if (animated) animate(change); else change();
}
for (const name of VIEWS) $(`tab-${name}`).onclick = () => showView(name);
for (const action of ['close', 'minimize', 'zoom']) $(`win-${action}`).onclick = () => watcher.windowAction(action);
const showFocus = () => document.body.classList.toggle('inactive', !document.hasFocus());
addEventListener('focus', showFocus);
addEventListener('blur', showFocus);
document.querySelector('main').onscroll = (e) => document.querySelector('header').classList.toggle('scrolled', e.target.scrollTop > 4);
for (const [id, name] of [['auto-open', 'autoOpen'], ['set-steam', 'steam'], ['set-gog', 'gog'], ['set-more', 'more'], ['set-luna', 'luna']]) {
  $(id).onchange = (e) => watcher.setSetting(name, e.target.checked);
}
$('open-freebies').onclick = () => watcher.openFreebies();
$('open-luna').onclick = () => watcher.openLuna();
$('autostart').onchange = (e) => watcher.setAutostart(e.target.checked);
$('refresh').onclick = async () => {
  $('refresh').disabled = true;
  $('refresh').classList.add('busy');
  // Keep the spinner up long enough to be seen.
  await Promise.all([watcher.refresh(), new Promise((r) => setTimeout(r, 700))]);
  $('refresh').disabled = false;
  $('refresh').classList.remove('busy');
};

let offered = false;
function update(s) {
  render(s);
  placeTour(); // a redraw can move what the walkthrough is pointing at
  if (!offered && !s.settings.toured && (s.checkedAt || s.error)) {
    offered = true;
    setTimeout(startTour, 600);
  }
}
watcher.onShowNow(() => { if (!$('tour').open) showView('now'); });
watcher.onState(update);
// tour.js loads after this file, so wait until everything is in place.
addEventListener('DOMContentLoaded', () => watcher.getState().then(update));
// Update only the countdown text, so keyboard focus is not lost.
setInterval(() => {
  document.querySelectorAll('.game:not(.claimed) .left').forEach((node, i) => {
    const g = state.current.filter((x) => !x.claimed && x.store === 'epic')[i];
    if (g) node.textContent = g.end > Date.now() ? timeLeft(g.end - Date.now()) : 'Ended';
  });
}, 15000);
