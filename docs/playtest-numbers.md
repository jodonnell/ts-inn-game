# Is the inn still manageable? By numbers

**Third version, 26 December: the recommended numbers, with people from the town in the bar.** It is from 4 games for each kind of player.
More rounds are being played. They replace this.

Players made by a script play from Saturday, the second day, for four weeks. The game is `main` of e55aa113 with
`more-work` of 7e13df7a: the bar and those from the town, the menu, the chef and the fairer days. Nothing in the game was changed. The numbers below were tried in a copy.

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
| 3, 4 | $231 / $151 | $21 | $163 / $113 | $0 | $204 / $151 | $0 | $148 / $113 | $0 |
| 5, 6 | $148 / $180 | $178 | $91 / $146 | $24 | $161 / $196 | $145 | $107 / $150 | $67 |
| 7, 8 | $336 / $231 | $147 | $276 / $193 | $0 | $333 / $231 | $219 | $246 / $187 | $159 |
| 9, 10 | $511 / $263 | $42 | $348 / $199 | $14 | $378 / $274 | $74 | $320 / $198 | $149 |
| 11, 12 | $408 / $304 | $30 | $215 / $248 | $23 | $350 / $298 | $117 | $288 / $247 | $139 |
| 13, 14 | $571 / $378 | $107 | $305 / $260 | $0 | $367 / $326 | $229 | $355 / $270 | $148 |
| 15, 16 | $576 / $391 | $160 | $453 / $278 | $0 | $476 / $345 | $283 | $556 / $294 | $43 |
| 17, 18 | $583 / $405 | $145 | $350 / $329 | $119 | $374 / $383 | $341 | $415 / $317 | $0 |
| 19, 20 | $545 / $431 | $79 | $370 / $335 | $160 | $656 / $415 | $183 | $272 / $325 | $0 |
| 21, 22 | $481 / $445 | $122 | $517 / $360 | $0 | $415 / $441 | $275 | $229 / $360 | $182 |
| 23, 24 | $864 / $465 | $39 | $372 / $374 | $92 | $776 / $455 | $188 | $506 / $361 | $239 |
| 25, 26 | $701 / $485 | $0 | $467 / $375 | $29 | $564 / $481 | $0 | $434 / $375 | $219 |
| 27, 28 | $745 / $505 | $0 | $400 / $388 | $0 | $436 / $501 | $92 | $386 / $388 | $287 |

The first wing comes on day 3 or 4, which is sooner than the fifth to seventh day that was asked for.

## A mistake in the game

What the bank's valuer adds to the bill can never be paid. It stays owed for good, and the bank writes each evening. The
step that pays the bill (`settle.ts`) doesn't hand `valued` on to `payEvening`. The
count pays it for the players, so it isn't in the table.
