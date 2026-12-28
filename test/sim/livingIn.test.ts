import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG, type Config } from "@/src/sim/config"
import { workerOf } from "@/src/sim/cleaners"
import { cleanersIn, CHEF, LYLE } from "@/src/sim/hiring"
import { taskOf, SALLY } from "@/src/sim/housework"
import { carriedBy } from "@/src/sim/litter"
import type { AtInn, LivingIn } from "@/src/sim/livingIn"
import { isChore, jobsIn } from "@/src/sim/jobs"
import { isClosed } from "@/src/sim/openRooms"
import { innWorld as world } from "@/src/sim/rooms"
import { wagesOf } from "@/src/sim/money"
import { seatWith } from "@/src/sim/seats"
import { waresFor } from "@/src/sim/shop"
import type { GameState, Maid } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { GRUMBLES, grumble } from "@/src/sim/grumbling"
import { grow, worldOf } from "@/src/sim/wings"
import { middleOf, isInStreet, roomAt, suiteOf } from "@/src/sim/world"
import { isFullyClean } from "@/src/sim/faults"
import { at, DAY, HOUR, minutesOf, QUIET_DAYS } from "./saturday"
import { DAY_OPENED, grownInn, innWithWing, wing } from "./grownInn"
import { emptyInn, withMess } from "./sallysDay"

/* Who works at the inn and lives there, rather than being hired: the inn is told of them for each step. */

const livingIn = (...residentStaff: Config["residentStaff"]): Config => ({
  ...QUIET_DAYS,
  residentStaff,
})
const day = CONFIG.maid.firstDay
const start = day * DAY + 9 * HOUR
const { beside } = seatWith(world, world.seats[0].id)!
const works: AtInn = { place: beside, until: start + 8 * HOUR }

/** So many steps, in each of which the inn is told this of them, or that they don't work. */
const play = (
  state: GameState & LivingIn,
  who: string,
  steps: number,
  config: Config,
  told: (now: GameState) => AtInn | undefined = () => works,
): readonly GameState[] => {
  const all: GameState[] = [state]
  for (let i = 0; i < steps; i += 1) {
    const at = told(all.at(-1)!)
    const { atInn: _, ...next } = tick(
      ...([
        world,
        { ...all.at(-1)!, ...(at && { atInn: { [who]: at } }) },
      ] as const),
      ...([{}, config] as const),
    ) as GameState & LivingIn
    void _
    all.push(next)
  }
  return all
}

/** All of a kind that is left to do in rooms that are open, by their ids. */
const choresIn = (state: GameState, type: "web" | "board") =>
  Object.keys(world.rooms)
    .filter((room) => !isClosed(world, state, room))
    .flatMap((room) => jobsIn(world, state, room, CONFIG))
    .filter((job) => isChore(job) && job.type === type)
    .map(({ id }) => id)

