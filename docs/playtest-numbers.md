# Is the inn still manageable? By numbers

**Second version, 26 December: the first table of the recommended numbers.** It is from 4 games for each kind of player.
More rounds are being played. They replace this.

Players made by a script play from Saturday, the second day, for four weeks. The game is `main` of e55aa113, with the bar,
the menu, the chef and the fairer days. Nothing in the game was changed. The numbers below were tried in a copy.

## The numbers that I recommend

| Number                             | Now              | Recommended        |
| ---------------------------------- | ---------------- | ------------------ |
| The mortgage climbs each day by    | $30              | $10                |
| Mortgage for one player alone      | the same         | two thirds of it   |
| A wing costs                       | $400             | $250               |
| It can be bought from              | Saturday evening | Monday evening     |
| Rooms of the first wing, a night   | $60 and $85      | $120 and $170      |
| Rooms of the floor above, a night  | $60 and $85      | $180 and $255      |
| 1 star pays, 2 stars pay           | 40% and 60%      | 60% and 70%        |
| The bank leaves who can't pay      | $70              | $250, as for a wing |

## Income against the bill

Money taken in a day / the new bill of that day with all wages, and what is owed in the evening. Means of two days.

| Days | Two careful | owed | One careful | owed | Two usual | owed | One usual | owed |
| ---- | ----------- | ---- | ----------- | ---- | --------- | ---- | --------- | ---- |
| 1, 2 | $254 / $133 | $0 | $242 / $105 | $0 | $233 / $131 | $0 | $243 / $105 | $0 |
| 3, 4 | $231 / $151 | $21 | $163 / $113 | $6 | $204 / $151 | $6 | $148 / $113 | $6 |
| 5, 6 | $148 / $180 | $178 | $91 / $146 | $36 | $161 / $189 | $145 | $107 / $150 | $80 |
| 7, 8 | $336 / $231 | $160 | $276 / $180 | $25 | $333 / $231 | $231 | $246 / $180 | $178 |
| 9, 10 | $511 / $256 | $73 | $348 / $193 | $39 | $378 / $255 | $99 | $311 / $198 | $152 |
| 11, 12 | $408 / $285 | $61 | $215 / $236 | $42 | $350 / $285 | $123 | $323 / $241 | $119 |
| 13, 14 | $571 / $365 | $138 | $305 / $254 | $25 | $367 / $320 | $235 | $408 / $270 | $31 |
| 15, 16 | $573 / $385 | $197 | $453 / $278 | $25 | $476 / $345 | $295 | $503 / $288 | $38 |
| 17, 18 | $523 / $405 | $183 | $350 / $322 | $138 | $374 / $376 | $354 | $356 / $317 | $66 |
| 19, 20 | $620 / $425 | $104 | $370 / $335 | $178 | $656 / $415 | $208 | $275 / $325 | $86 |
| 21, 22 | $532 / $445 | $142 | $517 / $354 | $38 | $415 / $435 | $293 | $246 / $338 | $174 |
| 23, 24 | $611 / $465 | $70 | $372 / $361 | $117 | $776 / $455 | $213 | $498 / $351 | $97 |
| 25, 26 | $595 / $485 | $38 | $459 / $375 | $66 | $544 / $475 | $38 | $434 / $370 | $107 |
| 27, 28 | $683 / $505 | $38 | $419 / $388 | $38 | $460 / $495 | $117 | $377 / $388 | $247 |

The first wing comes on day 3 or 4, which is sooner than the fifth to seventh day that was asked for.

## A mistake in the game

What the bank's valuer adds to the bill can never be paid. It stays owed for good, and the bank writes each evening. The
step that pays the bill (`settle.ts`) doesn't hand `valued` on to `payEvening`. Up to $50 of what is owed above is that.
