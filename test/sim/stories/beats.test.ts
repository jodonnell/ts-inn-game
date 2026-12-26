import { describe, expect, it } from "vitest"
import {
  awaitedFrom,
  isStoryOver,
  pickBeat,
  timeOfBeat,
  type Beat,
  type Past,
} from "@/src/sim/stories/beats"

/** What these made-up stories go by: whether there is a room, and a cook. */
type Inn = Readonly<{ hasRoom: boolean; hasCook: boolean }>
type MadeUp = Beat<Inn, string, string>

const INN: Inn = { hasRoom: true, hasCook: true }
const RULES = { mostOpen: 3, waits: 7, inARow: 2 }
const comes = { from: 600, to: 660 }

/** A story whose beats follow each other, from a day on. */
const storyOf = (name: string, day: number, beats: number): MadeUp[] =>
  Array.from({ length: beats }, (_, i): MadeUp => {
    const about = { id: `${name}-${i + 1}`, story: name, comes }
    return i === 0
      ? { ...about, begins: () => day }
      : { ...about, after: { beat: `${name}-${i}`, days: 2 } }
  })
const past = (
  beat: string,
  day: number,
  did: readonly string[] = [],
): Past<string, string> => ({ beat, day, did, over: true })

const pick = (
  beats: readonly MadeUp[],
  day: number,
  before: readonly Past<string, string>[] = [],
  inn = INN,
) => pickBeat(beats, day, before, inn, RULES)?.id

/** The days from 0 on, each with the beat that came on it. */
const play = (beats: readonly MadeUp[], days: number) => {
  const all: Past<string, string>[] = []
  for (let day = 0; day < days; day += 1) {
    const beat = pick(beats, day, all)
    if (beat) all.push(past(beat, day))
  }
  return all
}

describe("the beats of a story", () => {
  it("are nobody's way while they wait for what may never come", () => {
    const only = ({ hasCook }: Inn) => hasCook
    const held = ["a", "b", "c"].map((name) =>
      storyOf(name, 0, 2).map((beat, i) =>
        i === 1 ? { ...beat, only } : beat,
      ),
    )
    const beats = [...held.flat(), ...storyOf("d", 0, 1)]
    const before = ["a-1", "b-1", "c-1"].map((beat) => past(beat, 4))
    expect(pick(beats, 5, before)).toBeUndefined()
    expect(pick(beats, 5, before, { ...INN, hasCook: false })).toBe("d-1")
  })

  const tale = storyOf("tale", 2, 3)

  it("begin on the first day on which the story may", () => {
    expect(pick(tale, 1)).toBeUndefined()
    expect(pick(tale, 2)).toBe("tale-1")
  })

  it("come one after another, each so many days after the one before", () => {
    expect(pick(tale, 5, [past("tale-1", 4)])).toBeUndefined()
    expect(pick(tale, 6, [past("tale-1", 4)])).toBe("tale-2")
  })

  it("don't go on while one is under way", () => {
    const { over: _, ...going } = past("tale-1", 4)
    void _
    expect(pick(tale, 9, [going])).toBeUndefined()
  })

  it("go by what was done in the one before", () => {
    const [first] = tale
    const forked: MadeUp[] = [
      first,
      ...["told", "lied"].map((did) => ({
        ...{ id: `tale-2-${did}`, story: "tale", comes },
        after: { beat: "tale-1", did, days: 2 },
      })),
    ]
    expect(pick(forked, 9, [past("tale-1", 4, ["lied"])])).toBe("tale-2-lied")
    expect(pick(forked, 9, [past("tale-1", 4, ["told"])])).toBe("tale-2-told")
    expect(pick(forked, 9, [past("tale-1", 4)])).toBeUndefined()
  })

  it("wait for what they need, but for no longer than a week", () => {
    const [first, ...rest] = tale
    const needy = [{ ...first, needs: ({ hasRoom }: Inn) => hasRoom }, ...rest]
    const full = { ...INN, hasRoom: false }
    expect(pick(needy, 2)).toBe("tale-1")
    expect(pick(needy, 8, [], full)).toBeUndefined()
    expect(pick(needy, 9, [], full)).toBe("tale-1")
  })

  it("wait for as long as it takes for what they can't go without", () => {
    const [first, ...rest] = tale
    const cooks = [{ ...first, only: ({ hasCook }: Inn) => hasCook }, ...rest]
    expect(pick(cooks, 90, [], { ...INN, hasCook: false })).toBeUndefined()
    expect(pick(cooks, 90)).toBe("tale-1")
  })

  it("tell since when each could have come", () => {
    const [first, second] = tale
    expect(awaitedFrom(first, [], INN)).toBe(2)
    expect(awaitedFrom(second, [], INN)).toBeNull()
    expect(awaitedFrom(second, [past("tale-1", 4)], INN)).toBe(6)
    expect(awaitedFrom(first, [past("tale-1", 4)], INN)).toBeNull()
  })

  it("are over once nothing can follow", () => {
    expect(isStoryOver(tale, "tale", [])).toBe(false)
    const two = [past("tale-1", 2), past("tale-2", 4)]
    expect(isStoryOver(tale, "tale", two)).toBe(false)
    expect(isStoryOver(tale, "tale", [...two, past("tale-3", 6)])).toBe(true)
  })

  it("come within their hours, at a time that nobody has to draw", () => {
    const times = Array.from({ length: 30 }, (_, day) =>
      timeOfBeat(tale[0], day),
    )
    for (const time of times) {
      expect(time).toBeGreaterThanOrEqual(comes.from)
      expect(time).toBeLessThan(comes.to)
    }
    expect(new Set(times).size).toBeGreaterThan(10)
  })
})

describe("several stories", () => {
  const four = [
    ...storyOf("one", 2, 4),
    ...storyOf("two", 3, 4),
    ...storyOf("three", 3, 4),
    ...storyOf("four", 3, 4),
  ]

  it("have the beat come that has waited longest", () => {
    // The third of the first has waited since day 6, the second of another since day 12.
    const before = [past("one-1", 2), past("one-2", 4), past("two-1", 10)]
    expect(pick(four, 12, before)).toBe("one-3")
    // Neither of the others has begun, and both could since day 3.
    expect(pick(four, 5, before.slice(0, 2))).toBe("two-1")
  })

  it("go on before another begins, however long that has waited", () => {
    const before = [past("one-1", 2), past("one-2", 4)]
    expect(pick(four, 9, before)).toBe("one-3")
  })

  it("go on once begun, though as many as may are open besides", () => {
    // Another end, which comes by itself, and not after a beat
    const end = { id: "one-end", story: "one", comes, begins: () => 6 }
    const open = ["two-1", "three-1", "four-1"].map((beat) => past(beat, 5))
    const [first] = four
    expect(pick([...four.slice(4), first, end], 6, [past("one-1", 1), ...open]))
      // Those of the others may come from day 7 on.
      .toBe("one-end")
  })

  it("leave every third day without a beat at least", () => {
    const days = new Set(play(four, 40).map(({ day }) => day))
    for (let day = 2; day < 40; day += 1)
      expect([day - 2, day - 1, day].every((each) => days.has(each))).toBe(
        false,
      )
  })

  it("have three open at most, and the next begin once one is over", () => {
    const all = play(four, 60)
    const dayOf = (beat: string) => all.find((each) => each.beat === beat)!.day
    const ends = ["one", "two", "three"].map((name) => dayOf(`${name}-4`))
    expect(dayOf("four-1")).toBeGreaterThan(Math.min(...ends))
    expect(all).toHaveLength(four.length)
  })
})
