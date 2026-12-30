const test = require('node:test');
const assert = require('node:assert');
const { parseCatalog, parseGamerPower, fetchGog } = require('../src/stores/gog');

const product = (over = {}) => ({ id: '1', title: 'Paid Game', storeLink: 'https://www.gog.com/en/game/paid_game', price: { baseMoney: { amount: '19.99' }, finalMoney: { amount: '0.00' } }, ...over });
const listed = (over = {}) => ({ id: 7, title: 'Paid Game (GOG) Giveaway', platforms: 'PC, GOG, DRM-Free', status: 'Active', end_date: '2026-12-31 23:59:00', image: 'https://www.gamerpower.com/a.jpg', open_giveaway_url: 'https://www.gamerpower.com/open/x', ...over });
const reply = (body, ok = true) => ({ ok, status: ok ? 200 : 500, json: async () => body });

test('catalogue: only paid games cut to zero, on GOG links', () => {
  const free = { baseMoney: { amount: '0.00' }, finalMoney: { amount: '0.00' } };
  const r = parseCatalog({ products: [product(), product({ price: free }), product({ price: null }), product({ storeLink: 'https://evil.example/' })] });
  assert.equal(r.length, 1);
});

test('GamerPower: cleans titles, handles missing dates, other stores and "nothing on" replies', () => {
  const r = parseGamerPower([listed(), listed({ end_date: 'N/A' }), listed({ platforms: 'PC, Steam' }), listed({ open_giveaway_url: 'javascript:alert(1)' })]);
  assert.deepEqual(r.map((g) => g.title), ['Paid Game', 'Paid Game']);
  assert.equal(r[1].end, null);
  assert.deepEqual(parseGamerPower({ status: 0, status_message: 'none' }), []);
});

test('one source failing still works, duplicates merge, both failing is an error', async () => {
  const both = await fetchGog(async (u) => reply(u.includes('catalog') ? { products: [product()] } : [listed()]));
  assert.equal(both.length, 1);
  assert.match(both[0].url, /gog\.com/);
  assert.ok(both[0].end);
  assert.equal((await fetchGog(async (u) => (u.includes('catalog') ? reply({}, false) : reply([listed()])))).length, 1);
  await assert.rejects(fetchGog(async () => reply({}, false)));
});
