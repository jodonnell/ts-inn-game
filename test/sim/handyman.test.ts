import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { isInDoorway } from "@/src/sim/doors"
import { suiteOf } from "@/src/sim/housework"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { isStuckIn } from "@/src/sim/walking"
import { middleOf, roomAt } from "@/src/sim/world"
import { frozenTick } from "./frozen"
import {
  choresOf,
  isLyleHere,
  LYLES_DAY as day,
  lyleIn,
  minuteOf,
  morning,
  playDay,
} from "./lylesDay"
import { DAY, HOUR } from "./saturday"

const { comes, goes, speed, quickness } = CONFIG.handyman
const LATER = { backAt: 9 * DAY }

const states = playDay(morning())
const there = states.filter(isLyleHere)

describe("Lyle's day", () => {
  it("goes from the morning to the afternoon", () => {
    const [first, last] = [there[0], there.at(-1)!]
    expect(minuteOf(first)).toBeGreaterThanOrEqual(comes.from)
    expect(minuteOf(first)).toBeLessThan(comes.to + 1)
    expect(minuteOf(last)).toBeLessThan(goes.to + 30)
    expect(isLyleHere(states.at(-1)!)).toBe(false)
  })

  it.each([
    ["nobody has hired him", undefined],
    ["he was let go before he came", []],
    ["he is hired for the next day", [day + 1]],
    ["he is let go again", [day - 1, day]],
  ])("isn't one if %s", (_, hired) => {
    const handyman = hired && { hired, random: 1, day: day - 1 }
    const { handyman: __, ...others } = morning()
    void __
    const start = { ...others, ...(handyman && { handyman }) }
    expect(playDay(start, comes.to + 10).some(isLyleHere)).toBe(false)
  })

  it("begins and ends at the end of the street", () => {
    for (const state of [there[0], there.at(-1)!]) {
      const { x, y } = lyleIn(state).place
      expect(Math.abs(x - world.wayOut!.x)).toBeLessThanOrEqual(speed)
      expect(Math.abs(y - world.wayOut!.y)).toBeLessThanOrEqual(speed)
    }
  })

  it("has only states that others take, and writes to none", () => {
    for (const state of states) expect(stateOf(state, world)).toBe(state)
    const works = there.find((state) => lyleIn(state).busy?.steps)!
    expect(frozenTick(world, works, {}).handyman).toEqual(
      tick(world, works, {}).handyman,
    )
  })

  it("has him in no wall, and no door shut on him", () => {
    for (const state of there)
      expect(isStuckIn(world, state.doors, lyleIn(state).place, CONFIG)).toBe(
        false,
      )
    const hall = world.rooms.lobby.doors.find(
      ({ to }) => to.room === "hallway",
    )!
    const here = { place: middleOf(hall.doorway!) }
    const [some] = there
    const inIt = { ...some, handyman: { ...some.handyman!, here } }
    expect(isInDoorway(hall, inIt, CONFIG)).toBe(true)
  })

  it("leaves every door shut that he found so", () => {
    expect(Object.values(states.at(-1)!.doors)).not.toContain(true)
  })

  it("draws nothing that anything else goes by", () => {
    const { handyman: _, ...others } = morning()
    void _
    const alone = playDay(others).at(-1)!
    const last = states.at(-1)!
    expect(last.random).toBe(alone.random)
    expect(last.maid.random).toBe(alone.maid.random)
  })
})

