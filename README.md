# Free Game Claimer

A Windows app that shows which paid games are currently free to keep, announces new ones with a pop-up,
and keeps a colour-coded calendar of giveaways. It opens the store page; you place the free order yourself.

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
