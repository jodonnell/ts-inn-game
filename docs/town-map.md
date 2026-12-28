# The old town: its map

What is played now is the smaller town in the woods: see [roadside-map.md](roadside-map.md). This one is there with `&map=old`.
Both have the inn by the lake, which is told of here.

The town by the inn, by night. The inn itself stands south of it, by a lake. It is the same town every night, so that one gets
to know it by heart. Only some doors, barricades and what lies where change. What is where is data, in
`src/outside/town/sim/map/`, and how it looks is in `src/outside/town/render/`. To walk through it: `?event=stroll&map=old`,
`&quiet` for nobody else about, and `&night=2` for that one of its eight nights. It is the town of `?event=town&map=old` too, with
the inn by day: see `town-plan.md`.

## The idea

**Everybody has checked out at once, and nobody took their luggage.** The street party was still going, the bus still has its
door open, the film is still running. Whoever did it did it politely: there are little cards saying `Do not disturb` on doors
all over the town, and they get more the nearer one comes to the Grand Hotel. That is all the town ever says about it.

Three rules hold it together:

- **Amber leads home.** The street lamps on the ways to the inn burn amber, and all others a cold, greenish white, if at all.
  Who is lost follows the amber ones. In the direction of the inn the edge of the picture glows a little, too.
- **Further is worse, and richer.** Danger goes from 0 at the inn's door to 4 at the Grand Hotel.
- **Fronts look south and east,** where the camera is. So south of a street there is only what is low: gardens, the lido, the
  cemetery. Only the inn's front door faces north, away from the camera, so its roof is cut back there: see below.

## The map

```
      0         20        40        60        80        100       120
    0 ~~~~~~~~~~~~~~~~~~~~=railway=============buffer  . . . . . . . . .
      woods [ GRAND HOTEL  ] | [ STATION    ]   |   ( FAIRGROUND        )
   10       [ SPLENDIDE    ] | [ and train  ]   |   ( that never left   )
      woods [     (4)      ] | [    (3)     ]   |   (       (3)         )
   20       : its forecourt : :  taxi rank  :   |   ( gate              )
      ----------------------- GRAND AVENUE -------------------------------
   30  |                       |       |                        |
       |  [ SCHOOL    ][house] |  car  |  [ CINEMA   ] car [two ] | villa
   40  C  [   (2)     ][     ] L  park |  [ ROXY (2) ] park[hses] F
       H  -school passage----- O  -------- TAILOR'S ROW --------- A
   50  U  playground   [HARD-] N  [BAKERY]     [WASH] [house](dog) I villa
       R     (2)       [WARE ] G  [ (1)  ]     [ (1)]        yard  R
   60  C  ---------------(1)-- |  -------- BACK LANE ------------- |
       H  [ CHURCH    ] #############  [CHEMIST]|[BOARDING]    L  | [PETROL]
   70  |  [    (2)    ] ## SQUARE ###  [  (1)  ]|[ HOUSE  ]    A  | [ shop ]
       L  ------------- ## fountain #           |  (shut)      N  | [ (2)  ]
   80  A  -church path- ############# ===== INN STREET ========== E  pumps
       N  (           ) (  PARK      ) (     LIDO      )            road out
   90     ( CEMETERY  ) ( bandstand  ) (  drained (1)  )  allotments  (shut)
          (    (2)    ) (    (1)     ) (               )
  100  ^ ^ ^ ^ ^ ^ ^ ^ ^ ^ ^ ^ HIGHWAY ^ ^ ^ ^ ^ ^ ^ ^ ^ ^ ^ ^ ^ ^ ^ ^ ^ ^
  110  ^ firs ^ |  the lot  : cars  :  lamps  :  door [sign]  | picnic (2)
       ^ tent ^ [  the rooms                      ]=[ east wing, and on > >
  120  ^  (2) ^ [     T H E   I N N   (0)         ] [ a floor above it  > >
  130  [jetty]  [  its wings, as inside           ]=[ bar ]  ^ ^ ^ ^ ^ ^
  145  ~~~~~~~~~~~~~~~~~~~~~~~~ THE LAKE ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
```

One is out of any place by two ways at least. The places to be trapped in are the school, the station's platform and the Grand
Hotel, which have one front door and a back door that not every night leaves open. The shortcuts are the alley between the chemist and the
boarding house, the gap in the lido's hedge, and the hole in the playground's fence.

## The inn by the lake

A lodge-like motel among tall firs, tucked away from the highway: from there one sees its red sign and its glow through the
trees, not its walls. All of it is in `lakeside.ts`, told from its own north-west corner, and `lakesideAt(corner)` puts it into
any map. `oldLakeside.ts` says where it lies in this one, and `roadside.ts` in the other. It is drawn by `lakeside*.ts` and `home*.ts` in
`src/outside/town/render/`.

