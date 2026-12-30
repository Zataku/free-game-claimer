const VISIBLE_FOR = 8000;
const key = new URLSearchParams(location.search).get('key');
const shown = new Promise((r) => watcher.onShown(r));
let timer = null;

async function fadeOut() {
  $('note').classList.add('out');
  await new Promise((r) => setTimeout(r, 500));
  watcher.closePopup();
}

function hideLater(delay) {
  clearTimeout(timer);
  timer = setTimeout(fadeOut, delay);
}

watcher.getState().then(async (s) => {
  const g = s.current.find((x) => x.key === key);
  if (!g) return watcher.closePopup();
  const more = s.current.filter((x) => !x.claimed && x.key !== key).length;
  $('title').textContent = g.title;
  const until = g.end ? ` until ${new Date(g.end).toLocaleDateString([], { month: 'short', day: 'numeric' })}` : '';
  $('when').textContent = `Free on ${STORES[g.store]}${until}${more ? `, and ${more} more` : ''}`;
  if (g.image) {
    // Slide in with the picture ready, but never wait long for a slow connection.
    const art = new Image();
    art.src = g.image;
    const ready = art.decode().then(() => { $('art').src = g.image; }).catch(() => {}); // keeps the ticket icon
    await Promise.race([ready, new Promise((r) => setTimeout(r, 6000))]);
  }
  await shown;
  requestAnimationFrame(() => $('note').classList.add('in'));
  hideLater(VISIBLE_FOR);
  // Stay put while the pointer is on it.
  $('note').onmouseenter = () => { clearTimeout(timer); $('note').classList.remove('out'); };
  $('note').onmouseleave = () => hideLater(2000);
});
$('open').onclick = () => watcher.openMain();
$('close').onclick = () => { clearTimeout(timer); fadeOut(); };
