const key = new URLSearchParams(location.search).get('key');
const shown = new Promise((r) => watcher.onShown(r));

async function leave() {
  $('note').classList.add('out');
  await new Promise((r) => setTimeout(r, 300));
}

watcher.getState().then(async (s) => {
  const g = s.current.find((x) => x.key === key);
  if (!g) return watcher.closePopup();
  const more = s.current.filter((x) => !x.claimed && x.key !== key).length;
  $('title').textContent = `${g.title} is free`;
  $('when').textContent = `${untilText(g)}${more ? `, plus ${more} more free now` : ''}`;
  $('get').textContent = `Get it on ${STORES[g.store]}`;
  $('get').onclick = async () => { await watcher.openStore(key); await leave(); watcher.openMain(); };
  if (g.image) {
    $('art').src = g.image;
    // Slide in with the artwork ready, but never wait long for a slow connection.
    await Promise.race([$('art').decode().catch(() => {}), new Promise((r) => setTimeout(r, 6000))]);
  }
  await shown;
  requestAnimationFrame(() => $('note').classList.add('in'));
});
$('details').onclick = async () => { await leave(); watcher.openMain(); };
$('close').onclick = async () => { await leave(); watcher.closePopup(); };
