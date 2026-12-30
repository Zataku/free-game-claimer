// GOG giveaways, from GOG's own catalogue (games discounted to free) and from
// GamerPower's public list, which also covers giveaways GOG only runs as a banner.
const CATALOG = 'https://catalog.gog.com/v1/catalog?limit=48&price=between:0,0&discounted=eq:true&locale=en-US&currencyCode=USD&productType=in:game,pack';
const GAMERPOWER = 'https://www.gamerpower.com/api/giveaways?platform=gog&type=game';

const simple = (t) => t.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const httpsOn = (url, host) => (URL.canParse(url) && new URL(url).protocol === 'https:' && new URL(url).hostname === host ? url : null);

function parseCatalog(json) {
  return (json?.products || []).flatMap((p) => {
    const url = httpsOn(p.storeLink, 'www.gog.com');
    // Skip games that are always free: a giveaway has a real price it was cut from.
    if (!p.title || !url || !(Number(p.price?.baseMoney?.amount) > 0) || Number(p.price?.finalMoney?.amount) !== 0) return [];
    return [{ key: `gog:${p.id}`, store: 'gog', title: p.title, description: '', image: p.coverHorizontal || null, url, start: null, end: null }];
  });
}

function parseGamerPower(json) {
  if (!Array.isArray(json)) return []; // it answers with an object when nothing is on offer
  return json.flatMap((g) => {
    const url = httpsOn(g.open_giveaway_url, 'www.gamerpower.com');
    if (!url || g.status !== 'Active' || !/\bGOG\b/i.test(g.platforms || '')) return [];
    const end = Date.parse(String(g.end_date).replace(' ', 'T'));
    return [{
      key: `gamerpower:${g.id}`,
      store: 'gog',
      title: g.title.replace(/\s*\(GOG[^)]*\)/i, '').replace(/\s*(PC )?Giveaway\s*$/i, ''),
      description: '',
      image: httpsOn(g.image, 'www.gamerpower.com'),
      url,
      start: null,
      end: Number.isNaN(end) ? null : end,
    }];
  });
}

async function fetchGog(fetchFn) {
  const get = async (url) => {
    const res = await fetchFn(url, { signal: AbortSignal.timeout(20000), cache: 'no-store' });
    if (!res.ok) throw new Error(`${new URL(url).hostname} replied with error ${res.status}`);
    return res.json();
  };
  const [catalog, listed] = await Promise.allSettled([get(CATALOG).then(parseCatalog), get(GAMERPOWER).then(parseGamerPower)]);
  if (catalog.status === 'rejected' && listed.status === 'rejected') throw catalog.reason;
  const games = [...(listed.value || [])];
  for (const g of catalog.value || []) {
    const same = games.find((x) => simple(x.title) === simple(g.title));
    if (same) Object.assign(same, { url: g.url, image: g.image || same.image }); // prefer GOG's own page
    else games.push(g);
  }
  return games;
}

module.exports = { parseCatalog, parseGamerPower, fetchGog };
