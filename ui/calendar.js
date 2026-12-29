let games = [];
let shown = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
let selected = null;
let justOwned = new Set();
const hiddenStores = new Set();

for (const [store, name] of Object.entries(STORES)) {
  const b = el('button', { className: `key s-${store}` }, el('i'), name);
  b.setAttribute('aria-pressed', 'true');
  b.onclick = () => {
    hiddenStores.has(store) ? hiddenStores.delete(store) : hiddenStores.add(store);
    b.setAttribute('aria-pressed', !hiddenStores.has(store));
    drawMonth();
  };
  $('legend').append(b);
}

const pad = (n) => String(n).padStart(2, '0');
const isoDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const localDay = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };
const longDate = (iso) => localDay(iso).toLocaleDateString([], { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

for (let i = 0; i < 7; i++) {
  // 4 January 2026 was a Sunday
  $('weekdays').append(el('span', { textContent: new Date(2026, 0, 4 + i).toLocaleDateString([], { weekday: 'short' }) }));
}

// Epic normally starts its new free game on Thursdays. Only guesses where nothing is announced.
function expectedDays() {
  const known = new Set(games.filter((g) => g.store === 'epic' && g.kind === 'free').map((g) => g.date));
  const days = [];
  for (let i = 1; i <= 35; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    if (d.getDay() === 4 && !known.has(isoDay(d))) days.push(isoDay(d));
  }
  return days;
}

function chip(g) {
  const b = el('button', { className: `chip s-${g.store}${g.kind === 'end' ? ' ends' : ''}${g.owned ? ' owned' : ''}${justOwned.has(g.id) ? ' just-owned' : ''}`, title: `${g.title} (${STORES[g.store]})` },
    el('span', { className: 'mark', textContent: g.owned ? '✓' : '' }), el('span', { textContent: g.kind === 'end' ? `Last day: ${g.title}` : g.title }));
  b.setAttribute('aria-label', `${g.kind === 'end' ? 'Last day: ' : ''}${g.title} on ${STORES[g.store]}, ${g.owned ? 'have it' : 'not marked as yours'}`);
  b.dataset.id = g.id;
  b.onclick = () => { selected = g.id; fillGameDialog(); $('game-dialog').showModal(); };
  return b;
}

function tally(list) {
  const today = isoDay(new Date());
  const past = list.filter((g) => g.date <= today);
  return `${past.filter((g) => g.owned).length} of ${past.length}`;
}

function drawMonth() {
  const focused = document.activeElement?.dataset?.id;
  const year = shown.getFullYear();
  const month = shown.getMonth();
  const prefix = isoDay(shown).slice(0, 7);
  const expected = hiddenStores.has('epic') ? [] : expectedDays();
  const byDay = Map.groupBy(games.filter((g) => g.date.startsWith(prefix) && !hiddenStores.has(g.store)), (g) => g.date);
  const first = games.length ? games.reduce((a, g) => (g.date < a ? g.date : a), games[0].date).slice(0, 7) : prefix;
  const last = [...games.map((g) => g.date), ...expected].reduce((a, d) => (d > a ? d : a), isoDay(new Date())).slice(0, 7);

  $('month').textContent = shown.toLocaleDateString([], { month: 'long', year: 'numeric' });
  $('prev').disabled = prefix <= first;
  $('following').disabled = prefix >= last;
  const years = [];
  for (let y = Number(last.slice(0, 4)); y >= Number(first.slice(0, 4)); y--) years.push(el('option', { value: y, textContent: y }));
  $('year').replaceChildren(...years);
  $('year').value = year;

  const epic = games.filter((g) => g.store === 'epic' && g.kind === 'free');
  $('tally').textContent = games.length
    ? epic.some((g) => g.date.startsWith(`${year}-`) && g.date <= isoDay(new Date()))
      ? `You have ${tally(epic.filter((g) => g.date.startsWith(`${year}-`)))} Epic giveaways from ${year}, and ${tally(epic)} since 2018.`
      : `You have ${tally(epic)} Epic giveaways since 2018.`
    : '';

  const cells = [];
  for (let i = 0; i < shown.getDay(); i++) cells.push(el('div', { className: 'day blank' }));
  const count = new Date(year, month + 1, 0).getDate();
  const today = isoDay(new Date());
  for (let d = 1; d <= count; d++) {
    const iso = `${prefix}-${pad(d)}`;
    const list = byDay.get(iso) || [];
    cells.push(el('div', { className: `day${list.length || expected.includes(iso) ? '' : ' none'}${iso === today ? ' today' : ''}` },
      el('span', { className: 'num', textContent: d }), ...list.map(chip),
      ...(expected.includes(iso) ? [el('div', { className: 'chip guess s-epic', textContent: 'New Epic game expected' })] : [])));
  }
  $('days').replaceChildren(...cells);
  $('cal-empty').hidden = byDay.size > 0 || expected.some((d) => d.startsWith(prefix));
  $('cal-empty').textContent = games.length ? 'No giveaways recorded this month.' : 'Past giveaways haven’t loaded yet. Check your connection, then press Check now.';
  if (focused) document.querySelector(`[data-id="${CSS.escape(focused)}"]`)?.focus();
}

function fillGameDialog() {
  const g = games.find((x) => x.id === selected);
  if (!g) return;
  $('gd-title').textContent = g.title;
  const others = g.kind === 'end' ? [] : games.filter((x) => x.id !== g.id && x.kind === 'free' && x.store === g.store && x.title === g.title && x.date.slice(0, 4) !== g.date.slice(0, 4)).map((x) => x.date.slice(0, 4));
  const when = g.kind === 'end' ? 'Last day to claim:' : g.date > isoDay(new Date()) ? 'Free from' : 'Became free';
  $('gd-date').textContent = `${STORES[g.store]}. ${when} ${longDate(g.date)}.${others.length ? ` Also given away in ${[...new Set(others)].join(', ')}.` : ''}`;
  $('gd-own').textContent = g.owned ? 'I don’t have this' : 'I have this';
  $('gd-store').hidden = !g.url;
}

function renderCalendar(list) {
  if (JSON.stringify(list) !== JSON.stringify(games)) {
    const before = new Set(games.filter((g) => !g.owned).map((g) => g.id));
    justOwned = new Set(list.filter((g) => g.owned && before.has(g.id)).map((g) => g.id));
    games = list;
    drawMonth();
    justOwned.clear(); // celebrate once, not every time the month is redrawn
  }
  if ($('game-dialog').open) fillGameDialog();
}

function goTo(date) {
  if (+date === +shown) return;
  const direction = date > shown ? 'forward' : 'back';
  shown = date;
  animate(drawMonth, direction);
}
const move = (by) => goTo(new Date(shown.getFullYear(), shown.getMonth() + by, 1));
$('today').onclick = () => goTo(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
$('prev').onclick = () => move(-1);
$('following').onclick = () => move(1);
$('year').onchange = (e) => {
  const year = Number(e.target.value);
  // Stay on the same month where that year has games, otherwise go to the nearest one that does.
  const months = games.filter((g) => g.date.startsWith(`${year}-`)).map((g) => Number(g.date.slice(5, 7)) - 1);
  const want = shown.getMonth();
  const month = months.length ? months.reduce((a, m) => (Math.abs(m - want) < Math.abs(a - want) ? m : a)) : want;
  goTo(new Date(year, month, 1));
};

$('gd-own').onclick = async () => {
  const g = games.find((x) => x.id === selected);
  $('game-dialog').close();
  if (g) await watcher.setOwned(g.id, !g.owned);
};
$('gd-store').onclick = () => watcher.openPast(selected);
$('gd-close').onclick = () => $('game-dialog').close();

$('open-import').onclick = () => { $('im-text').value = ''; $('im-result').textContent = 'Everything stays on this PC.'; $('import-dialog').showModal(); };
$('im-orders').onclick = () => watcher.openOrders();
$('im-close').onclick = () => $('import-dialog').close();
$('im-go').onclick = async () => {
  const r = await watcher.importOrders($('im-text').value);
  $('im-result').textContent = r.found
    ? `Found ${r.found} giveaway game${r.found === 1 ? '' : 's'} in your list, ${r.added} newly marked.`
    : 'No giveaway titles found in that text. Check that the game names were copied.';
};
