import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT } from "@/src/shared/sim/input"
import { doorOf } from "@/src/sim/doors"
import { REMARKS } from "@/src/sim/passingBy"
import { innWorld as world } from "@/src/sim/rooms"
import { type GameState, type Guest } from "@/src/sim/state"
import { middleOf, roomAt, type Place } from "@/src/sim/world"
import { frozenTick } from "./frozen"
import { at, HOUR, until } from "./saturday"
import { atEase, awakeSince, onlyResting, outOfBed } from "./tired"
import { isSaidBy } from "@/src/sim/speech"
import { heardAt } from "@/src/sim/hearing"
import { withGuest } from "./states"
import { busyMorning } from "./busyMorning"

const ROOM = "room-3"
const ID = "pat"
type Says = NonNullable<Guest["says"]>

const guestOf = ({ guests }: GameState) => guests.find(({ id }) => id === ID)
/** The same with players at these places, by their ids. */
const withPlayers = (
  state: GameState,
  places: Readonly<Record<string, Place>>,
): GameState => ({
  ...state,
  players: Object.entries(places).map(([id, place]) => ({ id, place })),
})

/** Where someone is with nobody else around. */
const FAR = world.guestRooms["room-4"].guestDestination
const isNear = (one: Place, other: Place, tiles = CONFIG.passTiles) =>
  roomAt(world, one) === roomAt(world, other) &&
  Math.hypot(one.x - other.x, one.y - other.y) <= tiles * CONFIG.unitsPerTile

/** Somebody who gives no clue to what they are like: see clues.test.ts. */
const withNothingOnTheirMind = ({ craving: _, ...guest }: Guest): Guest => {
  void _
  return { ...outOfBed(onlyResting(guest)), ...atEase, trait: "ordinary" }
}

/** One guest alone in the inn, about to set off from their room with this plan. */
const settingOff = (
  plan: Guest["plan"],
  change: Partial<Guest> = {},
): GameState => {
  const game = busyMorning(world, { seed: 1, players: ["ann"] })
  const { doing: _, ...sleeper } = game.guests.find(
    ({ room }) => room === ROOM,
  )!
  void _
  const guest: Guest = {
    ...{ ...withNothingOnTheirMind(sleeper), id: ID, plan },
    place: world.guestRooms[ROOM].guestDestination,
    ...awakeSince(9 * HOUR),
    ...change,
  }
  const quiet = {
    ...at(game, 9 * HOUR),
    ...{ guests: [guest], mud: [] },
    mice: { ...game.mice, [ROOM]: "gone" as const },
    keys: Object.fromEntries(
      Object.keys(game.keys).map((room) => [
        room,
        room === ROOM && plan !== "leave"
          ? { kind: "guest" as const, id: ID }
          : ("rack" as const),
      ]),
    ),
  }
  return withPlayers(quiet, { ann: FAR })
}
/** Every state until the guest has another plan, or is gone. */
const walkFrom = (start: GameState) => {
  const plan = guestOf(start)?.plan
  return until(world, start, (state) => guestOf(state)?.plan !== plan)
}
/** What the guest says on their way, each once, but not of the room they find. */
const remarksIn = (states: readonly GameState[]): Says[] =>
  states
    .flatMap((state) => guestOf(state)?.says ?? [])
    .filter(({ line }) => !line.startsWith("findsRoom"))
    .filter((says, i, all) => says.since !== all[i - 1]?.since)

/** Where they walk through a room, with nobody there. */
const wayThrough = (states: readonly GameState[], room: string) =>
  states
    .flatMap((state) => guestOf(state)?.place ?? [])
    .filter((place) => roomAt(world, place) === room)
const OUT = walkFrom(settingOff("goOut"))
const HALLWAY = wayThrough(OUT, "hallway")
const LOBBY = wayThrough(OUT, "lobby")
const middle = (places: readonly Place[]) =>
  places[Math.floor(places.length / 2)]
const IN_HALLWAY = middle(HALLWAY)
const IN_LOBBY = middle(LOBBY)

