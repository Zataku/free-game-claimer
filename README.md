# Free Game Claimer

A Windows app that shows which paid games are currently free to keep, announces new ones with a pop-up,
and keeps a colour-coded calendar of giveaways. It opens the store page; you place the free order yourself.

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

## Where the data comes from

- Epic Games Store: Epic's public promotions feed
- Steam: Steam's store search, full games at 100% off only
- GOG: GOG's catalogue and [GamerPower](https://www.gamerpower.com)
- Smaller giveaways: [IsThereAnyDeal](https://isthereanydeal.com) giveaway feed
- Past Epic giveaways: [EpicFreeGamesList](https://github.com/josephmate/EpicFreeGamesList)

Not affiliated with any of these stores or sites.
