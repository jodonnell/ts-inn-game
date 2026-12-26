import type { Does } from "./bot"
import type { Evening } from "./games"

/*
 * What the days were like, over many games with the same players: how much came up, how much
 * of it was done, what was left, and from when on it went downhill.
 */

type Games = readonly Readonly<{ evenings: readonly Evening[] }>[]

const DAYS = ["Fri", "Sat", "Sun", "Mon", "Tue", "Wed", "Thu"]
const sum = (all: readonly number[]) => all.reduce((a, b) => a + b, 0)
const mean = (all: readonly number[]) =>
  all.length === 0 ? 0 : sum(all) / all.length
const pad = (text: unknown, width = 8) => String(text).padStart(width)

const secondsOn = ({ spent }: Evening, isOne: (does: Does) => boolean) =>
  sum(
    spent.flatMap((each) =>
      (Object.entries(each) as [Does, number][])
        .filter(([does]) => isOne(does))
        .map(([, steps]) => steps),
    ),
  ) / 20
const shareOn = (evening: Evening, isOne: (does: Does) => boolean) =>
  (100 * secondsOn(evening, isOne)) /
  Math.max(
    1,
    secondsOn(evening, () => true),
  )

type Column = readonly [
  name: string,
  of: (each: Evening) => number,
  digits: 0 | 1,
]
const COLUMNS: readonly Column[] = [
  ["taken", ({ taken }) => taken, 0],
  ["new bill", ({ newBill }) => newBill, 0],
  ["owed", ({ owed }) => owed, 0],
  ["in hand", ({ kept }) => kept, 0],
  ["calls", ({ tally }) => tally.rings, 1],
  ["missed", ({ tally }) => tally.missed, 1],
  ["wishes", ({ tally }) => tally.wishes, 1],
  ["late", ({ tally }) => tally.late, 1],
  ["wait s", ({ tally }) => tally.wishWaits / Math.max(1, tally.wishes), 0],
  ["came", ({ tally }) => tally.came, 1],
  ["gave up", ({ tally }) => tally.gaveUp, 1],
  ["desk s", ({ tally }) => tally.deskWaits / Math.max(1, tally.came), 0],
  ["idle %", (each) => shareOn(each, (does) => does === "idle"), 0],
  [
    "event %",
    (each) => shareOn(each, (does) => does === "event" || does === "trouble"),
    0,
  ],
  [
    "three %",
    ({ tally }) => (100 * sum(tally.pressing.slice(3))) / Math.max(1, tally.up),
    0,
  ],
]
const LEFT: readonly Column[] = (
  [
    ["wishes", "wishes"],
    ["lived in", "livedIn"],
    ["free", "free"],
    ["mud", "mud"],
    ["webs", "webs"],
    ["boards", "boards"],
    ["luggage", "luggage"],
  ] as const
).map(([name, of]) => [name, ({ tally }) => tally.left[of], 1])

const table = (games: Games, columns: readonly Column[], from: number) => {
  const last = games[0].evenings.length
  console.log(
    pad("", 7) + columns.map(([name]) => pad(name)).join("") + pad("stars"),
  )
  for (let day = from; day < last; day += 1) {
    const all = games.map(({ evenings }) => evenings[day])
    const cells = columns.map(([, of, digits]) =>
      pad(mean(all.map(of)).toFixed(digits)),
    )
    const stars = all.flatMap(({ stays }) => stays.map(({ stars }) => stars))
    console.log(
      `${pad(day, 3)} ${DAYS[day % 7]}` +
        cells.join("") +
        pad(mean(stars).toFixed(1)),
    )
  }
}

/**
 * The first evening on which the bill couldn't be paid, and the first from which on it never
 * was again. It is null for a game in which that never came.
 */
export const tippingOf = (evenings: readonly Evening[]) => {
  const isShort = evenings.map(({ owed }) => owed > 0)
  const first = isShort.indexOf(true)
  const lastPaid = isShort.lastIndexOf(false)
  return {
    first: first < 0 ? null : first,
    forGood: lastPaid === evenings.length - 1 ? null : lastPaid + 1,
  }
}

const middle = (days: readonly (number | null)[]) => {
  const all = days.map((day) => day ?? Infinity).toSorted((a, b) => a - b)
  const half = all[Math.floor((all.length - 1) / 2)]
  return Number.isFinite(half) ? `day ${half}` : "never"
}

export const printDays = (games: Games, from = 1) => {
  console.log("\nA day, by game. Waits are in seconds for each wish or guest.")
  table(games, COLUMNS, from)
  console.log("\nLeft as they went to bed")
  table(games, LEFT, from)

  const stays = games.flatMap(({ evenings }) =>
    evenings.filter(({ day }) => day >= from).flatMap(({ stays }) => stays),
  )
  const shareOf = (isSo: (stay: (typeof stays)[number]) => boolean) =>
    `${((100 * stays.filter(isSo).length) / Math.max(1, stays.length)).toFixed(0)}%`
  console.log(
    `\n${stays.length} stays, ${mean(stays.map(({ stars }) => stars)).toFixed(2)} stars: ` +
      [1, 2, 3, 4, 5]
        .map((n) => `${n}: ${shareOf(({ stars }) => stars === n)}`)
        .join(", "),
  )
  const reasons = [...new Set(stays.flatMap(({ reasons }) => reasons))]
    .map(
      (id) => [id, stays.filter((s) => s.reasons.includes(id)).length] as const,
    )
    .toSorted(([, one], [, other]) => other - one)
  console.log(
    "What they told: " +
      reasons
        .slice(0, 24)
        .map(([id, n]) => `${id} ${((100 * n) / stays.length).toFixed(0)}%`)
        .join(", "),
  )
  const tips = games.map(({ evenings }) => tippingOf(evenings))
  const isEven = games.filter(({ evenings }) => evenings.at(-1)!.owed === 0)
  console.log(
    `The bill first couldn't be paid: ${middle(tips.map(({ first }) => first))}. ` +
      `Never again from: ${middle(tips.map(({ forGood }) => forGood))}. ` +
      `Nothing owed in the end: ${isEven.length} of ${games.length}. ` +
      `Owed in the end: ${mean(games.map(({ evenings }) => evenings.at(-1)!.owed)).toFixed(0)}`,
  )
  const all = games.flatMap(({ evenings }) =>
    evenings.filter(({ day }) => day >= from),
  )
  const kinds = [
    ...new Set(
      all.flatMap(({ spent }) => spent.flatMap((e) => Object.keys(e))),
    ),
  ] as Does[]
  console.log(
    "Seconds a day, by all of them: " +
      kinds
        .map(
          (kind) =>
            [
              kind,
              mean(all.map((e) => secondsOn(e, (does) => does === kind))),
            ] as const,
        )
        .toSorted(([, one], [, other]) => other - one)
        .map(([kind, seconds]) => `${kind} ${seconds.toFixed(0)}`)
        .join(", "),
  )
  const hours = Array.from({ length: 24 }, (_, hour) => {
    const counts = all.flatMap(({ tally }) => tally.byHour[hour] ?? [])
    return counts.length > 0 ? `${hour}h ${mean(counts).toFixed(1)}` : ""
  })
  console.log(
    `What can't wait, by the hour: ${hours.filter(Boolean).join(", ")}`,
  )
}
