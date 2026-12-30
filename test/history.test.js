const test = require('node:test');
const assert = require('node:assert');
const { norm, parseHistory, mergeFeed, matchOwned, recordSeen, logEntries } = require('../src/history');

const row = (freeDate, gameTitle, platform = '', epicStoreLink = 'https://store.epicgames.com/en-US/p/x') => ({ freeDate, gameTitle, platform, epicStoreLink });

test('titles match despite symbols, case and accents', () => {
  assert.equal(norm('Alien: Isolation™'), norm('ALIEN ISOLATION'));
  assert.equal(norm('Pokémon & Co'), 'pokemonandco');
});

test('keeps PC giveaways once each, and drops links to other sites', () => {
  const h = parseHistory([row('2026-02-01', 'B', 'pc', 'https://evil.example/'), row('2026-01-01', 'A'), row('2026-01-01', 'A'), row('2026-01-01', 'Phone', 'ios')]);
  assert.deepEqual(h.map((g) => g.title), ['A', 'B']);
  assert.equal(h[1].url, null);
});

test('adds feed games only when the list lacks them', () => {
  const start = Date.parse('2026-01-01T16:00:00Z');
  const h = mergeFeed(parseHistory([row('2026-01-01', 'A')]), { current: [{ title: 'A', start }], upcoming: [{ title: 'New', start: start + 86400000 }] });
  assert.deepEqual(h.map((g) => g.id), ['2026-01-01:a', '2026-01-02:new']);
});

test('order import matches whole titles only', () => {
  const h = parseHistory(['Control', 'Inside', 'Cook, Serve, Delicious! 3?!', 'Celeste', 'Hue', 'Abzu'].map((t) => row('2020-01-01', t)));
  const text = 'Dec 1\tRemote Control\t$0.00\nINSIDE™\n12/1/2020\tCook, Serve, Delicious! 3?!\t$0\nCeleste Standard Edition\nHue, ABZU\nInside out';
  assert.deepEqual(matchOwned(text, h).sort(), ['abzu', 'celeste', 'cookservedelicious3', 'hue', 'inside']);
  assert.deepEqual(matchOwned('', h), []);
});

test('records other stores, keeps one entry while a giveaway runs, and marks its last day', () => {
  const log = {};
  const day = (d) => new Date(2026, 11, d, 12).getTime();
  const g = { store: 'itch', title: 'Hue', url: 'u', start: null, end: day(20) };
  assert.equal(recordSeen(log, [g], day(1)), true);
  assert.equal(recordSeen(log, [g], day(1)), false);
  recordSeen(log, [g], day(5));
  assert.deepEqual(logEntries(log, [], day(5)).map((e) => [e.date, e.kind]), [['2026-12-01', 'free'], ['2026-12-20', 'end']]);
  assert.equal(logEntries(log, [], day(21)).length, 1);
  recordSeen(log, [g], day(80));
  assert.equal(Object.keys(log).length, 2);
});

test('an Epic game already in the history is not shown twice', () => {
  const log = {};
  recordSeen(log, [{ store: 'epic', title: 'A', url: 'u', start: new Date(2026, 0, 2, 12).getTime() }], new Date(2026, 0, 2, 12).getTime());
  assert.equal(logEntries(log, [{ title: 'A', date: '2026-01-01' }]).length, 0);
  assert.equal(logEntries(log, [{ title: 'A', date: '2024-01-01' }]).length, 1);
});
