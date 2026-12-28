import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { swapPlayers } from "@/src/save/swap"
import { bedOf, wayToBed, wayToDesk } from "@/src/sim/beds"
import { cravingAt } from "@/src/sim/coffee"
import { CONFIG } from "@/src/sim/config"
import { cupIdsOf } from "@/src/sim/cups"
import { type Inputs } from "@/src/shared/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { innWorld as world } from "@/src/sim/rooms"
import { type GameState, type Guest } from "@/src/sim/state"
import { whereItGoes } from "@/src/sim/whereTo"
import type { Place } from "@/src/sim/world"
import { cupsIn, dyingForOne, isMade, withCoffee, withCups } from "./coffeeTime"
import { frozenTick } from "./frozen"
import { at, DAY, HOUR, minutesOf, until } from "./saturday"
import { asleepSince, awakeSince, onlyResting, outOfBed } from "./tired"
import { towelsOf } from "./towelsOf"
import { PRESS, guestOf } from "./states"
import { busyMorning } from "./busyMorning"

const ROOM = "room-3"
const CALLER = "sleeper-room-3-1"
const NOW = 9 * HOUR
const { beside: BY_MACHINE } = world.coffee!
const { hallwayEntrance, interiorEntrance } = world.guestRooms[ROOM]
const step = (state: GameState, inputs: Inputs = {}) =>
  frozenTick(world, state, inputs)
const tapOf = (state: GameState, id = "ann") =>
  interactionsOf(
    world,
    state,
    state.players.find((player) => player.id === id)!,
    CONFIG,
  ).tap
const cupOf = (by: string): GameState["cups"] => ({
  "cup-1": { kind: "carried", by },
})

/** Everybody reads in bed, and one has just asked for a coffee, or whatever is changed. */
const inn = (
  places: Readonly<Record<string, Place>>,
  change: Partial<Guest> = {},
): GameState => {
  const game = busyMorning(world, { seed: 1, players: ["ann"] })
  const state = at(
    {
      ...{ ...game, mud: [], mice: { [ROOM]: "gone" } },
      phone: { ...game.phone, day: 0 },
      guests: game.guests
        .filter(({ wasHere }) => wasHere)
        .map((guest) => ({
          ...{ ...outOfBed(onlyResting(guest)), doing: "reading" },
          busyUntil: DAY,
          ...awakeSince(8 * HOUR),
        })),
      players: Object.entries(places).map(([id, place]) => ({ id, place })),
    },
    NOW,
  )
  const wants = { what: "coffee", since: state.step } as const
  const asked = { wants, calledAt: 0, ...dyingForOne(NOW), ...change }
  return withCoffee({
    ...state,
    guests: state.guests.map((each) =>
      each.id === CALLER ? { ...each, ...asked } : each,
    ),
  })
}
const withoutWish = (state: GameState): GameState => ({
  ...state,
  guests: state.guests.map(({ wants: _, calledAt: __, ...guest }) => {
    void [_, __]
    return guest
  }),
})
const { doors: SHUT } = inn({ ann: BY_MACHINE })
const BY_BED = wayToBed(world, SHUT, ROOM, interiorEntrance, CONFIG)!.beside

describe("the coffee machine, for who brings a cup up", () => {
  it("always gives a cup with E once coffee is made, whoever wants one", () => {
    const start = inn({ ann: BY_MACHINE })
    expect(tapOf(start)).toEqual({ kind: "pourCoffee" })
    const taken = step(start, { ann: PRESS })
    expect(taken.cups).toEqual(cupOf("ann"))
    expect(tapOf(withoutWish(start))).toEqual({ kind: "pourCoffee" })
  })

  it("gives none before it is made, or to whose hands are full", () => {
    const start = inn({ ann: BY_MACHINE })
    expect(tapOf(withCoffee(start, false))).toBeNull()
    const full = { ...start, towels: towelsOf("ann") }
    expect(tapOf(full)?.kind).toBe("putDown")
  })

  it("gives two players one each, for as long as there are any", () => {
    let state = inn({ ann: BY_MACHINE, bob: BY_MACHINE })
    for (let left = CONFIG.coffee.holds; left >= 2; left -= 2) {
      expect(cupsIn(state)).toBe(left)
      expect(tapOf(state)).toEqual({ kind: "pourCoffee" })
      state = step({ ...state, cups: {} }, { ann: PRESS, bob: PRESS })
      const by = Object.values(state.cups).map(
        (cup) => cup.kind === "carried" && cup.by,
      )
      expect(by).toEqual(["ann", "bob"])
      state = { ...state, cups: {} }
    }
  })

  it("gives the last cup to one of two who take it at once, and then is empty", () => {
    const start = withCups(inn({ ann: BY_MACHINE, bob: BY_MACHINE }), 1)
    const state = step(start, { ann: PRESS, bob: PRESS })
    expect(state.cups).toEqual(cupOf("ann"))
    expect(isMade(state)).toBe(false)
    const bob = state.players[1]
    const { tap, hold } = interactionsOf(world, state, bob, CONFIG)
    expect(tap).toBeNull()
    expect(hold?.type).toBe("coffee")
  })

  it("gives one also when many are left about, in place of the oldest", () => {
    const start = inn({ ann: BY_MACHINE })
    const { x, y } = world.desk
    const ids = cupIdsOf(CONFIG)
    const left = Object.fromEntries(
      ids.map((id) => [id, { kind: "floor", x, y } as const]),
    )
    const state = { ...start, cups: left }
    expect(tapOf(state)).toEqual({ kind: "pourCoffee" })
    const { cups } = step(state, { ann: PRESS })
    expect(cups[ids[0]]).toEqual({ kind: "carried", by: "ann" })
    // It is the newest now.
    expect(Object.keys(cups)).toEqual([...ids.slice(1), ids[0]])
  })

  it("takes a cup back that nobody wants", () => {
    const start = { ...inn({ ann: BY_MACHINE }), cups: cupOf("ann") }
    expect(tapOf(start)).toEqual({ kind: "returnCup" })
    const back = step(start, { ann: PRESS })
    expect(back.cups).toEqual({})
  })

  it("has a cup that is brought back again, but never more than it holds", () => {
    const { holds } = CONFIG.coffee
    const start = inn({ ann: BY_MACHINE })
    /** Presses E and lets go, as holding it at an empty machine makes coffee. */
    const press = (state: GameState) => step(step(state, { ann: PRESS }))
    for (const cups of [1, holds]) {
      const poured = press(withCups(start, cups))
      expect(cupsIn(poured)).toBe(cups - 1)
      const back = press(poured)
      expect(back.cups).toEqual({})
      expect(cupsIn(back)).toBe(cups)
    }
    // Others have made more since.
    const late = press({ ...start, cups: cupOf("ann") })
    expect(late.cups).toEqual({})
    expect(cupsIn(late)).toBe(holds)
  })
})

