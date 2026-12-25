import { CONFIG } from "@/src/sim/config"
import type { Evening } from "./game"
import type { LevelId } from "./levels"
import type { Buy } from "./player"
import {
  FEWEST,
  MOST,
  PLANNED_MONEY,
  ROOMS,
  SHOPPING,
  shoppingId,
  THINGS,
} from "./variants"

/*
 * What many games came to, as tables. How many games a number rests on is always beside
 * it. What was given or bought is compared within the same games: each seed with it and
 * without it, from the same Saturday evening on.
 */

/** One game: `start` is Friday and Saturday, and all others go on from there. */
export type Run = Readonly<{
  level: LevelId
  seed: number
  variant: string
  evenings: readonly Evening[]
}>

export type Stats = Readonly<{
  count: number
  mean: number
  /** The standard deviation of one game, and the standard error of the mean. */
  spread: number
  error: number
  least: number
  most: number
}>

export const statsOf = (all: readonly number[]): Stats => {
  const count = all.length
  const mean = all.reduce((sum, each) => sum + each, 0) / count
  const squares = all.reduce((sum, each) => sum + (each - mean) ** 2, 0)
  const spread = count > 1 ? Math.sqrt(squares / (count - 1)) : 0
  return {
    ...{ count, mean, spread, error: spread / Math.sqrt(count) },
    ...{ least: Math.min(...all), most: Math.max(...all) },
  }
}

/** What there is less what is owed, and with what those who are there would still pay. */
const netOf = ({ money, owed }: Evening) => money - owed
const worthOf = (evening: Evening) => netOf(evening) + evening.toCome

/** The same on the last evening of a game. */
const lastNetOf = (evenings: readonly Evening[]) => netOf(evenings.at(-1)!)
const lastWorthOf = (evenings: readonly Evening[]) => worthOf(evenings.at(-1)!)
/** For how many seconds a day a player had nothing to do, after the first evening. */
const idleOf = (evenings: readonly Evening[]) =>
  mean(evenings.slice(1).map(({ idle }) => idle))

const runsOf = (runs: readonly Run[], level: LevelId, variant: string) =>
  runs.filter((each) => each.level === level && each.variant === variant)

export type Compared = Stats & Readonly<{ better: number }>

/** By how much games end better with one variant than with another, seed by seed. */
export const compare = (
  runs: readonly Run[],
  level: LevelId,
  variant: string,
  other: string,
  valueOf = lastWorthOf,
): Compared => {
  const others = new Map(
    runsOf(runs, level, other).map(({ seed, evenings }) => [seed, evenings]),
  )
  const all = runsOf(runs, level, variant).flatMap(({ seed, evenings }) => {
    const without = others.get(seed)
    return without ? [valueOf(evenings) - valueOf(without)] : []
  })
  return { ...statsOf(all), better: all.filter((each) => each > 0).length }
}

/** After how many days a price is back that earns so much a day, or null if never. */
export const earnsBack = (price: number, perDay: number): number | null =>
  perDay > 0 ? price / perDay : null

const DAYS = ["Friday", "Saturday", "Sunday", "Monday", "Tuesday", "Wednesday"]
const LEVEL_IDS: readonly LevelId[] = ["attentive", "average", "careless"]

const round = (value: number) => String(Math.round(value))
const signed = (value: number) =>
  value > 0 ? `+${round(value)}` : round(value)
const mean = (all: readonly number[]) => statsOf(all).mean
const share = (part: number, whole: number) =>
  whole === 0 ? "-" : `${Math.round((100 * part) / whole)}%`

const table = (
  head: readonly string[],
  rows: readonly (readonly string[])[],
): string =>
  [head, head.map(() => "---"), ...rows]
    .map((cells) => `| ${cells.join(" | ")} |`)
    .join("\n")

/** Whether a difference is more than chance would often make: twice its standard error. */
const isTold = ({ mean, error, count }: Stats) =>
  count > 1 && Math.abs(mean) > 2 * error
const difference = (found: Compared) =>
  `${signed(found.mean)} ±${round(2 * found.error)}${isTold(found) ? "" : " (?)"}`

