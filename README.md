# Lemonade Stand

**Read the forecast. Mix the perfect cup. Grow from one corner stand to the stadium gate.**

A day-by-day business sim for phone and desktop. Each morning you check the weather, buy lemons, sugar, ice and cups at shifting prices, and set your recipe and price. Then you watch the day play out as people walk by, stop, and tell you what they think: "Delicious!", "Too sour!", "It's warm!", "Too pricey", "Sold out?!". Reputation carries over from day to day.

**Play it:** https://zach-shirley.github.io/lemonade-stand/

## How to play

- **Supplies.** Prices drift every day; bigger packs are cheaper per unit. Ice melts overnight and 20% of lemons spoil (a cooler and a fridge help). "Stock up" buys about the right amount for the forecast.
- **Recipe.** Lemons and sugar per pitcher (10 cups, 13 with a juicer) and ice per cup. Most people like about 5 lemons to 4 sugar; hot days want more ice.
- **Menu.** Add 🍓 Pink Lemonade (lemons, sugar, strawberries; $150) and 🧋 Iced Tea (tea bags and sugar; $300) in the Recipe tab, each with its own recipe, price and taste complaints ("Where's the strawberry?", "Too bitter", "Needs sugar"). Every passerby has a favorite drink: families at the park, corner and boardwalk lean pink; shoppers, travelers and fans lean iced tea, more so on cool days. People who find their favorite stop more often and pay more. Lemonade stays everyone's fallback. Strawberries spoil fast.
- **Cookies.** For $120 the bakery sells you cookies by the dozen (Recipe tab → 🍪 Cookies). Drink buyers often add one, most at lunchtime, on cool days and on busy event days; on cool days a full cookie jar also makes a few more people stop. A third of leftovers go stale overnight. "Stock up" buys them too.
- **Staff.** Tap ＋ Hire on a stand to meet three applicants (new ones each morning). Traits: 🙂 Steady ($15, +11 cups/hr), 🐣 Rookie ($9, +7), ⚡ Speedy ($21, +18), 😄 Charmer ($17, +11, 12% more people stop), 💬 Upseller ($21, +10, customers pay 5% more and buy 50% more cookies). Up to three per stand; tap one to let them go.
- **City events.** About every 12 days from the second week, the city has something on for 3-5 days: 🎪 Summer Fair (+30% people outdoors), 🧳 Tourist Week (people pay ~15% more), 🏨 Convention (+50% indoors, +10% elsewhere) or 🚧 Roadworks (-45% at one spot). The morning screen warns you up to 4 days ahead.
- **Price.** Heat, a rich crowd and a good reputation let you charge more. The morning tip names the price that earns the most for today's forecast, at whichever stand is furthest off. About 1 in 5 people who stop say "Too pricey" even at that price, so the tips never act on that count alone.
- **Stands.** Street Corner (free), City Park, Boardwalk, Stadium Gate, and two indoor spots, Mall Food Court and Airport Terminal, where rain brings people in. You work one stand; every other open stand needs a helper. Extra helpers serve faster. Each stand can set its own price and be upgraded five times, from a folding table to a lemonade café.
- **Rival stands.** From day 6, a competitor sometimes sets up at one of your spots with its own price and reputation and pulls customers away ("Went to the rival"). Outsell it for a few days and it gives up: you win +10% loyal customers at that spot for good (up to five times) and a reputation bump. Otherwise its lease runs out after a week. In endless, rivals come more often and get cheaper and better liked over time.
- **Selling out.** When you run out, the stand shows a SOLD OUT sign and the day's results say what time it happened.
- **Money trouble.** You can't open if you can't cover today's rent and wages. If you can't afford supplies at all, your family lends you $40, repaid from half of each profitable day; anything still owed counts against your season score.
- **Save up for.** The morning screen shows up to three things worth buying next: a new spot, something for the menu (or a better stand) and a piece of equipment. Each card shows its picture, about what it adds a day and how far you are. It lights up when you can buy it and still pay for supplies, rent and wages; one tap buys it, and a new spot opens with a helper and a sensible price.
- **Equipment.** Chalk sign, weather radio, cooler, shade umbrella, juicer, second tap, fridge, neon sign, ice machine.
- **Events.** Heatwaves, marathons, boardwalk festivals, street parades, stadium game days, lemon gluts and sugar shortages.
- **Season:** 30 days with bronze, silver and gold cash targets ($1,200 / $2,400 / $5,000) and a score table. **Endless summer** never ends and the town keeps growing.
- 36 achievements. Saves survive reloads.
- Keys: Enter opens / next day, Space pauses, 1/2/4 speed, M mutes.

