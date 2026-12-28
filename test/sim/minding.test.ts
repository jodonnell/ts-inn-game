import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { bigBagIdOf, litterIn } from "@/src/sim/litter"
import { MINDS } from "@/src/sim/minding"
import { innWorld as world } from "@/src/sim/rooms"
import { type GameState, type Guest } from "@/src/sim/state"
import { happinessOf, stayOf } from "@/src/sim/stays"
import { middleOf, roomAt, type Place } from "@/src/sim/world"
import { frozenTick } from "./frozen"
import { at, DAY, HOUR } from "./saturday"
import { aTowel, towelsOf } from "./towelsOf"
import { asleepSince, awakeSince, outOfBed } from "./tired"
import { lineSteps } from "@/src/sim/speech"
import { guestOf } from "./states"
import { busyMorning } from "./busyMorning"

const { steps, tiles } = CONFIG.minds
const { unitsPerTile: TILE } = CONFIG
const ROOM = "room-3"
const STAYS = "sleeper-room-3-1"
const WAITS = "waits"
const HERE = world.guestRooms[ROOM].guestDestination

const game = busyMorning(world, { seed: 1, players: ["ann", "bob"] })
const sleeper = game.guests.find(({ id }) => id === STAYS)!
const walkIn = game.guests.find(({ wasHere }) => !wasHere)!
/** One reads in bed all day, and another has been told to wait at the desk. */
const reads: Guest = {
  ...{ ...outOfBed(sleeper), doing: "reading", busyUntil: DAY },
  ...awakeSince(CONFIG.startMinute),
}
const waits: Guest = {
  ...{ ...walkIn, id: WAITS, place: world.desk },
  ...{ plan: "wait", answer: "told", wet: false },
}
const { x: DESK_X, y: DESK_Y } = world.desk

/** Players are out of the way, and nothing lies about but what is added. */
const FAR = middleOf(world.rooms["supply-closet"].floors[0])
const quiet = (
  guests: readonly Guest[],
  change: Partial<GameState> = {},
): GameState =>
  at(
    {
      ...{ ...game, mud: [], guests },
      litter: Object.fromEntries(
        Object.keys(game.litter).map((id) => [id, { kind: "putAway" }]),
      ),
      mice: { [ROOM]: "gone" },
      players: game.players.map(({ id }) => ({ id, place: FAR })),
      ...change,
    },
    10 * HOUR,
  )
const after = (count: number, start: GameState) => {
  let state = start
  for (let i = 0; i < count; i += 1) state = frozenTick(world, state)
  return state
}
const lyingAt = ({ x, y }: Place) => ({ kind: "floor", x, y }) as const
const towelAt = (place: Place) => ({
  towels: { "towel-1": aTowel(lyingAt(place)) },
})
/** Whether they mind what lies there, once they have had the time to. */
const minds = (guest: Guest, change: Partial<GameState>) =>
  guestOf(after(steps + 1, quiet([guest], change)), guest.id).sawLitter === true

const BIG_BAG = bigBagIdOf("supply-closet", 4)
const IN_LOBBY = { x: DESK_X + 2 * TILE, y: DESK_Y }