/** The evenings of a variant, with the two that all have in common before them. */
const whole = (runs: readonly Run[], level: LevelId, variant: string) => {
  const starts = new Map(
    runsOf(runs, level, "start").map(({ seed, evenings }) => [seed, evenings]),
  )
  return runsOf(runs, level, variant).map(({ seed, evenings }) => {
    const before = (starts.get(seed) ?? []).filter(
      ({ day }) => day < evenings[0].day,
    )
    return [...before, ...evenings]
  })
}

const byDay = (games: readonly (readonly Evening[])[], day: number) =>
  games.flatMap((game) => game.filter((evening) => evening.day === day))

/** For each level that there are any games of. */
const forLevels = (
  runs: readonly Run[],
  rowsOf: (level: LevelId) => readonly (readonly string[])[],
) =>
  LEVEL_IDS.filter((level) => runs.some((run) => run.level === level)).flatMap(
    rowsOf,
  )

const moneyTable = (runs: readonly Run[]) =>
  table(
    ["Player", "Rooms", "Games", ...DAYS],
    forLevels(runs, (level) =>
      ROOMS.flatMap((rooms) => {
        const games = whole(runs, level, `${rooms} rooms`)
        if (games.length === 0) return []
        const cells = DAYS.map((_, day) => {
          const all = byDay(games, day)
          if (all.length === 0) return "-"
          const { mean, least, most } = statsOf(all.map(netOf))
          return `${round(mean)} (${round(least)} to ${round(most)})`
        })
        return [[level, String(rooms), `${games.length} games`, ...cells]]
      }),
    ),
  )

const shortTable = (runs: readonly Run[]) =>
  table(
    ["Player", "Rooms", "Games", ...DAYS, "Never"],
    forLevels(runs, (level) =>
      ROOMS.flatMap((rooms) => {
        const games = whole(runs, level, `${rooms} rooms`)
        if (games.length === 0) return []
        const firsts = games.map(
          (game) => game.find(({ owed }) => owed > 0)?.day,
        )
        const cells = [...DAYS.keys(), undefined].map((day) =>
          share(firsts.filter((each) => each === day).length, games.length),
        )
        return [[level, String(rooms), `${games.length} games`, ...cells]]
      }),
    ),
  )

const dayTable = (runs: readonly Run[]) =>
  table(
    [
      ...["Player", "Day", "Games", "Paid", "At full price", "Lost to stars"],
      ...["Stars", "Rooms slept in", "Turned away", "Gave up", "Rooms undone"],
      ...["Mud left", "Seconds with nothing to do", "Pots of coffee"],
    ],
    forLevels(runs, (level) => {
      const games = whole(runs, level, `${FEWEST} rooms`)
      return DAYS.flatMap((name, day) => {
        const all = byDay(games, day)
        if (all.length === 0) return []
        const of = (value: (evening: Evening) => number) => mean(all.map(value))
        const [taken, full] = [of((each) => each.taken), of((e) => e.fullPrice)]
        const stars = all.flatMap((each) => each.stars)
        return [
          [
            ...[level, name, `${all.length} games`, round(taken), round(full)],
            share(full - taken, full),
            stars.length > 0 ? mean(stars).toFixed(1) : "-",
            of((each) => each.slept).toFixed(1),
            of((each) => each.turnedAway).toFixed(1),
            of((each) => each.gaveUp).toFixed(1),
            of((each) => each.undone).toFixed(1),
            of((each) => each.mud).toFixed(1),
            round(of((each) => each.idle)),
            of((each) => each.pots).toFixed(1),
          ],
        ]
      })
    }),
  )

/** What a day after Saturday is like with more rooms, or with more help. */
const roomsTable = (runs: readonly Run[]) =>
  table(
    [
      ...["Player", "Rooms", "Games", "Slept in", "Paid a day"],
      ...["At full price", "Stars", "Gave up", "Turned away", "Rooms undone"],
      "Seconds with nothing to do",
    ],
    forLevels(runs, (level) =>
      [
        ...ROOMS.map((rooms) => `${rooms} rooms`),
        `${MOST} rooms, fullDays`,
        `${MOST} rooms, everything`,
      ].flatMap((variant) => {
        const games = runsOf(runs, level, variant)
        if (games.length === 0) return []
        const all = games.flatMap(({ evenings }) => evenings.slice(1))
        const of = (value: (evening: Evening) => number) => mean(all.map(value))
        const stars = all.flatMap((each) => each.stars)
        return [
          [
            ...[level, variant, `${games.length} games`],
            of((each) => each.slept).toFixed(1),
            round(of((each) => each.taken)),
            round(of((each) => each.fullPrice)),
            stars.length > 0 ? mean(stars).toFixed(1) : "-",
            of((each) => each.gaveUp).toFixed(1),
            of((each) => each.turnedAway).toFixed(1),
            of((each) => each.undone).toFixed(1),
            round(of((each) => each.idle)),
          ],
        ]
      }),
    ),
  )

