import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { stepWebs } from "@/src/sim/cobwebs"
import { MINUTES_PER_DAY } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import type { Web } from "@/src/sim/disrepair"
import { NO_INPUT } from "@/src/shared/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { jobsIn } from "@/src/sim/jobs"
import { isInReach, isNear } from "@/src/sim/reach"
import type { GameState, Guest } from "@/src/sim/state"
import { roomAt, type Place } from "@/src/sim/world"
import { dusted } from "../dusted"
import { quietInn as world } from "../quietInn"
import { holdAt, innWith, NOW, run, spotsIn, start, workAt } from "./chores"
import { at } from "./saturday"

const { workSteps, comesBack } = CONFIG.cobweb
const { boards } = dusted(world)
const tidy = (places: Record<string, Place>, change: Partial<GameState> = {}) =>
  innWith(places, { boards, ...change })
/** Where holding E sweeps this one. */
const spotFor = (name: string, { id }: Web) =>
  spotsIn(name).find((place) => holdAt(tidy({ ann: place }))?.id === id)!

const ROOM = "hallway"
const web = world.rooms[ROOM].webs!.find(({ kind }) => kind === "along")!
const BY_WEB = spotFor(ROOM, web)
const ELSEWHERE = world.desk
const hangs = (state: GameState, { id }: Web = web) =>
  jobsIn(world, state, ROOM, CONFIG).some((job) => job.id === id)

describe("a cobweb", () => {
  it("is swept away by who holds E long enough, and no other is", () => {
    const from = tidy({ ann: BY_WEB })
    expect(holdAt(from)).toMatchObject({ id: web.id, type: "web" })
    expect(hangs(workAt(from, ["ann"], workSteps - 1))).toBe(true)
    const swept = workAt(from, ["ann"], workSteps)
    expect(hangs(swept)).toBe(false)
    expect(holdAt(swept)?.id).not.toBe(web.id)
    const others = world.rooms[ROOM].webs!.filter(({ id }) => id !== web.id)
    expect(others.every((other) => hangs(swept, other))).toBe(true)
  })

  it("is swept from further away than other things are used", () => {
    const far = spotsIn(ROOM).filter(
      (place) =>
        !isInReach(place, web, CONFIG) &&
        isNear(place, web, CONFIG.cobweb.reach),
    )
    const holds = far.map((place) => holdAt(tidy({ ann: place }))?.id)
    expect(holds).toContain(web.id)
  })

  it("takes two half as long, and is as it was once it is left", () => {
    const both = tidy({ ann: BY_WEB, bob: BY_WEB })
    const steps = Math.ceil(workSteps / 2)
    expect(hangs(workAt(both, ["ann", "bob"], steps - 1))).toBe(true)
    expect(hangs(workAt(both, ["ann", "bob"], steps))).toBe(false)
    const from = tidy({ ann: BY_WEB })
    const begun = workAt(from, ["ann"], 5)
    expect(begun.webs).toEqual({ [web.id]: { work: 5 } })
    expect(run(begun, 5, () => ({})).webs).toEqual({})
  })

  it.each(Object.keys(world.rooms).filter((name) => world.rooms[name].webs))(
    "can be swept, each one of them in %s",
    (name) => {
      const places = spotsIn(name)
      // Those before it are gone, as one can't be got at past another.
      const left = world.rooms[name].webs!.filter((each) => {
        const webs = Object.fromEntries(
          world.rooms[name]
            .webs!.filter(({ id }) => id !== each.id)
            .map(({ id }) => [id, { backAt: 2 * NOW }]),
        )
        const near = places.filter((place) => isInReach(place, each, CONFIG))
        return !near.some(
          (place) => holdAt(tidy({ ann: place }, { webs }))?.id === each.id,
        )
      })
      expect(left).toEqual([])
    },
  )
})

