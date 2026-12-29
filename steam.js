// Steam giveaways, straight from Steam's own store: paid games currently 100% off.
// Always-free games have no discount, and free weekends keep their price, so neither shows up here.
const STORE = 'https://store.steampowered.com';
const SEARCH = `${STORE}/search/results/?query&start=0&count=50&maxprice=free&specials=1&infinite=1&l=english`;

function parseSearch(json) {
  if (json?.success !== 1 || typeof json.results_html !== 'string') throw new Error('Steam sent an unexpected reply.');
  return json.results_html.split('<a ').slice(1)
    .filter((row) => /data-discount="100"/.test(row))
    .map((row) => row.match(/data-ds-appid="(\d+)"/)?.[1])
    .filter(Boolean);
}

function parseApp(id, json) {
  const app = json?.[id]?.data;
  // Add-ons are left out: they are no use without the paid game.
  if (app?.type !== 'game' || app.price_overview?.discount_percent !== 100 || !(app.price_overview.initial > 0)) return null;
  return {
    key: `steam:${id}`, store: 'steam', title: app.name, description: '',
    image: app.screenshots?.[0]?.path_full || app.header_image || null,
    url: `${STORE}/app/${id}/`, start: null, end: null,
  };
}

async function fetchSteam(fetchFn, country = 'US') {
  const get = async (url) => {
    const res = await fetchFn(`${url}&cc=${country}`, { signal: AbortSignal.timeout(20000), cache: 'no-store' });
    if (!res.ok) throw new Error(`Steam replied with error ${res.status}`);
    return res.json();
  };
  const ids = [...new Set(parseSearch(await get(SEARCH)))].slice(0, 20);
  const apps = await Promise.all(ids.map(async (id) => parseApp(id, await get(`${STORE}/api/appdetails?appids=${id}&l=english`))));
  return apps.filter(Boolean);
}

module.exports = { parseSearch, parseApp, fetchSteam };