- **It is the inn one knows from inside:** its wings lie as the rooms of the game's inn do. When those move, `WINGS` has to
  follow by hand, and `innOutside.test.ts` says so.
- **It grows as the inn does:** the passage, the kitchen, the bar, the east wing and the floor above that stand there from the day on that they are open inside.
  Until then there are firs in their place (`homeParts.ts`). Nobody gets there either way, so the map stays the same, and only
  what is drawn differs. The east wing goes on past the edge of the map, where nobody gets. Between it and the highway a strip of the
  east woods is left. The jetty is in the west woods.
- **It is closed, with its roofs on.** They get thin only about who is behind them, be it oneself, a friend or somebody
  dangerous, and so do the firs (`homeShowing.ts`, by the rules of `covering.ts`).
- **The front door is found at once:** the entry has no roof, the door stands open, and light falls out onto the carpet.
- **Made of** logs, cedar shingles with moss, and a stone chimney that smokes. The inn stays lit where nobody looks, for one
  to see from the dark where home is.
- **Light and mist** (`lakesideLight.ts`, `lakesideMist.ts`) are only to look at. What one sees by is as everywhere.

## The places

| Place                               | Danger | Why go there             | What lies there                   | Who may be shut in                   | One odd detail                                                        |
| ----------------------------------- | ------ | ------------------------ | --------------------------------- | ------------------------------------ | --------------------------------------------------------------------- |
| **The inn**                         | 0      | Home                     | -                                 | -                                    | Its red sign says VACANCY, the only one in town that does             |
| **The square**                      | 1      | Everything starts here   | Food of the party, bottles        | Somebody under the long table        | The fountain is full of suitcases, neatly stacked                     |
| **The Upper Crust**, bakery         | 1      | Bread, recipes           | Flour, tins, buns                 | The baker, in the storeroom          | One loaf in the oven, still warm                                      |
| **Placebo & Daughters**, chemist    | 1      | Hearts                   | Plasters, pills, cough syrup      | A daughter                           | A pair of scales with a bun on it, and a note: too heavy              |
| **Nuts & Bolts**, hardware          | 1      | To mend and to barricade | Tools, nails, lamps, paint        | The one who has just this, too       | Ladders stand up to the roof. Somebody has gone up, and not come down |
| **The Last Cycle**, launderette     | 1      | Cloth, sheets            | Linen, coins, single socks        | Somebody waiting for their only suit | One drum still turns                                                  |
| **Our Lady of Late Checkout**       | 2      | A safe place, a bell     | Candles, wine                     | The vicar, in the tower              | The pews are reserved with towels                                     |
| **The cemetery**                    | 2      | Odd trophies             | Flowers, wreaths, a spade         | The gravedigger, in a grave          | One grave has a bell, a doormat and a light on                        |
| **The lido**                        | 1      | Quiet, and a shortcut    | Towels, sun cream, deckchairs     | The pool attendant                   | No water for years, and every lounger is taken by a towel             |
| **The park**                        | 1      | To get away              | Instruments, picnics              | A trombonist                         | The band's music stands still have the last piece on them, open       |
| **The Penultimate**, petrol station | 2      | Fuel, for light and heat | Cans, sweets, maps                | The night cashier, behind glass      | All its maps show the town without a road out                         |
| **The school**                      | 2      | Paper, chalk, a globe    | Books, a projector                | A teacher and the class hamster      | On the board: `I will not check out early`, a hundred times           |
| **The Roxy**, cinema                | 2      | Films, popcorn, velvet   | Reels, seats                      | The projectionist                    | The film still runs. The audience is luggage                          |
| **The station**                     | 3      | Travellers, luggage      | The best suitcases                | Travellers in the waiting room       | The board says that all trains are on time, and none is there but one |
| **The fairground**                  | 3      | Prizes, a generator      | Plush bears, light bulbs          | The fortune teller, who knew         | The wheel turns, and there is somebody's coat in every gondola        |
| **The Grand Hotel Splendide**       | 4      | The great question       | Silver, champagne, its guest book | Its own manager                      | Every window is lit, and in every one stands the same lamp            |

**What became of the Grand Hotel** is for the user to decide. What the town hints at: it took everybody in, on one evening, for
nothing. Its key board has more keys than it has rooms.

## Small stories, told only by what lies about

1. **The proposal.** A table for two in the park, a ring box on a plate. A trail of rose petals goes towards the lake. At the
   end of the inn's jetty are two pairs of shoes, and the boat's rope isn't tied to anything any more.
