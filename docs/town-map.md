# The town: its map

The town around the inn, by night. It is the same town every night, so that one gets to know it by heart. Only some doors,
barricades and what lies where change. What is where is data, in `src/sim/town/map/`, and how it looks is in
`src/render/town/`. To walk through it: `?event=stroll`, and `&quiet` for nobody else about.

## The idea

**Everybody has checked out at once, and nobody took their luggage.** The street party was still going, the bus still has its
door open, the film is still running. Whoever did it did it politely: there are little cards saying `Do not disturb` on doors
all over the town, and they get more the nearer one comes to the Grand Hotel. That is all the town ever says about it.

Three rules hold it together:

- **Amber leads home.** The street lamps on the ways to the inn burn amber, and all others a cold, greenish white, if at all.
  Who is lost follows the amber ones. In the direction of the inn the edge of the picture glows a little, too.
- **Further is worse, and richer.** Danger goes from 0 at the inn's door to 4 at the Grand Hotel.
- **Fronts look south and east,** where the camera is. So south of a street there is only what is low: gardens, the lido, the
  cemetery, a canal.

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
       H  [ CHURCH    ] #############  [CHEMIST]|[ T H E  ]    L  | [PETROL]
   70  |  [    (2)    ] ## SQUARE ###  [  (1)  ]|[ I N N  ]    A  | [ shop ]
       L  ------------- ## fountain #           |    (0)       N  | [ (2)  ]
   80  A  -church path- ############# ===== INN STREET ========== E  pumps
       N  (           ) (  PARK      ) (     LIDO      )            road out
   90     ( CEMETERY  ) ( bandstand  ) (  drained (1)  )  allotments  (shut)
          (    (2)    ) (    (1)     ) (               )
  100  ------------------------- TOWPATH --------------------------------
      ~~~~~~~~~~~~~~~~~~~~~~~~~~ CANAL ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
```

One is out of any place by two ways at least. The places to be trapped in are the school, the station's platform and the Grand
Hotel, which have one front door and a back door that not every night leaves open. The shortcuts are the alley between the chemist and the
inn, the gap in the lido's hedge, and the hole in the playground's fence.

## The places

| Place                              | Danger | Why go there                | What lies there              | Who may be shut in                | One odd detail                                                            |
| ---------------------------------- | ------ | --------------------------- | ---------------------------- | --------------------------------- | ------------------------------------------------------------------------- |
| **The inn**                        | 0      | Home                        | -                            | -                                 | Its red sign says VACANCY, the only one in town that does                 |
| **The square**                     | 1      | Everything starts here      | Food of the party, bottles   | Somebody under the long table     | The fountain is full of suitcases, neatly stacked                         |
| **The Upper Crust**, bakery        | 1      | Bread, recipes              | Flour, tins, buns            | The baker, in the storeroom       | One loaf in the oven, still warm                                          |
| **Placebo & Daughters**, chemist   | 1      | Hearts                      | Plasters, pills, cough syrup | A daughter                        | A pair of scales with a bun on it, and a note: too heavy                  |
| **Nuts & Bolts**, hardware         | 1      | To mend and to barricade    | Tools, nails, lamps, paint   | The one who has just this, too    | Ladders stand up to the roof. Somebody has gone up, and not come down     |
| **The Last Cycle**, launderette    | 1      | Cloth, sheets               | Linen, coins, single socks   | Somebody waiting for their only suit | One drum still turns                                                   |
| **Our Lady of Late Checkout**      | 2      | A safe place, a bell        | Candles, wine                | The vicar, in the tower           | The pews are reserved with towels                                         |
| **The cemetery**                   | 2      | Odd trophies                | Flowers, wreaths, a spade    | The gravedigger, in a grave       | One grave has a bell, a doormat and a light on                            |
| **The lido**                       | 1      | Quiet, and a shortcut       | Towels, sun cream, deckchairs | The pool attendant               | No water for years, and every lounger is taken by a towel                 |
| **The park**                       | 1      | To get away                 | Instruments, picnics         | A trombonist                      | The band's music stands still have the last piece on them, open           |
| **The Penultimate**, petrol station | 2     | Fuel, for light and heat    | Cans, sweets, maps           | The night cashier, behind glass   | All its maps show the town without a road out                             |
| **The school**                     | 2      | Paper, chalk, a globe       | Books, a projector           | A teacher and the class hamster   | On the board: `I will not check out early`, a hundred times               |
| **The Roxy**, cinema               | 2      | Films, popcorn, velvet      | Reels, seats                 | The projectionist                 | The film still runs. The audience is luggage                              |
| **The station**                    | 3      | Travellers, luggage         | The best suitcases           | Travellers in the waiting room    | The board says that all trains are on time, and none is there but one     |
| **The fairground**                 | 3      | Prizes, a generator         | Plush bears, light bulbs     | The fortune teller, who knew      | The wheel turns, and there is somebody's coat in every gondola            |
| **The Grand Hotel Splendide**      | 4      | The great question          | Silver, champagne, its guest book | Its own manager              | Every window is lit, and in every one stands the same lamp                |

**What became of the Grand Hotel** is for the user to decide. What the town hints at: it took everybody in, on one evening, for
nothing. Its key board has more keys than it has rooms.

## Small stories, told only by what lies about

1. **The proposal.** A table for two in the park, a ring box on a plate. A trail of rose petals goes to the canal, where a
   boat is missing from its rope, and there are two pairs of shoes.
2. **The cat burglar.** A ladder at the hardware shop, a rope from roof to roof, a sack with fish bones. All the
   town's cats sit on one roof.
3. **The party.** The square's long table is laid for forty. Each place has a card with a name on it but one, which
   has a room key of the Grand Hotel.
4. **The one who stayed.** From the lido to the petrol station somebody has a house of deckchairs, with a doormat, a
   letterbox and a queue of garden gnomes. A calendar, crossed out until yesterday.

## What was decided