describe("a cup of coffee in hand", () => {
  const start = { ...inn({ ann: BY_BED }), cups: cupOf("ann") }

  it("is handed to who asked for it, who thanks, and wants none for a while", () => {
    expect(tapOf(start)).toEqual({ kind: "giveCoffee", guest: CALLER })
    const given = step(start, { ann: PRESS })
    expect(given.cups).toEqual({})
    expect(guestOf(given, CALLER).wants).toBeUndefined()
    expect(guestOf(given, CALLER).says?.line).toBe("getsCoffee")
    expect(
      cravingAt(guestOf(given, CALLER), minutesOf(given), CONFIG),
    ).toBeLessThan(CONFIG.coffee.fetchFrom / 10)
  })

  it("is left by the bed of who sleeps", () => {
    const asleep = {
      ...inn({ ann: BY_BED }, { ...asleepSince(8 * HOUR) }),
      cups: cupOf("ann"),
    }
    const bed = bedOf(world, ROOM)!.id
    expect(tapOf(asleep)).toEqual({ kind: "leaveCoffee", guest: CALLER, bed })
    expect(guestOf(step(asleep, { ann: PRESS }), CALLER).wants).toBeUndefined()
  })

  it("isn't left by the bed of who is up in the room", () => {
    const { down: place } = wayToDesk(world, ROOM)!
    const up = {
      ...inn({ ann: BY_BED }, { doing: "working", place }),
      cups: cupOf("ann"),
    }
    expect(tapOf(up)?.kind).toBe("putDown")
    expect(guestOf(step(up, { ann: PRESS }), CALLER).wants).toBeDefined()
  })

  it("is no towel, nor is a towel a coffee", () => {
    const towel = { ...start, cups: {}, towels: towelsOf("ann") }
    expect(tapOf(towel)?.kind).toBe("putDown")
    const wants = { what: "towel", since: start.step } as const
    const other = { ...inn({ ann: BY_BED }, { wants }), cups: cupOf("ann") }
    expect(tapOf(other)?.kind).toBe("putDown")
  })

  it("can be put down, and taken up by anybody", () => {
    const both = {
      ...inn({ ann: hallwayEntrance, bob: hallwayEntrance }),
      cups: cupOf("ann"),
    }
    const { x, y } = hallwayEntrance
    const away = { x, y: y + 2 * CONFIG.unitsPerTile }
    const apart = {
      ...both,
      players: both.players.map((player) => ({ ...player, place: away })),
    }
    expect(tapOf(apart)).toMatchObject({ kind: "putDown", thing: "cup" })
    const down = step(apart, { ann: PRESS })
    expect(down.cups["cup-1"].kind).toBe("floor")
    expect(step(down, { bob: PRESS }).cups).toEqual(cupOf("bob"))
  })

  it("is shown the way to who wants it", () => {
    const goals = whereItGoes(world, start, start.players[0], CONFIG)
    expect(goals.goals).toContainEqual({
      kind: "bed",
      id: bedOf(world, ROOM)!.id,
    })
    const far = { ...inn({ ann: BY_MACHINE }), cups: cupOf("ann") }
    expect(whereItGoes(world, far, far.players[0], CONFIG).door).not.toBeNull()
  })

  it("is kept by a save, on the floor too, and by who has the game after", () => {
    const lying = { kind: "floor", ...hallwayEntrance } as const
    for (const cups of [cupOf("ann"), { "cup-1": lying }]) {
      const state = { ...start, cups }
      const read = readSave(writeSave(state), { world })
      if (!read.ok) throw new Error("It can't be read")
      expect(read.state).toEqual(state)
    }
    const two = { ...inn({ ann: BY_BED, bob: BY_BED }), cups: cupOf("ann") }
    expect(swapPlayers(two).cups).toEqual(cupOf("bob"))
  })
})

it("is only asked for by those who drink coffee", () => {
  const asks = (drinks: boolean) =>
    // Enough of them for each thing that they can ask for to come up
    Array.from({ length: 24 }, (_, random) => {
      const start = withoutWish(inn({ ann: hallwayEntrance }))
      const guests = start.guests.map(({ craving: _, ...guest }) => {
        void _
        return { ...guest, ...(drinks && dyingForOne(NOW)) }
      })
      const phone = { ...start.phone, random, calls: [{ at: NOW }] }
      return until(
        world,
        { ...start, guests, phone },
        ({ phone: { rings } }) => rings !== undefined,
      ).at(-1)!.phone.calls[0].what
    })
  expect(asks(true)).toContain("coffee")
  expect(asks(false)).not.toContain("coffee")
})
