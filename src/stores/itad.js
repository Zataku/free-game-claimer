// Smaller giveaways across stores, from IsThereAnyDeal's public giveaway feed (no key needed).
const FEED = (country) => `https://isthereanydeal.com/feeds/${country}/giveaways.rss`;

const STORES = [
  ['epic', 'Epic', /^store\.epicgames\.com$/],
  ['steam', 'Steam', /^store\.steampowered\.com$/],
  ['gog', 'GOG', /^www\.gog\.com$/],
  ['itch', 'itch.io', /^[\w-]+\.itch\.io$/],
  ['indiegala', 'IndieGala', /^(www|freebies)\.indiegala\.com$/],
];
// The feed does not say what kind of thing is free, so names are all there is to go on.
const NOT_A_GAME = /\b(dlc|expansion|add-?ons?|season pass|(?<!\bparty |\bcomplete )pack|soundtrack|ost|artbook|skins?|cosmetics?|loot|in-game|prologue|demo|playtest|beta)\b/i;
const MOBILE = /\b(mobile|android|ios)\b/i;

const decode = (s) => s
  .replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

function parseFeed(xml) {
  if (!/<rss[\s>]/.test(xml)) throw new Error('IsThereAnyDeal sent an unexpected reply.');
  return xml.split('<item>').slice(1).flatMap((item) => {
    const id = item.match(/\/giveaways\/(\d+)\//)?.[1];
    const heading = decode(item.match(/<title>([\s\S]*?)<\/title>/)?.[1] || '');
    const names = [...item.matchAll(/<a href="https:\/\/isthereanydeal\.com\/game\/[^"]*">([^<]+)<\/a>/g)].map((m) => decode(m[1]).trim());
    const link = decode(item.match(/<a href="?([^">\s]+)"?>go to giveaway/)?.[1] || '');
    if (!id || !names.length || !URL.canParse(link)) return [];
    const url = new URL(link);
    const store = url.protocol === 'https:' && STORES.find(([, , host]) => host.test(url.hostname));
    if (!store || MOBILE.test(heading) || NOT_A_GAME.test(heading) || NOT_A_GAME.test(names[0])) return [];
    const start = Date.parse(item.match(/<pubDate>([^<]+)/)?.[1]);
    const end = Date.parse(item.match(/expires on ([^<\n]+)/)?.[1]);
    return [{
      key: `itad:${id}`, store: store[0], storeName: store[1],
      title: names.length > 1 ? `${names[0]} and ${names.length - 1} more` : names[0],
      description: '', image: null, url: url.href, start: Number.isNaN(start) ? null : start, end: Number.isNaN(end) ? null : end, exact: true,
    }];
  });
}

const simple = (t) => t.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const steamId = (url) => url.match(/steampowered\.com\/app\/(\d+)/)?.[1];

// Splits the feed into what belongs with the main games and what goes in the quiet list.
function combine(main, listed, stores) {
  const games = main.map((g) => ({ ...g }));
  const more = [];
  for (const g of listed) {
    const same = games.find((x) => x.store === g.store
      && (simple(x.title) === simple(g.title) || (g.store === 'steam' && steamId(x.url) === steamId(g.url))));
    if (same) {
      if (same.store !== 'epic') Object.assign(same, { start: g.start }, g.end && { end: g.end, exact: true });
    } else if (g.store === 'gog' && g.end && stores.gog) games.push(g);
    else if (g.store !== 'steam') more.push(g); // Steam itself has already told us which are full games
  }
  return { games, more };
}

async function fetchItad(fetchFn, country = 'US') {
  const res = await fetchFn(FEED(country), { signal: AbortSignal.timeout(20000), cache: 'no-store' });
  if (!res.ok) throw new Error(`IsThereAnyDeal replied with error ${res.status}`);
  return parseFeed(await res.text());
}

module.exports = { parseFeed, combine, fetchItad };