const reasonTable = (runs: readonly Run[]) => {
  const levels = LEVEL_IDS.filter((level) =>
    runs.some((run) => run.level === level),
  )
  const stays = levels.map((level) =>
    runsOf(runs, level, `${FEWEST} rooms`)
      .flatMap(({ evenings }) => evenings)
      .filter(({ day }) => day > 1),
  )
  const all = [...new Set(stays.flat().flatMap(({ reasons }) => reasons))]
  const stars: Readonly<Record<string, number>> = CONFIG.stars
  const shareOf = (reason: string, evenings: readonly Evening[]) => {
    const told = evenings.flatMap(({ reasons }) => reasons)
    const guests = evenings.flatMap((evening) => evening.stars).length
    return guests === 0
      ? 0
      : told.filter((each) => each === reason).length / guests
  }
  const sum = (reason: string) =>
    stays.reduce((total, each) => total + shareOf(reason, each), 0)
  return table(
    [
      "Reason",
      "Stars",
      ...levels.map((level, i) => {
        const guests = stays[i].flatMap((evening) => evening.stars).length
        return `${level} (${guests} stays)`
      }),
    ],
    all
      .toSorted((one, other) => sum(other) - sum(one))
      .map((reason) => [
        reason,
        stars[reason] === undefined ? "" : signed(stars[reason]),
        ...stays.map((each) => share(shareOf(reason, each), 1)),
      ]),
  )
}

/** From how many evenings after Saturday's a gift has had the time to earn. */
const EARNING_DAYS = DAYS.length - 2

const worthTable = (runs: readonly Run[]) => {
  const daysBack = (price: number, perDay: number, found: Compared) => {
    const days = earnsBack(price, perDay)
    if (days === null) return "never"
    return `${days < 100 ? days.toFixed(1) : "over 100"}${isTold(found) ? "" : " (?)"}`
  }
  const row = (
    ...[level, what, rooms, variant, other, price, perDay]: readonly [
      ...[LevelId, string, string, string, string],
      ...[number, number],
    ]
  ) => {
    const found = compare(runs, level, variant, other)
    if (found.count === 0) return []
    const cash = compare(runs, level, variant, other, lastNetOf)
    const time = compare(runs, level, variant, other, idleOf)
    const each = found.mean / EARNING_DAYS
    return [
      [
        ...[level, what, rooms, `${found.count} games`],
        perDay > 0 ? `${perDay} a day` : price > 0 ? String(price) : "-",
        ...[difference(cash), difference(found), signed(each)],
        difference(time),
        `${found.better} of ${found.count}`,
        perDay > 0
          ? found.mean > 0
            ? `yes${isTold(found) ? "" : " (?)"}`
            : `no${isTold(found) ? "" : " (?)"}`
          : price > 0
            ? daysBack(price, each, found)
            : "-",
      ],
    ]
  }
  return table(
    [
      ...["Player", "Given", "Rooms", "Games", "Price", "Cash by Wednesday"],
      ...["With nights still to be paid", "A day"],
      ...["Seconds a day with nothing to do", "Money better in"],
      "Days until it is back, or worth its pay",
    ],
    forLevels(runs, (level) => [
      ...ROOMS.slice(1).flatMap((rooms, i) =>
        row(
          ...([level, `repair ${i + 1}`, `${rooms - 1} to ${rooms}`] as const),
          ...([`${rooms} rooms`, `${rooms - 1} rooms`] as const),
          ...([CONFIG.repair.prices[i] ?? 0, 0] as const),
        ),
      ),
      ...[FEWEST, MOST].flatMap((rooms) => {
        const of = (what: string, price = 0, perDay = 0) =>
          row(
            ...([
              level,
              what,
              String(rooms),
              `${rooms} rooms, ${what}`,
            ] as const),
            ...([`${rooms} rooms`, price, perDay] as const),
          )
        return [
          ...THINGS.flatMap(({ id, price, perDay }) => of(id, price, perDay)),
          ...of("fullDays and coffeeBreaks"),
          ...of("everything"),
          ...of("mended"),
        ]
      }),
    ]),
  )
}

