const test = require('node:test');
const assert = require('node:assert');
const { parseSearch, parseApp, fetchSteam } = require('../src/stores/steam');

const row = (id, discount) => `<a href="x" data-ds-appid="${id}"><div data-discount="${discount}"></div></a>`;
const app = (over = {}) => ({ 5: { success: true, data: { type: 'game', name: 'Paid Game', price_overview: { initial: 1999, discount_percent: 100 }, header_image: 'h.jpg', ...over } } });

test('search keeps only 100% discounts', () => {
  assert.deepEqual(parseSearch({ success: 1, results_html: row(1, 80) + row(2, 100) }), ['2']);
  assert.deepEqual(parseSearch({ success: 1, results_html: '' }), []);
  assert.throws(() => parseSearch({}));
});

test('leaves out add-ons, always-free games and ordinary sales', () => {
  assert.equal(parseApp('5', app()).url, 'https://store.steampowered.com/app/5/');
  assert.equal(parseApp('5', app({ type: 'dlc' })), null);
  assert.equal(parseApp('5', app({ price_overview: undefined })), null);
  assert.equal(parseApp('5', app({ price_overview: { initial: 1999, discount_percent: 80 } })), null);
  assert.equal(parseApp('5', { 5: { success: false } }), null);
});

test('fetches and confirms each result', async () => {
  const r = await fetchSteam(async (u) => ({ ok: true, json: async () => (u.includes('/search/') ? { success: 1, results_html: row(5, 100) } : app()) }));
  assert.deepEqual(r.map((g) => g.title), ['Paid Game']);
});
