const { app, BrowserWindow, Tray, Menu, ipcMain, nativeImage, nativeTheme, net, powerMonitor, screen, shell } = require('electron');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { fetchGames } = require('./stores/epic');
const { fetchGog } = require('./stores/gog');
const { fetchSteam } = require('./stores/steam');
const { combine, fetchItad } = require('./stores/itad');
const { norm, mergeFeed, matchOwned, recordSeen, logEntries, fetchHistory } = require('./history');

const FROSTED = Number(os.release().split('.')[2]) >= 22621;
const CHECK_EVERY = 30 * 60 * 1000;
const HISTORY_EVERY = 12 * 60 * 60 * 1000;
const EXTRA_STORES = { gog: { name: 'GOG', fetch: fetchGog }, steam: { name: 'Steam', fetch: fetchSteam }, more: { name: 'IsThereAnyDeal', fetch: fetchItad } };
const FREEBIES_PAGE = 'https://gg.deals/news/freebies/';
const LUNA_PAGE = 'https://luna.amazon.com/claims/home';
const ORDERS_PAGE = 'https://www.epicgames.com/account/transactions';
const ICON = path.join(__dirname, 'ui', 'icon.png');
const LOGIN_ITEM = app.isPackaged
  ? { path: process.env.PORTABLE_EXECUTABLE_FILE || process.execPath, args: ['--hidden'] }
  : { path: process.execPath, args: [`"${app.getAppPath()}"`, '--hidden'] };

// Run from its folder, the app keeps saved games beside it. The single .exe unpacks to a
// temporary place each time, so it uses the normal per-person Windows app folder instead.
if (!app.isPackaged) app.setPath('userData', path.join(app.getAppPath(), 'data'));

let firstRun = false; // the walkthrough introduces the first games, so they need no pop-up
let mainWindow = null;
let popup = null;
let tray = null;
let timer = null;
let checking = null;
let state = { current: [], upcoming: [], checkedAt: null, error: null }; // Epic
const extra = { gog: { games: [], error: null }, steam: { games: [], error: null }, more: { games: [], error: null } };
let saved = { owned: {}, notified: {}, log: {}, autoOpen: true, gog: true, steam: true, more: true, luna: true, toured: false }; // owned is keyed by simplified title
let history = { at: 0, games: [] };

// ---------- saved data ----------
const savePath = () => path.join(app.getPath('userData'), 'games.json');
const historyPath = () => path.join(app.getPath('userData'), 'history.json');

function readJson(file, fallback) {
  try {
    return { ...fallback, ...JSON.parse(fs.readFileSync(file, 'utf8')) };
  } catch (err) {
    if (err.code !== 'ENOENT') console.error('Could not read', file, err.message);
    return fallback;
  }
}

function writeJson(file, data) {
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data));
  fs.renameSync(tmp, file);
}

function loadSaved() {
  history = readJson(historyPath(), history);
  saved = readJson(savePath(), saved);
  // The first version stored claims per giveaway; carry them over.
  for (const c of Object.values(saved.claimed || {})) saved.owned[norm(c.title)] ??= c.at;
  delete saved.claimed;
}

const save = () => writeJson(savePath(), saved);
// Having a game on Epic does not mean having it on GOG or Steam, so each store is tracked separately.
const ownKey = ({ store, ...g }) => (store === 'epic' ? norm(g.title) : `${store}:${norm(g.title)}`);
const isOwned = (g) => Boolean(saved.owned[ownKey(g)]);

function setOwned(game, owned) {
  if (owned) saved.owned[ownKey(game)] = Date.now();
  else delete saved.owned[ownKey(game)];
  save();
  broadcast();
}

// ---------- checking Epic ----------
function check() {
  checking ??= runCheck().finally(() => { checking = null; });
  return checking;
}

async function updateHistory() {
  if (Date.now() - history.at < HISTORY_EVERY) return;
  try {
    history = { at: Date.now(), games: await fetchHistory((url, opts) => net.fetch(url, opts)) };
    writeJson(historyPath(), history);
  } catch (err) {
    console.error('Could not update past giveaways:', err.message); // the saved copy still works
  }
}

async function updateExtra(store) {
  if (!saved[store]) return;
  try {
    const games = await EXTRA_STORES[store].fetch((url, opts) => net.fetch(url, opts), app.getLocaleCountryCode() || 'US');
    extra[store] = { games, error: null };
  } catch (err) {
    console.error(store, 'check failed:', err.message);
    extra[store] = { ...extra[store], error: EXTRA_STORES[store].name };
  }
}

