# Free Game Claimer

A Windows app that shows which paid games are currently free to keep, announces new ones with a pop-up,
and keeps a colour-coded calendar of giveaways. It opens the store page; you place the free order yourself.

### [⬇ Download for Windows](https://github.com/Zataku/free-game-claimer/releases/latest/download/Free-Game-Claimer.exe)

One file, about 100 MB. Open it once: it installs without asking anything, adds a desktop shortcut and starts the app.
To update, quit the app and open the newer download; your saved games are kept. To remove it, use **Settings > Apps** in Windows.

Coming from version 1.0.0? Right-click the yellow ticket and choose **Quit** first, then delete the old file afterwards.

Windows may warn about an unknown publisher, because the app isn't signed with a paid certificate. If you trust this
page, choose **More info**, then **Run anyway**.

![The calendar, coloured by store](docs/calendar.png)

## How to use it

The app shows a one-minute walkthrough the first time it opens. Replay it from **Settings > Start walkthrough**.

1. **Free Now** shows what's free. **Get it on ...** opens the store page, where you sign in and place the free order.
2. Click **I've claimed it** so the app stops reminding you.
3. **Calendar** shows past, current and expected giveaways by store. **Import my games** ticks off the ones you own from your pasted Epic order history.
4. In **Settings**, turn on **Start with Windows** so you don't miss a game.
5. Closing the window keeps the app running by the clock. Right-click the yellow ticket to quit.

## Run and build

```
npm install
npm start            # run from this folder (saved games go in data/)
npm test
npm run build        # both editions, into release/
npm run build -- share
npm run build -- personal
```

The `share` and `personal` editions are the same app under different names, so their saved games stay separate.
Neither contains any saved games.

Building needs Windows and Node.js 22 or later. If `npm start` says Electron is missing, run
`node node_modules/electron/install.js` once.

## What's where

| Path | What it does |
|---|---|
| `src/main.js` | Starts the app: checks, tray icon, windows, saved data |
| `src/preload.js` | The only link between the windows and the rest of the app |
| `src/history.js` | Calendar history and matching your order history to giveaways |
| `src/stores/` | One file per source of free games |
| `src/ui/` | The main window, pop-up, walkthrough and styles |
| `scripts/` | Builds the installers for the two editions |
| `test/` | Automated tests, with a saved copy of a real feed |

To add a store, write a file in `src/stores/` like `steam.js` and list it in `EXTRA_STORES` in `src/main.js`.

## Where the data comes from

- Epic Games Store: Epic's public promotions feed
- Steam: Steam's store search, full games at 100% off only
- GOG: GOG's catalogue and [GamerPower](https://www.gamerpower.com)
- Smaller giveaways: [IsThereAnyDeal](https://isthereanydeal.com) giveaway feed
- Past Epic giveaways: [EpicFreeGamesList](https://github.com/josephmate/EpicFreeGamesList)

Not affiliated with any of these stores or sites.