describe("Lyle's work", () => {
  it("is in no kitchen that is shut, but in an open one", () => {
    const kitchen = [world.kitchen!]
    const all = choresOf(morning())
    const inKitchen = choresOf(morning(), kitchen).map(({ id }) => id)
    expect(inKitchen).not.toEqual([])
    const others = all.filter(({ id }) => !inKitchen.includes(id))
    const doneIn = (type: "web" | "board", how: unknown) =>
      Object.fromEntries(
        others.filter((job) => job.type === type).map(({ id }) => [id, how]),
      )
    const rest = {
      webs: doneIn("web", LATER) as GameState["webs"],
      boards: doneIn("board", "mended") as GameState["boards"],
    }
    const leftAfter = (change: Partial<GameState>) =>
      choresOf(playDay(morning({ ...rest, ...change })).at(-1)!, kitchen)
    expect(leftAfter({})).toHaveLength(inKitchen.length)
    const open = { innOwns: ["kitchen"], kitchen: { opensOn: 1 } } as const
    expect(leftAfter(open)).toEqual([])
  })

  it("is every cobweb and broken board of the inn, once there is time", () => {
    expect(choresOf(states[0]).length).toBeGreaterThan(50)
    // On as many days as it takes, with nothing coming back
    let state = states.at(-1)!
    for (let i = 0; i < 3 && choresOf(state).length > 0; i += 1)
      state = playDay(morning({ webs: state.webs, boards: state.boards })).at(
        -1,
      )!
    expect(choresOf(state)).toEqual([])
  })

  it("lasts as long as that of a player: boards for good, cobwebs for a while", () => {
    const { from, to } = CONFIG.cobweb.comesBack
    const { webs, boards } = states.at(-1)!
    const back = Object.values(webs).map((web) => {
      if (!("backAt" in web)) throw new Error("It is only begun")
      return web.backAt
    })
    expect(back.length).toBeGreaterThan(10)
    for (const at of back) {
      expect(at).toBeGreaterThan(day * DAY + from)
      expect(at).toBeLessThan((day + 1) * DAY + to)
    }
    expect(new Set(back).size).toBeGreaterThan(5)
    const mended = Object.values(boards)
    expect(mended.length).toBeGreaterThan(10)
    expect(new Set(mended)).toEqual(new Set(["mended"]))
  })

  it("takes him half as long as a player, in the same room", () => {
    expect(quickness).toBe(2)
    const took = new Map<string, number>()
    for (const state of there) {
      const { busy, place } = lyleIn(state)
      if (!busy || busy.steps === 0) continue
      took.set(busy.id, Math.max(took.get(busy.id) ?? 0, busy.steps))
      const job = choresOf(state).find(({ id }) => id === busy.id)!
      expect(roomAt(world, place)).toBe(roomAt(world, middleOf(job)))
    }
    expect(took.size).toBeGreaterThan(20)
    for (const [id, steps] of took) {
      const { workSteps } = id.startsWith("web") ? CONFIG.cobweb : CONFIG.board
      // The step that ends it isn't seen.
      expect(steps + 1).toBe(Math.ceil(workSteps / quickness))
    }
  })

  it("is nothing else that there is to do", () => {
    const [bed] = world.rooms["room-1"].fixtures
    const { x, y } = middleOf(world.rooms.hallway.floors[0])
    const mud = [{ ...CONFIG.mudPatch, id: "mud", x, y, work: 0 }]
    const { fixtures, maid, ...start } = morning({ mud })
    const dirty: GameState = {
      ...{
        ...start,
        fixtures: { ...fixtures, [bed.id]: { done: false, work: 0 } },
      },
      // As if Sally had been there already
      maid: { ...maid, day },
    }
    const last = playDay(dirty).at(-1)!
    expect(isLyleHere(last)).toBe(false)
    expect(Object.keys(last.boards).length).toBeGreaterThan(0)
    expect(last.mud).toEqual(mud)
    expect(last.fixtures).toEqual(dirty.fixtures)
  })

  it("goes on elsewhere if a player was faster, and isn't begun where one is at it", () => {
    const begins = there.find((state) => lyleIn(state).busy)!
    const { id } = lyleIn(begins).busy!
    const isWeb = id.startsWith("web")
    const withIt = (
      web: GameState["webs"][string],
      board: "mended" | { work: number },
    ) =>
      isWeb
        ? { webs: { ...begins.webs, [id]: web } }
        : { boards: { ...begins.boards, [id]: board } }
    const done = { ...begins, ...withIt(LATER, "mended") }
    expect(lyleIn(tick(world, done, {})).busy?.id).not.toBe(id)
    const { busy: _, ...idle } = lyleIn(begins)
    void _
    const begun: GameState = {
      ...{ ...begins, ...withIt({ work: 9 }, { work: 9 }) },
      handyman: { ...begins.handyman!, here: idle },
    }
    const other = lyleIn(tick(world, begun, {})).busy?.id
    expect(other).toBeDefined()
    expect(other).not.toBe(id)
  })

  it("sends him home early once there is none left", () => {
    const all = choresOf(states[0])
    const [first, ...others] = all.filter(({ type }) => type === "board")
    const webs = all.filter(({ type }) => type === "web")
    const little = playDay(
      morning({
        webs: Object.fromEntries(webs.map(({ id }) => [id, LATER])),
        boards: Object.fromEntries(others.map(({ id }) => [id, "mended"])),
      }),
      14 * HOUR,
    )
    const last = little.findLast(isLyleHere)!
    expect(last.boards[first.id]).toBe("mended")
    expect(minuteOf(last)).toBeLessThan(goes.from)
    expect(isLyleHere(little.at(-1)!)).toBe(false)
  })
})

