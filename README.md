# Lemonade Stand

**Read the forecast. Mix the perfect cup. Grow from one corner stand to the stadium gate.**

A day-by-day business sim for phone and desktop. Each morning you check the weather, buy lemons, sugar, ice and cups at shifting prices, and set your recipe and price. Then you watch the day play out as people walk by, stop, and tell you what they think: "Delicious!", "Too sour!", "It's warm!", "Too pricey", "Sold out?!". Reputation carries over from day to day.

**Play it:** https://zach-shirley.github.io/lemonade-stand/

## How to play

- **Supplies.** Prices drift every day; bigger packs are cheaper per unit. Ice melts overnight and 20% of lemons spoil (a cooler and a fridge help). "Stock up" buys about the right amount for the forecast.
- **Recipe.** Lemons and sugar per pitcher (10 cups, 13 with a juicer) and ice per cup. Most people like about 5 lemons to 4 sugar; hot days want more ice.
- **Price.** Heat, a rich crowd and a good reputation let you charge more.
- **Stands.** Street Corner (free), City Park, Boardwalk, Stadium Gate, and two indoor spots, Mall Food Court and Airport Terminal, where rain brings people in. You work one stand; every other open stand needs a helper. Extra helpers serve faster. Each stand can set its own price and be upgraded five times, from a folding table to a lemonade café.
- **Rival stands.** From day 6, a competitor sometimes sets up at one of your spots with its own price and reputation and pulls customers away ("Went to the rival"). Outsell it for a few days and it gives up: you win +10% loyal customers at that spot for good (up to five times) and a reputation bump. Otherwise its lease runs out after a week. In endless, rivals come more often and get cheaper and better liked over time.
- **Selling out.** When you run out, the stand shows a SOLD OUT sign and the day's results say what time it happened.
- **Money trouble.** You can't open if you can't cover today's rent and wages. If you can't afford supplies at all, your family lends you $40, repaid from half of each profitable day; anything still owed counts against your season score.
- **Equipment.** Chalk sign, weather radio, cooler, shade umbrella, juicer, second tap, fridge, neon sign, ice machine.
- **Events.** Heatwaves, marathons, boardwalk festivals, street parades, stadium game days, lemon gluts and sugar shortages.
- **Season:** 30 days with bronze, silver and gold cash targets and a score table. **Endless summer** never ends and the town keeps growing.
- 33 achievements. Saves survive reloads.
- Keys: Enter opens / next day, Space pauses, 1/2/4 speed, M mutes.

## Balance

`npm run balance` plays 200 full seasons with three simulated players:

| Player | What it does | Median final cash |
|---|---|---|
| Naive | Fixed recipe, $1 a cup, stocks 40 cups, never grows | about $620 |
| Casual | "Stock up", ice by temperature, $1 a cup, never grows | about $960 |
| Smart | Recipe and price tuned to the forecast, grows stands, staff and equipment | about $1,750 |

Targets: bronze $1,200, silver $2,200, gold $3,500. Naive play never medals; the smart bot medals in about 4 of 5 seasons and rarely reaches gold.

Long arc (`node tools/arc.mjs`, smart bot in endless, median day): park 11, boardwalk 20, stadium 31, all equipment 39, first café 39, mall 53, airport 87, $10k cash 79, $100k cash about 200. At roughly a minute a day that is well over two hours of goals.

Rivals (`node tools/rivals.mjs`, 20 endless runs of 100 days): a player who ignores them drives off 34% and ends with about half the cash of the smart bot. Pricing against them drives off 93%; pricing as if they weren't there drives off 63%. Both end within a few percent on cash over 100 days, so fighting trades margin now for loyal customers later.

## Development

No build step: plain ES modules. `node tools/serve.mjs 5391 /play/lemonade-stand/` serves it under a hub-style path. `npm test` runs the sim tests (Node 20+). `node tools/playtest.mjs <url>` runs a headless, muted smoke play at 375x812 touch and desktop (needs the `playwright` dev dependency).

All rights reserved; source is public to read.
