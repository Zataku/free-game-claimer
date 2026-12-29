// Reads Epic's public promotions feed and turns it into simple game objects.
const FEED = 'https://store-site-backend-static.ak.epicgames.com/freeGamesPromotions';
const STORE = 'https://store.epicgames.com';

function windows(groups) {
  return (groups || [])
    .flatMap((g) => g.promotionalOffers || [])
    // discountPercentage is the share of the price still paid: 0 means free.
    .filter((o) => o.discountSetting?.discountPercentage === 0)
    .map((o) => ({ start: Date.parse(o.startDate), end: Date.parse(o.endDate) }))
    .filter((w) => w.start && w.end);
}

function pickImage(el) {
  const images = el.keyImages || [];
  for (const type of ['OfferImageWide', 'DieselStoreFrontWide', 'featuredMedia', 'Thumbnail', 'OfferImageTall']) {
    const url = images.find((i) => i.type === type)?.url;
    // Epic can shrink its own artwork; the originals run to several megabytes.
    if (url) return encodeURI(decodeURI(url)) + (/^https:\/\/cdn1\.epicgames\.com\/[^?]*$/.test(url) ? '?w=1280&h=720&resize=1&quality=medium' : '');
  }
  return null;
}

function storeUrl(el) {
  const slug = [
    el.offerMappings?.[0]?.pageSlug,
    el.catalogNs?.mappings?.[0]?.pageSlug,
    el.productSlug?.replace(/\/home$/, ''),
  ].find((s) => s && /^[\w-]+(\/[\w-]+)*$/.test(s));
  if (!slug) return `${STORE}/free-games`;
  const isBundle = (el.categories || []).some((c) => c.path === 'bundles');
  return `${STORE}/${isBundle ? 'bundles' : 'p'}/${slug}`;
}

function parseFeed(json, now = Date.now()) {
  const elements = json?.data?.Catalog?.searchStore?.elements;
  if (!Array.isArray(elements)) throw new Error('Epic sent a reply this app does not understand.');

  const current = [];
  const upcoming = [];
  for (const el of elements) {
    if (!el.promotions) continue;
    const all = [
      ...windows(el.promotions.promotionalOffers),
      ...windows(el.promotions.upcomingPromotionalOffers),
    ].sort((a, b) => a.start - b.start);
    const live = all.find((w) => w.start <= now && now < w.end);
    const next = all.find((w) => w.start > now);
    const w = live || next;
    if (!w) continue;
    const description = el.description && el.description !== el.title ? el.description : '';
    (live ? current : upcoming).push({
      key: `${el.id}:${w.start}`,
      store: 'epic',
      title: el.title,
      description,
      image: pickImage(el),
      url: storeUrl(el),
      start: w.start,
      end: w.end,
    });
  }
  current.sort((a, b) => a.end - b.end);
  upcoming.sort((a, b) => a.start - b.start);
  return { current, upcoming };
}

async function fetchGames(country, fetchFn = fetch) {
  const url = `${FEED}?locale=en-US&country=${country}&allowCountries=${country}`;
  const res = await fetchFn(url, { signal: AbortSignal.timeout(20000), cache: 'no-store' });
  if (!res.ok) throw new Error(`Epic's store replied with error ${res.status}.`);
  return parseFeed(await res.json());
}

module.exports = { parseFeed, fetchGames };