describe("a guest who sees something lying on the floor", () => {
  it("minds a puddle, but no mud", () => {
    const patch = { ...IN_LOBBY, width: 2400, height: 1200, work: 0 }
    expect(minds(waits, { mud: [{ ...patch, id: "mud-1-leak-a" }] })).toBe(true)
    expect(minds(waits, { mud: [{ ...patch, id: "mud-1-a" }] })).toBe(false)
  })

  it.each<[string, Partial<GameState>]>([
    ["a towel from the closet", towelAt(IN_LOBBY)],
    ["a bag", { bags: { "bag-room-1-4": lyingAt(IN_LOBBY) } }],
    ["a big bag", { bags: { [BIG_BAG]: lyingAt(IN_LOBBY) } }],
    [
      "a thing of some room",
      { litter: { ...quiet([]).litter, "room-1-tray": lyingAt(IN_LOBBY) } },
    ],
  ])("is less happy, once, for %s", (_, change) => {
    const start = quiet([waits], change)
    const soon = guestOf(after(steps - 1, start), WAITS)
    expect(soon.sawLitter).toBeUndefined()
    expect(happinessOf(soon)).toBe(happinessOf(waits))
    const seen = after(steps, start)
    const cost = CONFIG.stars.sawLitter
    expect(cost).toBeLessThan(0)
    expect(happinessOf(guestOf(seen, WAITS))).toBe(happinessOf(waits) + cost)
    // More of it, for longer, costs no more.
    const more = { ...seen, towels: { "towel-2": aTowel(lyingAt(world.desk)) } }
    const later = guestOf(after(3 * steps, more), WAITS)
    expect(happinessOf(later)).toBe(happinessOf(waits) + cost)
  })

  it("says so, once", () => {
    const seen = after(steps, quiet([waits], towelAt(IN_LOBBY)))
    const { line, since } = guestOf(seen, WAITS).says!
    expect(MINDS).toContain(line)
    expect(since).toBe(seen.step)
    const takes = lineSteps(line, CONFIG)
    expect(guestOf(after(takes - 1, seen), WAITS).says).toBeDefined()
    for (const count of [takes, takes + 3 * steps])
      expect(guestOf(after(count, seen), WAITS).says).toBeUndefined()
  })

  it("minds it in the report too, as they read in their room", () => {
    const seen = after(steps, quiet([reads], towelAt(HERE)))
    expect(stayOf(guestOf(seen, STAYS))?.reasons).toContain("sawLitter")
    expect(MINDS).toContain(guestOf(seen, STAYS).says?.line)
  })

  it("minds only what is near, in the room they are in", () => {
    const away = (by: number) => ({ x: DESK_X + by, y: DESK_Y })
    expect(roomAt(world, away((tiles + 1) * TILE))).toBe("lobby")
    expect(minds(waits, towelAt(away(tiles * TILE)))).toBe(true)
    expect(minds(waits, towelAt(away(tiles * TILE + 1)))).toBe(false)
    // As near, but behind a wall
    const { hallwayEntrance } = world.guestRooms[ROOM]
    expect(minds(reads, towelAt(hallwayEntrance))).toBe(false)
  })

  it("minds nothing in somebody's hands, or asleep, or out in the street", () => {
    const beside = game.players.map(({ id }) => ({ id, place: IN_LOBBY }))
    const held = { towels: towelsOf("ann"), players: beside }
    expect(minds(waits, held)).toBe(false)
    const asleep: Guest = {
      ...reads,
      ...asleepSince(CONFIG.startMinute),
    }
    expect(minds(asleep, towelAt(HERE))).toBe(false)
    const { doing: _, ...up } = reads
    void _
    const wayOut = world.wayOut!
    const leaves: Guest = { ...up, plan: "leave", place: wayOut }
    const outside = { ...wayOut, x: wayOut.x - 8 * TILE }
    expect(roomAt(world, outside)).toBe(roomAt(world, wayOut))
    expect(minds({ ...leaves, place: outside }, towelAt(outside))).toBe(false)
    const out: Guest = { ...up, plan: "out", busyUntil: DAY, place: wayOut }
    expect(minds(out, towelAt(wayOut))).toBe(false)
  })

  it("doesn't mind it while somebody talks to them", () => {
    const start = quiet([waits], towelAt(IN_LOBBY))
    const talk = { guest: WAITS, line: "needsRoom", since: start.step } as const
    const place = { x: DESK_X, y: DESK_Y + TILE }
    const players = [{ id: "ann", place, talk }, start.players[1]]
    const talked = after(steps + 1, { ...start, players })
    expect(talked.players[0].talk).toBeDefined()
    expect(guestOf(talked, WAITS).sawLitter).toBeUndefined()
  })

  it("doesn't mind what is picked up in time, and begins anew with the next", () => {
    const start = quiet([waits], towelAt(IN_LOBBY))
    const almost = after(steps - 1, start)
    const gone = after(1, { ...almost, towels: {} })
    expect(guestOf(gone, WAITS)).toEqual(
      guestOf(after(1, quiet([waits])), WAITS),
    )
    const again = after(steps - 1, { ...gone, towels: start.towels })
    expect(guestOf(again, WAITS).sawLitter).toBeUndefined()
    expect(guestOf(after(1, again), WAITS).sawLitter).toBe(true)
  })

  it("minds it without a word while they say something else, or shout", () => {
    const start = quiet([waits], towelAt(IN_LOBBY))
    const says = { line: "callsOut", since: start.step + steps } as const
    const calls = { ...waits, says }
    const seen = guestOf(after(steps, { ...start, guests: [calls] }), WAITS)
    expect(seen).toMatchObject({ sawLitter: true, says })
    const upset: Guest = { ...reads, doing: { upset: 0, then: "reading" } }
    const angry = after(steps, quiet([upset], towelAt(HERE)))
    expect(guestOf(angry, STAYS).sawLitter).toBe(true)
    expect(guestOf(angry, STAYS).says).toBeUndefined()
  })

  it("stops humming, or what else they said in passing, to say so", () => {
    const start = quiet([waits], towelAt(IN_LOBBY))
    const says = { line: "hums", since: start.step + steps - 1 } as const
    const hums = { ...waits, says }
    const seen = guestOf(after(steps, { ...start, guests: [hums] }), WAITS)
    expect(MINDS).toContain(seen.says?.line)
  })

  it("is each who sees something, in different rooms at once", () => {
    const { x, y } = IN_LOBBY
    const towels = {
      "towel-1": aTowel(lyingAt(HERE)),
      "towel-2": aTowel(lyingAt({ x, y })),
    }
    const seen = after(steps, quiet([reads, waits], { towels }))
    expect(seen.guests.map(({ sawLitter }) => sawLitter)).toEqual([true, true])
  })

  it("minds it on their way through the inn", () => {
    const { interiorEntrance, hallwayEntrance } = world.guestRooms[ROOM]
    const { doing: _, ...up } = reads
    void _
    const goes: Guest = { ...up, plan: "goOut", place: interiorEntrance }
    let state = quiet([goes], towelAt(hallwayEntrance))
    while (roomAt(world, guestOf(state, STAYS).place) !== "lobby")
      state = after(1, state)
    expect(guestOf(state, STAYS).sawLitter).toBe(true)
  })
})