describe("Sally, who lives in", () => {
  const config = livingIn(SALLY)
  const inn = withMess(emptyInn(day, 9 * HOUR), ["room-2"])
  const until = (isSo: (state: GameState) => boolean) => {
    let now: GameState = inn
    for (let i = 0; i < 6000 && !isSo(now); i += 1)
      now = play(now, SALLY, 1, config).at(-1)!
    expect(isSo(now)).toBe(true)
    return now
  }

  it("never comes in from the street, whatever the hour", () => {
    const all = play(inn, SALLY, 2500, config, () => undefined)
    expect(minutesOf(all.at(-1)!)).toBeGreaterThan(
      day * DAY + CONFIG.maid.comes.to,
    )
    expect(all.some(({ maid }) => maid.here)).toBe(false)
  })

  it("begins from where she is, and makes up a room as ever", () => {
    const [, first] = play(inn, SALLY, 1, config)
    expect(first.maid.here!.place).toEqual(beside)
    const done = until((state) => isFullyClean(world, state, "room-2"))
    expect(stateOf(done, world)).toBe(done)
  })

  it("stops at once where she is as she can't work any more, and puts down what she has", () => {
    const held = until((state) => carriedBy(state, SALLY) !== undefined)
    const all = play(held, SALLY, 60, config, () => undefined)
    expect(all.at(-1)!.maid.here).toBeUndefined()
    expect(carriedBy(all.at(-1)!, SALLY)).toBeUndefined()
    for (const state of all) expect(stateOf(state, world)).toBe(state)
    expect(
      all.some(({ maid }) => maid.here && isInStreet(world, maid.here.place)),
    ).toBe(false)
  })

  it("finishes the room she is on once her time is over, and is off from there", () => {
    const busy = until(
      ({ maid }) =>
        maid.here?.room !== undefined && carriedBy(inn, SALLY) === undefined,
    )
    const over = { ...works, until: Math.floor(minutesOf(busy)) }
    const all = play(busy, SALLY, 6000, config, () => over)
    const last = all.at(-1)!
    expect(last.maid.here).toBeUndefined()
    expect(isFullyClean(world, last, "room-2")).toBe(true)
    const there = all.findLast(({ maid }) => maid.here)!
    expect(isInStreet(world, there.maid.here!.place)).toBe(false)
  })

  it("doesn't speak of going home while she still finishes something after her time", () => {
    const late = at(inn, day * DAY + 20 * HOUR)
    const here = { place: beside, since: late.step }
    const maid = { ...late.maid, here, shift: { from: 0, until: 0 } }
    const said = (config: Config) =>
      Array.from({ length: 12 }, (_, i) =>
        grumble({ ...late, maid, step: late.step + i }, maid as Maid, config),
      ).map(({ here }) => here!.says!.line)
    const leaves: readonly string[] = GRUMBLES.leaving
    expect(said(CONFIG).some((line) => leaves.includes(line))).toBe(true)
    expect(said(config).some((line) => leaves.includes(line))).toBe(false)
  })

  it("stands still for as long as somebody talks to her", () => {
    const busy = until(({ maid }) => maid.here?.room !== undefined)
    const all = play(busy, SALLY, 40, config, () => ({ ...works, waits: true }))
    expect(all.at(-1)!.maid.here).toEqual(busy.maid.here)
  })
})

describe("Lyle, who lives in", () => {
  const config = livingIn(LYLE)
  const inn = emptyInn(day, 9 * HOUR)
  const done: GameState = {
    ...inn,
    webs: Object.fromEntries(
      choresIn(inn, "web").map((id) => [id, { backAt: 99 * DAY }]),
    ),
    boards: Object.fromEntries(
      choresIn(inn, "board").map((id) => [id, "mended"] as const),
    ),
  }
  const hereIn = ({ handyman }: GameState) => handyman?.here

  it("begins from where he is, without having been hired, and sees to a chore", () => {
    const [, first, ...others] = play(inn, LYLE, 1500, config)
    expect(hereIn(first)!.place).toEqual(beside)
    const left = (state: GameState) => choresIn(state, "web").length
    expect(left(others.at(-1)!)).toBeLessThan(left(inn))
    expect(stateOf(others.at(-1)!, world)).toBe(others.at(-1)!)
  })

  it("isn't at work with nothing to do, nor for who doesn't tell of him", () => {
    expect(play(done, LYLE, 40, config).some(hereIn)).toBe(false)
    const none = play(inn, LYLE, 40, config, () => undefined)
    expect(none.some(hereIn)).toBe(false)
  })

  it("is off from where he stands once he can't work, or his time is over", () => {
    const busy = play(inn, LYLE, 300, config).at(-1)!
    expect(hereIn(busy)).toBeDefined()
    const over = { ...works, until: Math.floor(minutesOf(busy)) }
    for (const told of [() => undefined, () => over]) {
      const all = play(busy, LYLE, 100, config, told)
      expect(hereIn(all.at(-1)!)).toBeUndefined()
      const last = all.findLast(hereIn)!
      expect(isInStreet(world, hereIn(last)!.place)).toBe(false)
    }
  })

  it("stands still for as long as somebody talks to him", () => {
    const busy = play(inn, LYLE, 300, config).at(-1)!
    const all = play(busy, LYLE, 40, config, () => ({ ...works, waits: true }))
    expect(hereIn(all.at(-1)!)).toEqual(hereIn(busy))
  })
})