const isInDoorway = ({ x, y }: Place) =>
  Object.values(world.rooms)
    .flatMap(({ doors }) => doors.flatMap(({ doorway }) => doorway ?? []))
    .some(
      (doorway) =>
        x >= doorway.x - CONFIG.playerHalfSize &&
        x <= doorway.x + doorway.width + CONFIG.playerHalfSize &&
        y >= doorway.y - CONFIG.playerHalfSize &&
        y <= doorway.y + doorway.height + CONFIG.playerHalfSize,
    )

const MOODS = [
  ["happy", {}],
  ["plain", { ignored: true }],
  ["unhappy", { woken: 1 }],
] as const satisfies readonly (readonly [
  keyof typeof REMARKS,
  Partial<Guest>,
])[]

describe("a guest who passes by a player", () => {
  it.each(MOODS)("says how they feel, %s: %o", (mood, change) => {
    const start = settingOff("goOut", change)
    const states = walkFrom(withPlayers(start, { ann: IN_HALLWAY }))
    const said = remarksIn(states)
    expect(said).toHaveLength(1)
    expect(REMARKS[mood]).toContain(said[0].line)
    const first = states.find((state) => guestOf(state)?.says)!
    expect(said[0].since).toBe(first.step)
    expect(isNear(guestOf(first)!.place, IN_HALLWAY)).toBe(true)
  })

  it("has more than one thing to say in each mood", () => {
    for (const [mood, change] of MOODS) {
      const start = settingOff("goOut", change)
      const lines = Array.from({ length: 6 }, (_, later) => {
        const state = { ...start, step: start.step + later }
        const passing = withPlayers(state, { ann: IN_HALLWAY })
        return remarksIn(walkFrom(passing))[0].line
      })
      expect(new Set(lines)).toEqual(new Set(REMARKS[mood]))
    }
  })

  it("says nothing of it as they are taken away ill, however they liked it", () => {
    for (const [, change] of MOODS) {
      const saidWith = (more: Partial<Guest>) => {
        const start = settingOff("leave", { ...change, ...more })
        return remarksIn(walkFrom(withPlayers(start, { ann: IN_LOBBY })))
      }
      expect(saidWith({})).toHaveLength(1)
      expect(saidWith({ takenIll: true })).toEqual([])
    }
  })

  it("doesn't stop for it", () => {
    const passing = walkFrom(
      withPlayers(settingOff("goOut"), { ann: IN_HALLWAY }),
    )
    const placesIn = (states: readonly GameState[]) =>
      states.map((state) => guestOf(state)?.place)
    expect(placesIn(passing)).toEqual(placesIn(OUT))
  })

  it("says it once to two players in different rooms, heard only by who is near", () => {
    const { ann, bob } = { ann: IN_HALLWAY, bob: IN_LOBBY }
    const start = settingOff("goOut", { woken: 1 })
    const states = walkFrom(withPlayers(start, { ann, bob }))
    expect(remarksIn(states)).toHaveLength(1)
    const first = states.find((state) => guestOf(state)?.says)!
    const { place, says } = guestOf(first)!
    const heardBy = (listener: Place) =>
      heardAt(world, first.doors, listener, place, CONFIG, says!.line)
    expect(heardBy(ann)).toBeGreaterThan(0.5)
    expect(heardBy(bob)).toBe(0)
    // Whichever of them is listed first, and wherever they are
    for (const players of [
      { bob, ann },
      { ann: bob, bob: ann },
    ])
      expect(remarksIn(walkFrom(withPlayers(start, players)))).toEqual(
        remarksIn(states),
      )
  })

  it("says it once a walk, however long somebody stays near, and again on the next", () => {
    // Ann is always a little further along, so that they come up to her
    // again and again.
    const ahead = 2 * CONFIG.passTiles * CONFIG.unitsPerTile
    const posts = [...HALLWAY, ...LOBBY].filter(
      (_, i) => i % Math.ceil(ahead / CONFIG.guestSpeed) === 0,
    )
    expect(posts.length).toBeGreaterThan(2)
    const states = [settingOff("goOut")]
    for (let state = states[0]; guestOf(state)!.plan === "goOut";) {
      const [post] = posts
      if (isNear(guestOf(state)!.place, post, 1) && posts.length > 1)
        posts.shift()
      state = frozenTick(world, withPlayers(state, { ann: posts[0] }))
      states.push(state)
    }
    expect(posts).toHaveLength(1)
    expect(remarksIn(states)).toHaveLength(1)
    const out = withPlayers(states.at(-1)!, { ann: IN_LOBBY })
    expect(guestOf(out)!.plan).toBe("out")
    const back = until(world, out, (state) => guestOf(state)!.plan === "stay")
    expect(remarksIn(back)).toHaveLength(1)
    // Nothing of it is kept.
    for (const state of [out, back.at(-1)!]) {
      expect(remarksIn([state])).toEqual([])
      expect(guestOf(state)).not.toHaveProperty("passed")
    }
  })

  it("greets who waits for them where they come back from", () => {
    const start = withPlayers(
      settingOff("out", { place: world.wayOut!, busyUntil: 9 * HOUR + 2 }),
      { ann: world.wayOut! },
    )
    const states = until(
      world,
      start,
      (state) => guestOf(state)!.plan === "stay",
    )
    const [said] = remarksIn(states)
    const left = states.find((state) => guestOf(state)!.plan === "comeBack")!
    expect(said.since).toBe(left.step)
  })

  it("has nothing to say to who is with them as they set off", () => {
    const start = settingOff("goOut")
    const { place } = guestOf(start)!
    const states = walkFrom(withPlayers(start, { ann: place }))
    expect(remarksIn(states)).toEqual([])
  })

  it("says nothing through a shut door, before they have opened it", () => {
    // Right outside of it
    const { hallwayEntrance: outside } = world.guestRooms[ROOM]
    const doorway = middleOf(doorOf(world, ROOM)!.doorway!)
    const ann = {
      x: Math.round((doorway.x + outside.x) / 2),
      y: Math.round((doorway.y + outside.y) / 2),
    }
    expect(roomAt(world, ann)).toBe("hallway")
    const start = withPlayers(settingOff("goOut"), { ann })
    const states = walkFrom(start)
    const door = doorOf(world, ROOM)!.id
    const { x, y } = ann
    const behind = states.filter(({ doors, guests: [{ place }] }) => {
      const far = Math.hypot(place.x - x, place.y - y)
      return !doors[door] && far <= CONFIG.passTiles * CONFIG.unitsPerTile
    })
    const first = states.find((state) => guestOf(state)?.says)!
    expect(first.doors[door]).toBe(true)
    const before = behind.filter(({ step }) => step < first.step)
    expect(before.length).toBeGreaterThan(0)
  })

  it("waits until they are in the same room, also with the door open", () => {
    const { hallwayEntrance: ann } = world.guestRooms[ROOM]
    const start = withPlayers(settingOff("goOut"), { ann })
    const doors = { ...start.doors, [doorOf(world, ROOM)!.id]: true }
    const states = walkFrom({ ...start, doors })
    const first = states.find((state) => guestOf(state)?.says)!
    expect(roomAt(world, guestOf(first)!.place)).toBe("hallway")
  })

  it("says nothing in passing while somebody talks to them", () => {
    const change = { place: IN_HALLWAY, ignored: true } as const
    const start = settingOff("walk", change)
    const far = CONFIG.passTiles * CONFIG.unitsPerTile + 1
    const bob = { x: IN_HALLWAY.x + far, y: IN_HALLWAY.y }
    const near = withPlayers(start, { ann: IN_HALLWAY, bob })
    const [ann, other] = near.players
    const talk = { guest: ID, line: "assigned", since: start.step } as const
    // Bob comes nearer to them.
    const inputs = { bob: { ...NO_INPUT, moveX: -1 as const } }
    const talking = { ...near, players: [{ ...ann, talk }, other] }
    const next = frozenTick(world, talking, inputs)
    expect(isNear(next.players[1].place, IN_HALLWAY)).toBe(true)
    expect(guestOf(next)).not.toHaveProperty("says")
    const alone = frozenTick(world, near, inputs)
    expect(guestOf(alone)).toHaveProperty("says")
  })

  it("says nothing to who is away, talks to somebody, or reads the report", () => {
    const start = withPlayers(settingOff("goOut"), { ann: IN_HALLWAY })
    const other: Guest = {
      ...{ ...guestOf(start)!, id: "sam", plan: "wait", room: null },
      ...{ place: IN_HALLWAY, answer: "none" },
    }
    const talk = { guest: "sam", line: "needsRoom", since: start.step } as const
    for (const busy of [
      { away: true as const },
      { talk },
      { reads: CONFIG.closeSteps },
    ]) {
      const [ann] = start.players
      const states = [start]
      for (let state = start; guestOf(state)!.plan === "goOut";) {
        const players = [{ ...ann, ...busy }]
        const guests = [guestOf(state)!, other]
        // Nobody comes back by themselves: their input says they are gone.
        const input = busy.away && {
          ann: { ...NO_INPUT, away: "briefly" as const },
        }
        state = frozenTick(world, { ...state, players, guests }, input)
        states.push(state)
      }
      expect(remarksIn(states)).toEqual([])
    }
  })

  it.each<[Guest["plan"], Place]>([
    ["bringKey", world.guestRooms[ROOM].guestDestination],
    ["leave", world.guestRooms[ROOM].guestDestination],
    ["walk", world.desk],
  ])("says it with the plan %s too, once", (plan, place) => {
    const start = settingOff(plan, { ignored: true, place })
    const said = remarksIn(walkFrom(withPlayers(start, { ann: IN_HALLWAY })))
    expect(said).toHaveLength(1)
    expect(REMARKS.plain).toContain(said[0].line)
  })

  it("has no opinion on the way to a room they haven't seen, with nothing to complain of", () => {
    const start = settingOff("walk", { place: world.desk })
    const states = walkFrom(withPlayers(start, { ann: IN_HALLWAY }))
    expect(remarksIn(states)).toEqual([])
  })

  it("has said all there is to say when they give up on a room", () => {
    const start = settingOff("leave", { place: world.desk, room: null })
    const states = walkFrom(withPlayers(start, { ann: IN_LOBBY }))
    expect(remarksIn(states)).toEqual([])
  })

  it("lets what matters more be said to its end", () => {
    const start = settingOff("leave", { ignored: true })
    const says = { line: "leavesKey", since: start.step } as const
    const door = world.guestRooms[ROOM].hallwayEntrance
    const states = walkFrom(
      withPlayers(withGuest(start, ID, { says }), { ann: door }),
    )
    const passes = states.find((state) => isNear(guestOf(state)!.place, door))!
    expect(isSaidBy(says, passes.step, CONFIG)).toBe(false)
    expect(remarksIn(states)).toEqual([says])
    // It doesn't keep them from it for good.
    const later = walkFrom(
      withPlayers(withGuest(start, ID, { says }), { ann: IN_LOBBY }),
    )
    expect(remarksIn(later)).toHaveLength(2)
  })

  it("stops as soon as somebody talks to them, and doesn't start again", () => {
    const start = settingOff("walk", { place: world.desk, ignored: true })
    const states = walkFrom(withPlayers(start, { ann: IN_HALLWAY }))
    const first = states.find((state) => guestOf(state)?.says)!
    const talk = { guest: ID, line: "assigned", since: first.step } as const
    const [ann] = first.players
    const talking = frozenTick(world, {
      ...first,
      players: [{ ...ann, place: guestOf(first)!.place, talk }],
    })
    expect(guestOf(talking)).not.toHaveProperty("says")
    const after = withPlayers(talking, { ann: FAR })
    const again = withPlayers(frozenTick(world, after), { ann: IN_HALLWAY })
    expect(remarksIn(walkFrom(again))).toEqual([])
  })

  it("has nothing in passing for who waits for them behind the counter", () => {
    const { behind } = world.counter!
    const ann = { x: world.desk.x, y: middleOf(behind).y }
    const start = settingOff("bringKey", { ignored: true })
    const states = walkFrom(withPlayers(start, { ann }))
    const met = guestOf(states.at(-2)!)!
    expect(isNear(met.place, ann)).toBe(true)
    expect(remarksIn(states)).toEqual([])
    // It is still there for who else they meet.
    const both = walkFrom(withPlayers(start, { ann, bob: IN_HALLWAY }))
    expect(remarksIn(both)).toHaveLength(1)
    // Who goes out isn't on their way to them.
    const out = settingOff("goOut", { ignored: true })
    expect(remarksIn(walkFrom(withPlayers(out, { ann })))).toHaveLength(1)
  })

  it.each(["bringKey", "goOut", "comeBack", "walk", "leave"] as const)(
    "says all of it before they are there, wherever they meet somebody: %s",
    (plan) => {
      const home = world.guestRooms[ROOM].guestDestination
      const starts = { comeBack: world.wayOut!, walk: world.desk }
      const place = plan in starts ? starts[plan as "walk"] : home
      const way = walkFrom(settingOff(plan, { place })).flatMap(
        (state) => guestOf(state)?.place ?? [],
      )
      const spots = way
        .filter((_, i) => i % 15 === 0 || i > way.length - 3)
        // Someone in a doorway keeps them from shutting its door.
        .filter((spot) => !isInDoorway(spot))
      // Who has been bothered has an opinion on the way to a room too.
      const moods = [{ sawLitter: true as const }, { woken: 1 }]
      const lines = new Set<string>()
      for (const change of [...moods, ...(plan === "walk" ? [] : [{}])])
        for (const ann of spots) {
          const start = settingOff(plan, { ...change, place })
          const states = walkFrom(withPlayers(start, { ann }))
          // Up to the first step at which they are there, or gone
          const { step } = states.at(-1)!
          for (const says of remarksIn(states)) {
            expect(isSaidBy(says, step, CONFIG), says.line).toBe(true)
            lines.add(says.line)
          }
        }
      expect(lines.size).toBeGreaterThan(1)
    },
  )

  it("says something short to who is in the lobby near the desk, or nothing", () => {
    const ann = { x: world.desk.x, y: world.desk.y + CONFIG.unitsPerTile }
    for (const [, change] of MOODS) {
      const start = settingOff("bringKey", change)
      const states = walkFrom(withPlayers(start, { ann }))
      for (const says of remarksIn(states))
        expect(isSaidBy(says, states.at(-1)!.step, CONFIG)).toBe(true)
    }
  })

  it("doesn't say hello as they leave for good", () => {
    const start = settingOff("leave", { ignored: true })
    const lines = Array.from({ length: 6 }, (_, later) => {
      const state = { ...start, step: start.step + later }
      const passing = withPlayers(state, { ann: IN_HALLWAY })
      return remarksIn(walkFrom(passing))[0].line
    })
    const others = REMARKS.plain.filter((line) => line !== "saysHello")
    expect(new Set(lines)).toEqual(new Set(others))
  })

  it("goes on with it in a saved game, and says it no second time", () => {
    const start = withPlayers(settingOff("goOut"), { ann: IN_HALLWAY })
    const states = walkFrom(start)
    const first = states.findIndex((state) => guestOf(state)?.says)
    const midway = states[first + 5]
    const read = readSave(writeSave(midway))
    if (!read.ok) throw new Error("It can't be read")
    expect(read.state).toEqual(midway)
    expect(walkFrom(read.state)).toEqual(states.slice(first + 5))
    for (const state of states) expect(stateOf(state, world)).toBe(state)
    // Nobody has passed anybody who isn't on their way.
    const staying = withGuest(midway, ID, { plan: "stay", doing: "toBed" })
    const { says: _, ...home } = guestOf(staying)!
    void _
    const inRoom = { ...home, place: world.guestRooms[ROOM].guestDestination }
    expect(stateOf({ ...staying, guests: [inRoom] }, world)).toBeNull()
    const { passed: __, ...right } = inRoom
    void __
    expect(stateOf({ ...staying, guests: [right] }, world)).not.toBeNull()
  })
})
