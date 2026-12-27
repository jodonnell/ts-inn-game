import { describe, expect, it } from "vitest"
import { bedOf } from "@/src/sim/beds"
import { CONFIG } from "@/src/sim/config"
import { isFullyClean } from "@/src/sim/faults"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import { toDoFor } from "@/src/sim/toDo"
import { middleOf, type Place } from "@/src/sim/world"
import { quietInn as world } from "../quietInn"
import { lyingOnly } from "./lying"

const begun = createGame(world, { seed: 1, players: [] })
const inMiddleOf = (room: string) => middleOf(world.rooms[room].floors[0])

/** A room with a pillow of its own, a bathroom and a bin. */
const ROOM = Object.keys(world.guestRooms).find(
  (room) =>
    world.guestRooms[room].bathroom !== undefined &&
    world.rooms[room].bin &&
    ["pillow", "towels"].every((kind) =>
      world.rooms[room].litter.some((thing) => thing.kind === kind),
    ),
)!
const BATHROOM = world.guestRooms[ROOM].bathroom!
const bed = bedOf(world, ROOM)!
const ownOf = (wanted: string) =>
  world.rooms[ROOM].litter.find(({ kind }) => kind === wanted)!.id
const [pillow, towels] = ["pillow", "towels"].map(ownOf)
const between = world.rooms[ROOM].doors.find(({ to }) => to.room === BATHROOM)!
const wayOut = world.rooms[ROOM].doors.find(({ to }) => to.room !== BATHROOM)!

const lyingIn = (room: string) =>
  ({ kind: "floor", ...inMiddleOf(room) }) as const
const bedIs = (is: GameState["fixtures"][string]) => ({
  fixtures: { ...begun.fixtures, [bed.id]: is },
})
const tidy: GameState = {
  ...begun,
  ...{ guests: [], litter: lyingOnly(begun.litter) },
  ...bedIs({ done: true, work: 0 }),
  bins: Object.fromEntries(Object.keys(begun.bins).map((room) => [room, 0])),
  doors: { ...begun.doors, [between.id]: true, [wayOut.id]: false },
}
const withThing = (id: string, at: GameState["litter"][string]) => ({
  litter: { ...tidy.litter, [id]: at },
})
/** What ann is shown there, by kind and id, and the doors to the rest. */
const shownTo = (
  change: Partial<GameState>,
  place: Place = inMiddleOf(ROOM),
) => {
  const ann = { id: "ann", place }
  const state = { ...tidy, players: [ann], ...change }
  const { things, doors } = toDoFor(world, state, ann, CONFIG)
  return { things: things.map(({ kind, id }) => `${kind} ${id}`), doors }
}
const NOTHING = { things: [], doors: [] }

describe("what is left to do in a room that is to be made up", () => {
  type Case = readonly [string, Partial<GameState>, string]
  const CASES: readonly Case[] = [
    [
      ...(["an unmade bed", bedIs({ done: false, work: 0 })] as const),
      `bed ${bed.id}`,
    ],
    [
      "a used bed",
      bedIs({ done: false, work: 0, linen: "used" }),
      `bed ${bed.id}`,
    ],
    [
      "a stripped bed",
      bedIs({ done: false, work: 0, linen: "none" }),
      `bed ${bed.id}`,
    ],
    ["used towels", withThing(towels, { kind: "used" }), `rail ${BATHROOM}`],
    [
      "an empty rail",
      withThing(towels, { kind: "inWash" }),
      `rail ${BATHROOM}`,
    ],
    [
      ...(["a thing on its floor", withThing(pillow, lyingIn(ROOM))] as const),
      `lying ${pillow}`,
    ],
    [
      "a thing in its bathroom",
      withThing(towels, lyingIn(BATHROOM)),
      `lying ${towels}`,
    ],
    ["a bag on its floor", { bags: { "bag-1": lyingIn(ROOM) } }, "lying bag-1"],
    [
      ...([
        "rubbish in its bin",
        { bins: { ...tidy.bins, [ROOM]: 1 } },
      ] as const),
      `bin ${ROOM}`,
    ],
  ]

  it.each(CASES)("is %s", (_, change, thing) => {
    expect(isFullyClean(world, { ...tidy, ...change }, ROOM)).toBe(false)
    expect(shownTo(change)).toEqual({ things: [thing], doors: [] })
  })

  it("is all of it at once, and nothing once the room is clean", () => {
    const all = {
      ...bedIs({ done: false, work: 0 }),
      ...withThing(pillow, lyingIn(ROOM)),
      bins: { ...tidy.bins, [ROOM]: 1 },
    }
    expect(new Set(shownTo(all).things)).toEqual(
      new Set([`bed ${bed.id}`, `lying ${pillow}`, `bin ${ROOM}`]),
    )
    expect(isFullyClean(world, tidy, ROOM)).toBe(true)
    expect(shownTo({})).toEqual(NOTHING)
  })

  it("is behind a door, if it isn't in view", () => {
    const shut = { doors: { ...tidy.doors, [between.id]: false } }
    const inBathroom = { ...shut, ...withThing(towels, { kind: "used" }) }
    expect(shownTo(inBathroom)).toEqual({ things: [], doors: [between.id] })
    const inRoom = { ...shut, ...bedIs({ done: false, work: 0 }) }
    expect(shownTo(inRoom, inMiddleOf(BATHROOM))).toEqual({
      ...{ things: [], doors: [between.id] },
    })
  })

  it("is also a thing of the room that lies elsewhere, out by the door", () => {
    const away = withThing(pillow, lyingIn("hallway"))
    expect(shownTo(away)).toEqual({ things: [], doors: [wayOut.id] })
  })

  it("is only shown in that room, and not while its guest is in it", () => {
    const undone = bedIs({ done: false, work: 0 })
    const open = { doors: { ...tidy.doors, [wayOut.id]: true } }
    expect(shownTo({ ...undone, ...open }, inMiddleOf("hallway"))).toEqual(
      NOTHING,
    )
    const guest: Guest = {
      ...begun.guests[0],
      ...{ id: "gus", room: ROOM, plan: "stay", place: inMiddleOf(ROOM) },
    }
    expect(shownTo({ ...undone, guests: [guest] })).toEqual(NOTHING)
  })

  it("is not shown to who can't do anything, as they sleep", () => {
    const undone = { ...tidy, ...bedIs({ done: false, work: 0 }) }
    const ann = { id: "ann", place: inMiddleOf(ROOM) }
    const asleep = { ...ann, inBed: 0 }
    const night = { ...undone, players: [asleep] }
    expect(toDoFor(world, night, asleep, CONFIG)).toEqual(NOTHING)
  })
})