const shoppingTable = (runs: readonly Run[], money?: number) =>
  table(
    [
      ...["Player", "Buys, in this order", "Games", "Bought by Wednesday"],
      ...["Money on Wednesday", "Against buying nothing"],
    ],
    forLevels(runs, (level) =>
      SHOPPING.flatMap((buys) => {
        const id = shoppingId(buys, money)
        const games = runsOf(runs, level, id)
        if (games.length === 0) return []
        const nothing = `${FEWEST} rooms`
        // What was there on Saturday already is no gain of what was bought with it.
        const more = games.map(({ seed, evenings }) => {
          const without = runsOf(runs, level, nothing).find(
            (each) => each.seed === seed,
          )
          return without === undefined
            ? undefined
            : evenings[0].money - without.evenings[0].money
        })
        const gains = games.flatMap(({ seed, evenings }, i) => {
          const without = runsOf(runs, level, nothing).find(
            (each) => each.seed === seed,
          )
          return without && more[i] !== undefined
            ? [
                worthOf(evenings.at(-1)!) -
                  worthOf(without.evenings.at(-1)!) -
                  more[i],
              ]
            : []
        })
        const found = {
          ...statsOf(gains),
          better: gains.filter((each) => each > 0).length,
        }
        const count = (buy: Buy, i: number) => {
          const nth = buys.slice(0, i + 1).filter((each) => each === buy).length
          const had = games.flatMap(({ evenings }) => {
            const days = evenings.flatMap(({ day, bought }) =>
              bought.filter((each) => each === buy).map(() => day),
            )
            return days[nth - 1] ?? []
          })
          const day = had.toSorted((a, b) => a - b)[Math.floor(had.length / 2)]
          const when = day === undefined ? "" : `, ${DAYS[day]}`
          return `${buy} ${share(had.length, games.length)}${when}`
        }
        const ends = statsOf(
          games.map(({ evenings }) => netOf(evenings.at(-1)!)),
        )
        return [
          [
            ...[level, buys.join(", "), `${games.length} games`],
            buys.map(count).join("; "),
            `${round(ends.mean)} (${round(ends.least)} to ${round(ends.most)})`,
            gains.length > 0 ? difference(found) : "-",
          ],
        ]
      }),
    ),
  )

/** All tables, in Markdown. */
export const tablesOf = (runs: readonly Run[]): string =>
  [
    "### Money each evening\n\nWhat there is once the bill is paid, less what is still owed: the mean, and in brackets the worst and the best game. Nothing is bought. More than three rooms are given for nothing on Saturday evening.",
    moneyTable(runs),
    "### The first evening on which the bill can't be paid\n\nIn how many of the games it is that evening.",
    shortTable(runs),
    `### What a day brings\n\nWith ${FEWEST} rooms and nothing bought, the mean of a day.`,
    dayTable(runs),
    "### What more rooms bring\n\nThe mean of a day from Sunday to Wednesday.",
    roomsTable(runs),
    `### Why guests pay less\n\nHow many of those who checked out from Sunday to Wednesday told of each, with ${FEWEST} rooms and nothing bought.`,
    reasonTable(runs),
    "### What each thing is worth\n\nEach given for nothing on Saturday evening, against the same games without it. The bills for Sally's extras are in it. After ± is twice the standard error: with (?) it could be chance.",
    worthTable(runs),
    "### Bought with the inn's own money\n\nFrom Saturday evening on, one after the other, as soon as there is money for the next. With how many of the games had it by Wednesday, and the evening by which half of those had. The last column has nights still to be paid in it.",
    shoppingTable(runs),
    `### The same with ${PLANNED_MONEY} on Saturday evening\n\nAs much as the plan reckons with. What was put there for it is taken off again in the last column.`,
    shoppingTable(runs, PLANNED_MONEY),
  ].join("\n\n")
