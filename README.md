# Lemonade Stand

**Read the forecast. Mix the perfect cup. Grow from one corner stand to the stadium gate.**

A day-by-day business sim for phone and desktop. Each morning you check the weather, buy lemons, sugar, ice and cups at shifting prices, and set your recipe and price. Then you watch the day play out as people walk by, stop, and tell you what they think: "Delicious!", "Too sour!", "It's warm!", "Too pricey", "Sold out?!". Reputation carries over from day to day.

**Play it:** https://zach-shirley.github.io/lemonade-stand/

## How to play

- **Supplies.** Prices drift every day; bigger packs are cheaper per unit. Ice melts overnight and 20% of lemons spoil (a cooler and a fridge help). "Stock up" buys about the right amount for the forecast.
- **Recipe.** Lemons and sugar per pitcher (10 cups, 13 with a juicer) and ice per cup. Most people like about 5 lemons to 4 sugar; hot days want more ice.
- **Price.** Heat, a rich crowd and a good reputation let you charge more.
- **Stands.** Street Corner (free), City Park, Boardwalk and Stadium Gate. You work one stand; every other open stand needs a helper. Extra helpers serve faster.
- **Equipment.** Chalk sign, weather radio, cooler, shade umbrella, juicer, second tap, fridge, neon sign, ice machine.
- **Events.** Heatwaves, marathons, boardwalk festivals, street parades, stadium game days, lemon gluts and sugar shortages.
- **Season:** 30 days with bronze, silver and gold cash targets and a score table. **Endless summer** never ends and the town keeps growing.
- 26 achievements. Saves survive reloads.
- Keys: Enter opens / next day, Space pauses, 1/2/4 speed, M mutes.

## Balance

`npm run balance` plays 200 full seasons with three simulated players:

| Player | What it does | Median final cash |
|---|---|---|
| Naive | Fixed recipe, $1 a cup, stocks 40 cups, never grows | about $620 |
| Casual | "Stock up", ice by temperature, $1 a cup, never grows | about $960 |
| Smart | Recipe and price tuned to the forecast, grows stands, staff and equipment | about $1,750 |

Targets: bronze $1,200, silver $2,200, gold $3,500. Naive play never medals; the smart bot medals in about 3 of 4 seasons and rarely reaches gold.

## Development

No build step: plain ES modules. `node tools/serve.mjs 5391 /play/lemonade-stand/` serves it under a hub-style path. `npm test` runs the sim tests (Node 20+). `node tools/playtest.mjs <url>` runs a headless, muted smoke play at 375x812 touch and desktop (needs the `playwright` dev dependency).

All rights reserved; source is public to read.