async function runCheck() {
  const extraDone = Promise.all(Object.keys(EXTRA_STORES).map(updateExtra));
  const historyDone = updateHistory().then(broadcast);
  try {
    const country = app.getLocaleCountryCode() || 'US';
    const games = await fetchGames(country, (url, opts) => net.fetch(url, opts));
    state = { ...games, checkedAt: Date.now(), error: null };
  } catch (err) {
    console.error('Check failed:', err);
    state = { ...state, error: 'Couldn’t reach the Epic Games Store. Check your connection; the app will also try again by itself.' };
  }
  await extraDone;
  const { games, more: rest } = combined();
  if (recordSeen(saved.log, [...games.filter((g) => g.store !== 'epic'), ...rest])) save();
  broadcast();
  const fresh = unclaimed().filter((g) => !saved.notified[g.key]);
  if (fresh.length) {
    // Record first, so a game is announced and opened only once whatever happens next.
    for (const g of fresh) saved.notified[g.key] = Date.now();
    save();
    if (!firstRun) showPopup(fresh);
    if (saved.autoOpen && !firstRun) {
      for (const g of fresh) shell.openExternal(g.url).catch((err) => console.error('Could not open the store page:', err.message));
    }
  }
  schedule();
  if (!state.error) firstRun = false;
  await historyDone;
}

function schedule() {
  clearTimeout(timer);
  const now = Date.now();
  // Also wake up a minute after a game starts or ends, so new games show up promptly.
  const changes = [...state.current.map((g) => g.end), ...state.upcoming.map((g) => g.start)]
    .map((t) => t + 60000 - now)
    .filter((d) => d > 0);
  timer = setTimeout(check, state.error ? 5 * 60000 : Math.min(CHECK_EVERY, ...changes));
}

const extrasOn = () => Object.keys(EXTRA_STORES).filter((s) => saved[s]).map((s) => extra[s]);
const notEnded = (g) => !g.end || g.end > Date.now();
const combined = () => combine(
  [...state.current, ...['steam', 'gog'].filter((s) => saved[s]).flatMap((s) => extra[s].games)],
  saved.more ? extra.more.games : [],
  saved,
);
const live = () => combined().games.filter(notEnded);
const more = () => combined().more.filter(notEnded);
const findGame = (key) => { const { games, more: rest } = combined(); return [...games, ...rest].find((g) => g.key === key); };
const epicCalendar = () => mergeFeed(history.games, state).map((g) => ({ ...g, store: 'epic', kind: 'free' }));
const calendar = () => { const epic = epicCalendar(); return [...epic, ...logEntries(saved.log, epic)]; };
const unclaimed = () => live().filter((g) => !isOwned(g));

function view() {
  return {
    ...state,
    current: live().map((g) => ({ ...g, claimed: isOwned(g) })),
    calendar: calendar().map((g) => ({ ...g, owned: isOwned(g) })),
    more: more().map((g) => ({ ...g, claimed: isOwned(g) })),
    storeErrors: extrasOn().map((s) => s.error).filter(Boolean),
    settings: { autoOpen: saved.autoOpen, gog: saved.gog, steam: saved.steam, more: saved.more, luna: saved.luna, toured: saved.toured },
    autostart: app.getLoginItemSettings(LOGIN_ITEM).openAtLogin,
  };
}

function broadcast() {
  for (const win of [mainWindow, popup]) {
    if (win && !win.isDestroyed()) win.webContents.send('state', view());
  }
  const names = unclaimed().map((g) => g.title).join(', ');
  tray?.setToolTip((names ? `Free now: ${names}` : app.name).slice(0, 127));
}

// ---------- windows ----------
const webPreferences = { preload: path.join(__dirname, 'preload.js'), sandbox: true, contextIsolation: true };

function lockDown(win) {
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
}

function showMain() {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
    return;
  }
  mainWindow = new BrowserWindow({
    width: 1080, height: 760, minWidth: 520, minHeight: 520,
    title: 'Free Game Claimer', icon: ICON,
    // The page draws its own title bar. Windows 11 frosts whatever the page leaves see-through.
    titleBarStyle: 'hidden', autoHideMenuBar: true, webPreferences,
    ...(FROSTED
      ? { backgroundMaterial: 'acrylic', backgroundColor: '#00000000' }
      : { backgroundColor: nativeTheme.shouldUseDarkColors ? '#1e1e20' : '#f5f5f7' }),
  });
  lockDown(mainWindow);
  mainWindow.loadFile(path.join(__dirname, 'ui', 'index.html'));
  mainWindow.on('closed', () => { mainWindow = null; });
}

