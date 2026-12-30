const test = require('node:test');
const assert = require('node:assert');
const { parseFeed } = require('../src/stores/epic');

const promo = (start, end, pct = 0) => [{ promotionalOffers: [{ startDate: start, endDate: end, discountSetting: { discountPercentage: pct } }] }];
const feed = (...elements) => ({ data: { Catalog: { searchStore: { elements } } } });
const now = Date.parse('2026-12-28T20:00:00Z');
const day = ['2026-12-28T16:00:00Z', '2026-12-29T16:00:00Z'];
const nextDay = ['2026-12-29T16:00:00Z', '2026-12-30T16:00:00Z'];

test('splits live and upcoming games', () => {
  const r = parseFeed(feed(
    { id: 'a', title: 'A', productSlug: 'game-a/home', promotions: { promotionalOffers: promo(...day), upcomingPromotionalOffers: [] } },
    { id: 'b', title: 'B', productSlug: '[]', promotions: { promotionalOffers: [], upcomingPromotionalOffers: promo(...nextDay) } },
  ), now);
  assert.deepEqual(r.current.map((g) => g.title), ['A']);
  assert.equal(r.current[0].url, 'https://store.epicgames.com/p/game-a');
  assert.deepEqual(r.upcoming.map((g) => g.title), ['B']);
  assert.equal(r.upcoming[0].url, 'https://store.epicgames.com/free-games');
});

test('ignores ordinary discounts, expired offers and games with no promotion', () => {
  const r = parseFeed(feed(
    { id: 'a', title: 'Half price', promotions: { promotionalOffers: promo(...day, 50) } },
    { id: 'b', title: 'Expired', promotions: { promotionalOffers: promo('2026-12-01T16:00:00Z', '2026-12-08T16:00:00Z') } },
    { id: 'c', title: 'None', promotions: null },
  ), now);
  assert.deepEqual(r, { current: [], upcoming: [] });
});

test('an upcoming game goes live when its time arrives', () => {
  const el = { id: 'b', title: 'B', promotions: { promotionalOffers: [], upcomingPromotionalOffers: promo(...nextDay) } };
  assert.equal(parseFeed(feed(el), Date.parse(nextDay[0]) + 1).current.length, 1);
});

test('bundles use the bundle address', () => {
  const el = { id: 'a', title: 'A', offerMappings: [{ pageSlug: 'pack-1' }], categories: [{ path: 'bundles' }], promotions: { promotionalOffers: promo(...day) } };
  assert.equal(parseFeed(feed(el), now).current[0].url, 'https://store.epicgames.com/bundles/pack-1');
});

test('rejects an unexpected reply', () => assert.throws(() => parseFeed({ errors: [] })));