describe("Lyle and the rooms of guests", () => {
  const guest = createGame(world, { seed: 1, players: [] }).guests.find(
    ({ room }) => room !== null,
  )!
  const own = guest.room!
  const suite = [own, world.guestRooms[own].bathroom!]
  const isInTheirs = (state: GameState) =>
    suiteOf(world, roomAt(world, lyleIn(state).place)) === own
  /** The same with that guest there all the time, whatever they would do. */
  const goOn = (start: GameState, steps: number) => {
    const states = [start]
    while (states.length <= steps)
      states.push(tick(world, { ...states.at(-1)!, guests: [guest] }, {}))
    return states
  }

  it("goes in while nobody is there", () => {
    expect(there.some(isInTheirs)).toBe(true)
    expect(choresOf(states.at(-1)!, suite).length).toBeLessThan(
      choresOf(states[0], suite).length,
    )
  })

  it("goes out again as its guest comes back, and does no more in there", () => {
    const inside = there.find(
      (state) => isInTheirs(state) && lyleIn(state).busy?.steps,
    )!
    const before = choresOf(inside, suite).length
    const last = goOn(inside, 500).at(-1)!
    expect(isInTheirs(last)).toBe(false)
    expect(choresOf(last, suite)).toHaveLength(before)
  })

  it("waits out front if there is only work around guests, and goes home in the end", () => {
    const start = morning()
    const others = choresOf(start).filter(
      ({ id }) => !choresOf(start, suite).some((each) => each.id === id),
    )
    const [webs, boards] = (["web", "board"] as const).map((type) =>
      others.filter((each) => each.type === type).map(({ id }) => id),
    )
    const only = morning({
      webs: Object.fromEntries(webs.map((id) => [id, LATER])),
      boards: Object.fromEntries(boards.map((id) => [id, "mended"])),
      guests: [guest],
    })
    const steps = stepsIn(13 * HOUR + goes.from - 12 * HOUR, CONFIG)
    const all = goOn(only, steps)
    const noon = all.find((state) => minuteOf(state) >= 12 * HOUR)!
    const { place, busy } = lyleIn(noon)
    expect(busy).toBeUndefined()
    expect(roomAt(world, place)).toBe(roomAt(world, world.wayOut!))
    // Not right where Sally smokes
    expect(place).not.toEqual(world.smokingSpot)
    expect(isLyleHere(all.at(-1)!)).toBe(false)
    expect(choresOf(all.at(-1)!, suite)).toEqual(choresOf(start, suite))
  })

  it("does nothing in a closed one", () => {
    const [closed] = Object.keys(world.guestRooms).filter(
      (room) => world.guestRooms[room].closesOn !== undefined,
    )
    const start = morning({ closedRooms: [closed] })
    const all = playDay(start)
    expect(choresOf(all.at(-1)!, [closed])).toEqual(choresOf(start, [closed]))
    for (const state of all.filter(isLyleHere)) {
      expect(roomAt(world, lyleIn(state).place)).not.toBe(closed)
      expect(stateOf(state, world)).toBe(state)
    }
  })
})