describe("a cobweb that was swept", () => {
  const swept = workAt(tidy({ ann: BY_WEB }), ["ann"], workSteps)
  const goneOf = (state: GameState) => {
    const gone = state.webs[web.id]
    if (!("backAt" in gone)) throw new Error("It isn't gone")
    return gone.backAt
  }
  const away = { ...swept, players: [{ id: "ann", place: ELSEWHERE }] }

  it("is back after a day or two, by chance", () => {
    expect(comesBack.from).toBeGreaterThanOrEqual(MINUTES_PER_DAY)
    expect(comesBack.to).toBeLessThanOrEqual(2 * MINUTES_PER_DAY)
    const waits = Array.from({ length: 30 }, (_, random) => {
      const from = { ...tidy({ ann: BY_WEB }), random }
      return goneOf(workAt(from, ["ann"], workSteps)) - NOW
    })
    expect(new Set(waits).size).toBeGreaterThan(20)
    for (const wait of waits) {
      expect(wait).toBeGreaterThanOrEqual(comesBack.from)
      expect(wait).toBeLessThanOrEqual(comesBack.to)
    }
  })

  it("is back after as long, whichever of two that go at once was begun first", () => {
    const [one, other] = world.rooms[ROOM].webs!
    const ids = [one.id, other.id]
    const sweptInOrder = (order: readonly string[]) => {
      const begun = order.map((id) => [id, { work: workSteps - 1 }] as const)
      const state = { ...tidy({}), webs: Object.fromEntries(begun) }
      const worked = ids.map((job) => ({ job, work: 1 }))
      return stepWebs(world, state, worked, NOW, CONFIG)
    }
    const swept = sweptInOrder(ids)
    expect(Object.keys(swept.webs)).toHaveLength(2)
    for (const web of Object.values(swept.webs))
      expect(web).toHaveProperty("backAt")
    expect(sweptInOrder(ids.toReversed())).toEqual(swept)
  })

  it("hangs there again from then on", () => {
    const before = run(at(away, goneOf(away) - 1), 1, () => ({}))
    expect(hangs(before)).toBe(false)
    const after = run(at(away, goneOf(away)), 1, () => ({}))
    expect(hangs(after)).toBe(true)
    expect(after.webs).toEqual({})
  })

  it("isn't back before the eyes of anybody in the room", () => {
    const watched = run(at(swept, goneOf(swept) + 60), 3, () => ({}))
    expect(roomAt(world, watched.players[0].place)).toBe(ROOM)
    expect(hangs(watched)).toBe(false)
    const left = { ...watched, players: away.players }
    expect(hangs(run(left, 1, () => ({})))).toBe(true)
  })

  it("is back in a room with only somebody whose window is gone", () => {
    const late = at(swept, goneOf(swept) + 60)
    const gone = run(late, 1, () => ({ ann: { ...NO_INPUT, away: "briefly" } }))
    expect(roomAt(world, gone.players[0].place)).toBe(ROOM)
    expect(hangs(gone)).toBe(true)
  })

  it("is so in a save, and so is one that is being swept", () => {
    const begun = workAt(tidy({ ann: BY_WEB }), ["ann"], 5)
    for (const state of [swept, begun]) {
      const read = readSave(writeSave(state), (data) => stateOf(data, world))
      expect(read.ok && read.state.webs).toEqual(state.webs)
    }
  })

  it("can only be one of the inn, and swept no more than there is to do", () => {
    const read = (webs: unknown) => stateOf({ ...swept, webs }, world)
    expect(read(swept.webs)).toEqual(swept)
    for (const webs of [
      { "web-nowhere-0": { backAt: 9 } },
      { [web.id]: { work: 0 } },
      { [web.id]: { work: workSteps } },
      { [web.id]: { work: 1, backAt: 9 } },
      { [web.id]: { backAt: -1 } },
      { [web.id]: {} },
      [],
    ])
      expect(read(webs), JSON.stringify(webs)).toBeNull()
  })
})

describe("sweeping", () => {
  const all = Object.keys(world.rooms).flatMap((name) =>
    spotsIn(name).map((place) => ({ name, place })),
  )

  it("is never in the way of a tap", () => {
    for (const { place } of all) {
      const ann = { id: "ann", place }
      const { tap, hold } = interactionsOf(
        ...([world, tidy({ ann: place }), ann, CONFIG] as const),
      )
      if (tap) expect(hold?.type, tap.kind).not.toBe("web")
    }
  })

  it("leaves a door a bit further off as easy to shut, by the same press", () => {
    const doors = Object.fromEntries(
      Object.keys(start.doors).map((id) => [id, true]),
    )
    const both = all.filter(({ place }) => {
      const state = tidy({ ann: place }, { doors })
      const { tap, hold } = interactionsOf(
        ...([world, state, state.players[0], CONFIG] as const),
      )
      return tap?.kind === "door" && tap.isFar && hold?.type === "web"
    })
    expect(both.length).toBeGreaterThan(0)
    const from = tidy({ ann: both[0].place }, { doors })
    const pressed = workAt(from, ["ann"], 2)
    expect(pressed.doors).not.toEqual(doors)
    expect(Object.values(pressed.webs)).toEqual([{ work: 1 }])
  })

  it("comes after any other job in reach", () => {
    const mud = [{ ...BY_WEB, id: "mud-a", width: 2400, height: 1200, work: 0 }]
    expect(holdAt(tidy({ ann: BY_WEB }, { mud }))?.type).toBe("mud")
  })

  it("doesn't take the press of who answers their guest", () => {
    const [guest] = start.guests
    const beside: Guest = { ...guest, place: BY_WEB }
    const state = tidy({ ann: BY_WEB }, { guests: [beside] })
    const talk = { guest: guest.id, line: "needsRoom", since: 0 } as const
    const talks = { ...state.players[0], talk }
    expect(holdAt(state, talks)).toBeNull()
  })
})