2. **The cat burglar.** A ladder at the hardware shop, a rope from roof to roof, a sack with fish bones. All the
   town's cats sit on one roof.
3. **The party.** The square's long table is laid for forty. Each place has a card with a name on it but one, which
   has a room key of the Grand Hotel.
4. **The one who stayed.** From the lido to the petrol station somebody has a house of deckchairs, with a doormat, a
   letterbox and a queue of garden gnomes. A calendar, crossed out until yesterday.

## What was decided

**The map**

- An undertaker has moved in between the launderette and the boarding house's back: "The Last Resort". The lane needed a fourth house.
- Three rooms have only one way in, and the best to be found: the one under the church's bells, the one the film is shown
  from, and the Grand Hotel's larder. They are `VAULTS` in `finds.ts`.
- Eight pairs of doors and ways are shut in turns over eight nights (`bars.ts`). Never both of a pair, so that there is
  always another way. In the loop of `?event=town` none is shut, as what people at the inn speak of has to be found on any
  night.
- The map says what stops who walks (`things`), what stops shots (`stops`: not what is low) and what blocks sight (`sight`:
  neither what is low, nor windows). Whoever draws or works out what is seen needs only the last.
- 160 things can be searched. The further from the inn, the better what they hold.

**The loop of the nights in this town** (`played.ts`)

- The medicine is at the chemist's, the flour in the bakehouse, where the baker waits, the trophy where the film is shown
  from, and the painting in the hotel's larder. So the baker speaks of the Grand Hotel now, and not of a villa.
- Around the square, the chemist's and the bakery stand six more posts than there were at first, for the
  way to the baker not to be a walk in the park. How hard that is was measured with the bots of `test/game/sim/bots.ts`.
- One can't search through a wall any more. Walls here are a fifth of a tile thick, and shelves were in reach from outside.
- The first street (`street.ts`, `streetScene.ts`) is still there, and is no longer played.

**Looks**

- Roofs and near walls go away over who plays, and over guests who have noticed somebody. Guests who only stand about in a
  house aren't given away by it.
- Upper floors and roofs are lower than they would be, for a street to be seen behind them.
- Only the moon and what is shot are real lights. All 260 lamps are worked out once, with the shadows of the walls, on a
  map that everything reads its light from. So what isn't in sight can be made darker and greyer over it.
- **It looks like the hour** that the inn's clock says (`HOURS` in `src/shared/sim/hours.ts`): dawn from 2:00 to 3:50, morning at 6:00, day from
  8:00 to 17:00, dusk at 18:50, and night from 20:00. A dry day is sunny, with clear shadows. In rain it is murky: dim, hazy, with faint shadows.
- By day the lamps are weaker (`lamps`) and neon, bulbs and lit windows paler (`glow`), but still there to be found: amber
  leads home at noon too. Part of the day's brightness is a longer exposure, as with more light instead white paint would glow.
- Only numbers and colours change with the hour, never which lights there are, so no shader is made for it.
- `?event=stroll&hour=10` walks through it from ten in the morning, and `?event=night&hour=10` begins outside then, with
  all that a night has. While it dawns, from 3:50 to 4:00, that waits until 4:00.
  A stroll without an hour is at night, and dawns from the ninth minute to the fourteenth.
- It rains when it does at the inn, as hard: both go by one weather (`src/shared/sim/weather.ts`), which is drawn from the seed
  of the game. When it dawns and gets dark is said once for both too (`src/shared/sim/hours.ts`). A stroll has its own: rain on the
  nights 2, 5 and 7 of eight, and else none. `&weather=rain`, `storm` or `dry` has it be so all the time.

**Numbers**, on a virtual machine without a graphics card, at 1280 x 800, with the best graphics:

| What                                                   | How much                                              |
| ------------------------------------------------------ | ----------------------------------------------------- |
| Draw calls in a picture, with 30 guests about          | 150 to 170                                            |
| Triangles in a picture, with shadows                   | 0.7 to 0.8 million, of some 300 000 in the town       |
| Time of the script for a picture                       | 3 ms, and 4 ms for the slowest of twenty              |
| Shaders made while walking from place to place         | none, but for one in one run of five, not found again |
| Time of a step, with two out and 84 guests in the town | 0.3 ms, and 1 to 5 ms for the slowest of a hundred    |
| Time to build it                                       | 1.1 s, in pieces of 3 to 12 ms, and one of 50 ms      |
| Pause as it comes up, behind the dark sheet            | 0.4 s, for its shaders                                |

How long a graphics card takes for a picture can't be measured there. The pause at the end should be shorter on a computer
that makes shaders on the side, which that machine can't.