describe("a guest in their own room", () => {
  const [towels] = world.rooms[ROOM].litter.filter(
    ({ kind }) => kind === "towels",
  )
  const own = { litter: { ...quiet([]).litter, [towels.id]: lyingAt(HERE) } }

  it("minds nothing that belongs there, which is for them to make up", () => {
    expect(litterIn(world, quiet([], own), ROOM)).toHaveLength(1)
    expect(minds(reads, own)).toBe(false)
  })

  it("minds what belongs there like anybody else where it lies elsewhere", () => {
    const { hallwayEntrance: place } = world.guestRooms[ROOM]
    const litter = { ...own.litter, [towels.id]: lyingAt(place) }
    const { doing: _, ...up } = reads
    void _
    const goes: Guest = { ...up, plan: "goOut", place }
    let state = quiet([goes], { litter })
    while (roomAt(world, guestOf(state, STAYS).place) === "hallway")
      state = after(1, state)
    expect(guestOf(state, STAYS).sawLitter).toBe(true)
  })

  it("minds what else lies there also as they go down to check out", () => {
    const { doing: _, ...up } = reads
    void _
    const goes: Guest = { ...up, plan: "bringKey", place: HERE }
    // Kept in their room for as long as it takes
    let state = quiet([goes], towelAt(HERE))
    for (let i = 0; i < steps; i += 1) {
      const next = after(1, state)
      const guests = next.guests.map((guest) => ({ ...guest, place: HERE }))
      state = { ...next, guests }
    }
    expect(guestOf(state, STAYS).plan).toBe("bringKey")
    expect(guestOf(state, STAYS).sawLitter).toBe(true)
  })

  it("minds nothing there that they can complain of before they settle in", () => {
    const { doing: _, ...up } = reads
    void _
    const looks: Guest = { ...up, plan: "inspect", place: HERE }
    const bags = { "bag-room-1-4": lyingAt(HERE) }
    // Long enough for it, before they have looked at it all
    expect(CONFIG.inspectSteps).toBeGreaterThan(steps + 1)
    expect(minds(looks, { bags })).toBe(false)
    expect(minds(reads, { bags })).toBe(true)
  })
})