function showPopup(games) {
  popup?.destroy();
  const width = 336; // includes room for the card's shadow
  const height = 104;
  const area = screen.getPrimaryDisplay().workArea;
  const win = new BrowserWindow({
    width, height,
    x: area.x + area.width - width,
    y: area.y + area.height - height,
    frame: false, resizable: false, show: false, skipTaskbar: true, alwaysOnTop: true,
    transparent: true, hasShadow: false,
    title: 'New free game', icon: ICON, webPreferences,
  });
  popup = win;
  lockDown(win);
  win.loadFile(path.join(__dirname, 'ui', 'popup.html'), { query: { key: games[0].key } });
  win.once('ready-to-show', () => {
    win.showInactive(); // appear without stealing the keyboard
    win.webContents.send('shown'); // start the slide-in only once it can be seen
  });
  win.on('closed', () => { if (popup === win) popup = null; });
}

// ---------- actions from the windows ----------
ipcMain.handle('get-state', () => view());
ipcMain.handle('refresh', () => check());
ipcMain.handle('open-main', () => {
  popup?.close();
  showMain();
  mainWindow.webContents.send('show-now'); // a window that is still loading starts there anyway
});
ipcMain.handle('window-action', (_e, action) => {
  if (!mainWindow) return;
  if (action === 'close') mainWindow.close();
  if (action === 'minimize') mainWindow.minimize();
  if (action === 'zoom') mainWindow.isMaximized() ? mainWindow.unmaximize() : mainWindow.maximize();
});
ipcMain.handle('close-popup', () => popup?.close());
ipcMain.handle('open-store', (_e, key) => {
  const game = findGame(key);
  if (game) return shell.openExternal(game.url);
});
ipcMain.handle('set-claimed', (_e, key, claimed) => {
  const game = findGame(key);
  if (game) setOwned(game, claimed);
});
ipcMain.handle('open-past', (_e, id) => {
  const game = calendar().find((g) => g.id === id);
  if (game?.url) return shell.openExternal(game.url);
});
ipcMain.handle('set-owned', (_e, id, owned) => {
  const game = calendar().find((g) => g.id === id);
  if (game) setOwned(game, owned);
});
ipcMain.handle('open-freebies', () => shell.openExternal(FREEBIES_PAGE));
ipcMain.handle('open-luna', () => shell.openExternal(LUNA_PAGE));
ipcMain.handle('open-orders', () => shell.openExternal(ORDERS_PAGE));
ipcMain.handle('import-orders', (_e, text) => {
  const found = matchOwned(text, epicCalendar());
  const added = found.filter((t) => !saved.owned[t]);
  for (const t of added) saved.owned[t] = Date.now();
  if (added.length) save();
  broadcast();
  return { found: found.length, added: added.length };
});
ipcMain.handle('set-setting', (_e, name, on) => {
  if (!['autoOpen', 'gog', 'steam', 'more', 'luna', 'toured'].includes(name)) return;
  saved[name] = Boolean(on);
  save();
  broadcast();
  if (name in EXTRA_STORES && on) check();
});
ipcMain.handle('set-autostart', (_e, on) => {
  app.setLoginItemSettings({ ...LOGIN_ITEM, openAtLogin: Boolean(on) });
  broadcast();
});

// ---------- start ----------
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', showMain);
  app.on('window-all-closed', () => {}); // keep watching from the tray
  app.whenReady().then(() => {
    app.setAppUserModelId(`local.${app.name.toLowerCase().replace(/[^a-z]+/g, '-')}`);
    loadSaved();
    firstRun = !saved.toured && !process.argv.includes('--hidden');
    tray = new Tray(nativeImage.createFromPath(ICON).resize({ width: 16, height: 16 }));
    tray.setToolTip(app.name);
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: 'Show free games', click: showMain },
      { label: 'Check now', click: check },
      { label: 'Preview notification', click: () => { const g = live(); if (g.length) showPopup(g); } },
      { type: 'separator' },
      { label: 'Quit', click: () => app.quit() },
    ]));
    tray.on('click', showMain);
    powerMonitor.on('resume', () => setTimeout(check, 10000));
    if (!process.argv.includes('--hidden')) showMain();
    check();
  });
}
