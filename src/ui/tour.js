// A short walkthrough that points at the real controls. Shown once, and again from Settings.
const TOUR = [
  { title: 'Welcome to Free Game Claimer', text: 'It finds paid games that are free to keep for a limited time, and tells you before they’re gone. Here’s how it works, in about a minute.' },
  { view: 'now', target: '.game .primary', orElse: '.game .actions', title: 'Get a free game', text: 'This opens the game’s store page in your browser. Sign in there and place the free order. The app never sees your account or password.' },
  { view: 'now', target: '.game .actions button:first-child', title: 'Mark it as yours', text: 'After you’ve claimed a game, tell the app here. It can’t see your library, so this is how it knows to stop reminding you.' },
  { view: 'now', target: '.more-head', title: 'More free games', text: 'Smaller giveaways from several stores are listed here quietly, without pop-ups. Click a circle to tick off the ones you have.' },
  { view: 'calendar', target: '#legend', title: 'The calendar', text: 'Every giveaway, coloured by store. Ticks are games you have, outlines show the last day to claim, and dashes are a guess at what’s next. Click a store to hide it.' },
  { view: 'calendar', target: '#open-import', title: 'Already have some games?', text: 'Paste your Epic order history here and the app ticks off every past giveaway you own.' },
  { view: 'settings', target: '#view-settings .group', title: 'Let it run by itself', text: 'Turn on “Start with Windows” so you don’t miss a game. New games can also open their store page for you.' },
  { title: 'It keeps watching', text: 'Closing the window doesn’t quit the app. It stays by the clock as a yellow ticket: click it to open the app, or right-click it to quit. You can replay this tour in Settings.' },
];
let step = 0;

const findTarget = (s) => (s.target && document.querySelector(s.target)) || (s.orElse && document.querySelector(s.orElse)) || null;

function placeTour() {
  if (!$('tour').open) return;
  const card = $('tour-card');
  const box = findTarget(TOUR[step])?.getBoundingClientRect();
  const spot = $('tour-spot');
  const set = (node, style) => Object.assign(node.style, style);
  if (!box?.width) {
    // Nothing to point at: dim everything and centre the card.
    set(spot, { left: `${innerWidth / 2}px`, top: `${innerHeight / 2}px`, width: '0px', height: '0px' });
    set(card, { left: `${(innerWidth - card.offsetWidth) / 2}px`, top: `${(innerHeight - card.offsetHeight) / 2}px` });
    return;
  }
  const pad = 8;
  set(spot, { left: `${box.left - pad}px`, top: `${box.top - pad}px`, width: `${box.width + pad * 2}px`, height: `${box.height + pad * 2}px` });
  const gap = 20;
  const below = box.bottom + gap;
  const top = below + card.offsetHeight < innerHeight - 12 ? below : box.top - gap - card.offsetHeight;
  const left = box.left + box.width / 2 - card.offsetWidth / 2;
  const clamp = (v, size, room) => Math.max(12, Math.min(v, room - size - 12));
  set(card, { left: `${clamp(left, card.offsetWidth, innerWidth)}px`, top: `${clamp(top, card.offsetHeight, innerHeight)}px` });
}

function showStep(n) {
  step = n;
  const s = TOUR[n];
  if (s.view) showView(s.view, false);
  $('tour-title').textContent = s.title;
  $('tour-text').textContent = s.text;
  $('tour-count').textContent = `${n + 1} of ${TOUR.length}`;
  $('tour-back').hidden = n === 0;
  $('tour-skip').hidden = n === TOUR.length - 1;
  $('tour-next').textContent = n === 0 ? 'Show me' : n === TOUR.length - 1 ? 'Done' : 'Next';
  findTarget(s)?.scrollIntoView({ block: 'center', behavior: 'instant' });
  placeTour();
  $('tour-next').focus();
}

function endTour() {
  watcher.setSetting('toured', true);
  $('tour').close();
  showView('now');
}

function startTour() {
  if ($('tour').open) return;
  document.querySelectorAll('dialog[open]').forEach((d) => d.close());
  $('tour').showModal();
  showStep(0);
}

$('tour-next').onclick = () => (step < TOUR.length - 1 ? showStep(step + 1) : endTour());
$('tour-back').onclick = () => showStep(step - 1);
$('tour-skip').onclick = endTour;
$('tour').oncancel = endTour; // Esc
$('start-tour').onclick = startTour;
addEventListener('resize', placeTour);