describe("who cleans a wing, and lives in", () => {
  const HER = cleanersIn(CONFIG).find((id) => id === wing.cleaner)!
  const config = livingIn(HER)
  const open = innWithWing(DAY_OPENED, DAY_OPENED)
  const morning = at(
    { ...open, maid: { ...open.maid, day: DAY_OPENED } },
    DAY_OPENED * DAY + 9 * HOUR,
  )
  const tells = { ...works, until: DAY_OPENED * DAY + 17 * HOUR }
  const hereIn = ({ cleaners }: GameState) => cleaners?.[HER]?.here

  it("begins from where she is, and gets to her wing", () => {
    const all = play(morning, HER, 1200, config, () => tells)
    expect(hereIn(all[1])!.place).toEqual(beside)
    const last = all.at(-1)!
    expect([wing.hallway, ...wing.guestRooms]).toContain(
      suiteOf(grownInn, roomAt(grownInn, hereIn(last)!.place)) ??
        roomAt(grownInn, hereIn(last)!.place),
    )
    expect(stateOf(last, world)).toBe(last)
  })

  it("has the rooms of every wing to do that is there, as nobody else lives in", () => {
    const all = Object.values(world.wings!).filter(({ cleaner }) => cleaner)
    expect(all.length).toBeGreaterThan(1)
    const rooms = (inn: typeof CONFIG) =>
      workerOf(world, HER, inn).wing!.guestRooms
    expect(rooms(config)).toEqual(all.flatMap(({ guestRooms }) => guestRooms))
    expect(rooms(CONFIG)).toEqual(wing.guestRooms)
  })

  it("mops the hallway of each of them", () => {
    const hallways = Object.values(world.wings!).map(({ hallway }) => hallway)
    const all = Object.keys(world.wings!)
    const wings = Object.fromEntries(
      all.map((name) => [name, { opensOn: DAY_OPENED }]),
    )
    const { state, world: inn } = grow(world, { ...morning, wings }, config)
    const mud = hallways.map((hallway, i) => {
      const { x, y } = middleOf(inn.rooms[hallway].floors[0])
      return { id: `mud-${i}`, x, y, width: 1600, height: 1600, work: 0 }
    })
    const task = (patch: (typeof mud)[number], inn: typeof config) =>
      taskOf(
        ...([worldOf(world, state), { ...state, mud: [patch] }] as const),
        ...([undefined, workerOf(world, HER, inn), inn] as const),
      )?.kind
    expect(mud.length).toBeGreaterThan(1)
    expect(mud.map((patch) => task(patch, config))).toEqual(
      mud.map(() => "mop"),
    )
    // Who is hired does only her own.
    expect(mud.map((patch) => task(patch, CONFIG) === "mop")).toEqual(
      hallways.map((hallway) => hallway === wing.hallway),
    )
  })

  it("has nothing to do before it is open", () => {
    const shut = play(emptyInn(day, 9 * HOUR), HER, 40, config)
    expect(shut.some(hereIn)).toBe(false)
  })

  it("is off from where she stands once she can't work, or her time is over", () => {
    const busy = play(morning, HER, 400, config, () => tells).at(-1)!
    const over = { ...tells, until: Math.floor(minutesOf(busy)) }
    for (const told of [() => undefined, () => over]) {
      const all = play(busy, HER, 3000, config, told)
      expect(hereIn(all.at(-1)!)).toBeUndefined()
      const last = all.findLast(hereIn)!
      expect(isInStreet(grownInn, hereIn(last)!.place)).toBe(false)
      expect(carriedBy(all.at(-1)!, HER)).toBeUndefined()
    }
  })
})

describe("what they cost", () => {
  const evening: GameState = {
    ...emptyInn(day, 20 * HOUR),
    kitchen: { opensOn: day },
  }
  const wings = Object.fromEntries(
    Object.keys(world.wings!).map((wing) => [wing, { opensOn: day }]),
  )
  const all = [SALLY, LYLE, CHEF, ...cleanersIn(CONFIG)] as const
  const forHire = (config: Config) =>
    waresFor(world, { ...evening, wings }, evening.players[0], config).flatMap(
      (ware) =>
        ware.kind === "hire"
          ? [ware.hand]
          : ware.kind === "extra"
            ? [SALLY]
            : [],
    )

  it("is nothing, and the shop has none of them, but all who are hired", () => {
    expect(new Set(forHire(CONFIG))).toEqual(new Set(all))
    for (const who of all) {
      const others = all.filter((each) => each !== who)
      expect(new Set(forHire(livingIn(who)))).toEqual(new Set(others))
    }
    expect(forHire(livingIn(...all))).toEqual([])
  })

  it("has Sally paid only if she is hired", () => {
    const { due } = wagesOf(evening, day, CONFIG)
    expect(due).toBe(CONFIG.maid.wage)
    expect(wagesOf(evening, day, livingIn(SALLY)).due).toBe(0)
  })
})