## Balance

`npm run balance` plays 200 full seasons with three simulated players:

| Player | What it does | Median final cash |
|---|---|---|
| Naive | Fixed recipe, $1 a cup, stocks 40 cups, never grows | about $520 |
| Casual | "Stock up", ice by temperature, $1 a cup, never grows | about $990 |
| Smart | Recipe and price tuned to the forecast, full drink menu, grows stands, staff and equipment | about $2,130 |

Targets: bronze $1,200, silver $2,400, gold $5,000. Naive play never medals and casual play reaches bronze about 1 time in 8; with drinks, cookies, staff picks and city events the smart bot medals in 95% of seasons, silver or better 47%, gold 6%.

Save-up cards (`node tools/growth.mjs 100`): a newcomer who stocks up, follows the tips and buys from the cards ends seasons at a median of $2,200 to $2,400 whichever kind of card they favor, against about $1,290 with the same play and no purchases; the worst tenth of those seasons still ends above $1,280, and loans are rare (at most 1 season in 20). Silver goes from never to 40-49%. No simulated newcomer reached gold.

Long arc (`node tools/arc.mjs 6 160`, smart bot in endless with the full menu, cookies, staff picks and city events, median day): park 14, boardwalk 23, stadium 32, all equipment 33, first café 38, mall 46, airport 65, $10k cash 62, $100k cash 132. At roughly a minute a day that is well over two hours of goals.

Rivals (`node tools/rivals.mjs`, 20 endless runs of 100 days): a player who ignores them drives off 34% and ends with about half the cash of the smart bot. Pricing against them drives off 93%; pricing as if they weren't there drives off 63%. Both end within a few percent on cash over 100 days, so fighting trades margin now for loyal customers later.

Menu (`node tools/menu.mjs`): the smart bot with the full menu vs lemonade only ends seasons about 12% higher at the median ($2,120 vs $1,900) and 100 endless days about 38% higher; cups split roughly a third each across the three drinks.

Staff (`node tools/staff.mjs`, smart bot with every helper the same trait): seasons favor Upsellers ($2,100 median) and Charmers ($2,060) over Steady ($1,910); cheap Rookies do fine in short seasons ($1,960) but cap a big endless business ($14k vs $19.5k at day 100); Speedy and Upseller crews lead endless ($21.7k, $23.2k). The best crew depends on the stand: speed where lines form, charm or upselling where they don't. The smart bot now hires by need from each day's applicants: $2,080 season median vs $1,910 with all-Steady crews (80 seeds).

Cookies (`node tools/cookies.mjs`): with cookies priced at about 70-80% of lemonade, the smart bot ends seasons about 10% higher at the median ($2,030 vs $1,850, 120 seeds) and 100 endless days about 24% higher. Cheaper cookies sell more but earn less; above lemonade's price they barely sell.

Price tips (`node tools/pricecheck.mjs`, v1.8): at four spots in cool, mild and hot weather (40 days each), the price the tip names is within 10 cents of the price that earned most in real simulated days, and every price within 10 cents of the best earns within about 5% of it. At the best price 13-27% of people who stop say "Too pricey". A smart player whose prices are scaled 5% or 15% away from the tip's price ends seasons lower (k 0.85: $1,960; 0.95: $2,480; 1.0: $2,400; 1.15: $1,820 median, 60 seeds). A newcomer who does whatever the tips say (`node tools/tipfollow.mjs`, 120 seeds) ends seasons at a median of $849, up from $732 with the old complaint-count price tips.

## Development

No build step: plain ES modules. `node tools/serve.mjs 5391 /play/lemonade-stand/` serves it under a hub-style path. `npm test` runs the sim tests (Node 20+). `node tools/playtest.mjs <url>` runs a headless, muted smoke play at 375x812 touch and desktop (needs the `playwright` dev dependency).

All rights reserved; source is public to read.
