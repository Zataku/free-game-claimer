const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { parseFeed, combine } = require('../src/stores/itad');

const sample = parseFeed(fs.readFileSync(path.join(__dirname, 'itad-feed.rss'), 'utf8'));
const titles = sample.map((g) => g.title);
const item = (name, link, extra = '') => `<rss><item><guid>https://isthereanydeal.com/giveaways/1/</guid><title>${name}</title><![CDATA[<a href="https://isthereanydeal.com/game/x/info/">${name}</a> ${extra} | <a href=${link}>go to giveaway</a>]]></item></rss>`;

test('a real copy of the feed: keeps games, drops add-ons, demos and mobile', () => {
  assert.ok(titles.includes('Bunnyhop') && titles.includes('Will Glow the Wisp') && titles.includes('Chicken Shoot Xmas Edition'));
  assert.ok(!titles.some((t) => /Holiday Train Pack|Prologue|Calico/.test(t)));
  assert.equal(sample.find((g) => g.title === 'Bunnyhop').end, Date.parse('2026-12-31T22:00:00Z'));
  assert.equal(sample.find((g) => g.title === 'Ancient Evil').end, null);
});

test('tells packs of extras from games called a pack', () => {
  const count = (name) => parseFeed(item(name, 'https://store.epicgames.com/p/a')).length;
  assert.deepEqual(['Winter Skin Pack', 'Holiday Train Pack', 'The Jackbox Party Pack 4', 'Demonic Mahjong', 'Skate City'].map(count), [0, 0, 1, 1, 1]);
});

test('ignores links to unknown or lookalike sites', () => {
  assert.equal(parseFeed(item('A', 'https://evil.example/x')).length, 0);
  assert.equal(parseFeed(item('A', 'https://store.epicgames.com.evil.example/x')).length, 0);
  assert.equal(parseFeed(item('A', 'https://store.epicgames.com/p/a')).length, 1);
  assert.throws(() => parseFeed('<html>'));
});

test('combine: fills in end dates, avoids repeats, and never lists unconfirmed Steam items', () => {
  const g = (store, title, url, end = null) => ({ store, title, url, end });
  const { games, more } = combine(
    [g('epic', 'Big Game', 'https://store.epicgames.com/p/b', 5), g('steam', 'S', 'https://store.steampowered.com/app/9/')],
    [g('epic', 'Big Game', 'x', 9), g('steam', 'Other name', 'https://store.steampowered.com/app/9/S/', 7), g('steam', 'Add-on', 'https://store.steampowered.com/app/8/'), g('gog', 'Timed', 'x', 3), g('gog', 'Untimed', 'x'), g('itch', 'I', 'x')],
    { gog: true },
  );
  assert.deepEqual(games.map((x) => [x.title, x.end]), [['Big Game', 5], ['S', 7], ['Timed', 3]]);
  assert.deepEqual(more.map((x) => x.title), ['Untimed', 'I']);
});
