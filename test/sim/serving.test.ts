import { describe, expect, it } from "vitest"
import { bedOf, wayToBed } from "@/src/sim/beds"
import { billOf } from "@/src/sim/checkingOut"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { isHot } from "@/src/sim/cooking"
import { interactionsOf } from "@/src/sim/interaction"
import { innWorld as world } from "@/src/sim/rooms"
import type { Dish, GameState, Guest, Tray } from "@/src/sim/state"
import { happinessOf, reasonsOf } from "@/src/sim/stays"
import { whereItGoes } from "@/src/sim/whereTo"
import { middleOf } from "@/src/sim/world"
import {
  by,
  EATER,
  eaterIn,
  inKitchen,
  KITCHEN,
  MORNING,
  step,
  waiting,
} from "./breakfastTime"
import { DAY, HOUR, minutesOf } from "./saturday"
import { PRESS, HOLD, withGuest } from "./states"

/*
 * Breakfast on its way to who has ordered it: see serving.ts.
 */

const { breakfast, recipes, stars, roomPrices } = CONFIG
const ROOM = "room-2"
const BY = MORNING * DAY + 8 * HOUR
const NOW = BY - 20
const { doors, interiorEntrance } = {
  ...inKitchen({}),
  ...world.guestRooms[ROOM],
}
const BY_BED = wayToBed(world, doors, ROOM, interiorEntrance, CONFIG)!.beside
const HOT = "breakfast-tray-1"

type On = Readonly<Omit<Partial<Tray>, "kind" | "x" | "y" | "by">>
/** Ann is by the bed of somebody who waits for this, with that on her tray. */
const serving = (
  what: Dish,
  on: On,
  { minutes = NOW, ids = ["ann"], change = {} as Partial<Guest> } = {},
): GameState => {
  const places = Object.fromEntries(ids.map((id) => [id, BY_BED]))
  const start = waiting({ what, by: BY }, minutes, { players: places })
  const trays = Object.fromEntries(
    ids.map((id, i) => [
      `breakfast-tray-${i + 1}`,
      { kind: "carried", by: id, since: start.step, ...on } as Tray,
    ]),
  )
  return withGuest({ ...start, trays }, EATER, change)
}
const TOAST = { toast: "good" } as const
const BOTH = { toast: "good", eggs: "good" } as const
const canDo = (state: GameState, id = "ann") =>
  interactionsOf(
    world,
    state,
    state.players.find((player) => player.id === id)!,
    CONFIG,
  )
const press = (state: GameState) => step(step(state, { ann: PRESS }))

describe("somebody at the desk in their room", () => {
  const { furniture } = world.rooms[ROOM]
  const chair = furniture.find(({ kind }) => kind === "desk-chair")!
  const { x, y, width, height } = chair
  const gap = CONFIG.playerHalfSize + 1
  const middle = middleOf(chair)

  it.each([
    ["in front of", { x: middle.x, y: y + height + gap }],
    ["beside", { x: x + width + gap, y: middle.y }],
  ])("can be handed it from %s their chair", (_, place) => {
    const change = { place: middle, doing: "working" } as const
    const start = serving("toast", TOAST, { change })
    const state = { ...start, players: [{ ...start.players[0], place }] }
    expect(canDo(state).tap).toEqual({ kind: "serveBreakfast", guest: EATER })
  })
})

describe("a tray", () => {
  const { entrance } = world.rooms[KITCHEN].markers
  const held = { [HOT]: { kind: "carried", by: "ann" } } as const
  const withKey = (state: GameState): GameState => ({
    ...state,
    keys: { ...state.keys, "room-1": { kind: "player", id: "ann" } },
  })

  it("takes both hands: nobody has a key besides", () => {
    const atShelf = inKitchen({ ann: by("trays") })
    expect(canDo(atShelf).tap).toEqual({ kind: "takeTray" })
    expect(canDo(withKey(atShelf)).tap?.kind).not.toBe("takeTray")
    const lying = {
      ...inKitchen({ ann: entrance }),
      trays: { [HOT]: { kind: "floor", ...entrance } } as const,
    }
    expect(canDo(lying).tap).toEqual({ kind: "pickUp", id: HOT })
    expect(canDo(withKey(lying)).tap?.kind).not.toBe("pickUp")
    // Nor do they take one with it in hand.
    const { keySlot } = world.guestRooms["room-1"]
    const atHook = { x: keySlot.x, y: keySlot.y + keySlot.height + 3000 }
    const byRack = inKitchen({ ann: atHook })
    expect(canDo(byRack).tap?.kind).toBe("takeKey")
    expect(canDo({ ...byRack, trays: held }).tap?.kind).not.toBe("takeKey")
  })

  it("lets them do no work meanwhile, but open doors", () => {
    const [door] = world.rooms[KITCHEN].doors
    const atDoor = inKitchen({ ann: { ...entrance, y: entrance.y - 1000 } })
    expect(canDo({ ...atDoor, trays: held }).tap).toEqual({
      ...{ kind: "door", door: door.id, opens: true },
    })
    const mud = { ...CONFIG.mudPatch, ...entrance, id: "mud-1", work: 0 }
    const muddy = { ...inKitchen({ ann: entrance }), mud: [mud] }
    expect(canDo(muddy).hold?.id).toBe("mud-1")
    expect(canDo({ ...muddy, trays: held }).hold).toBeNull()
    const state = step({ ...muddy, trays: held }, { ann: HOLD })
    expect(state.mud).toEqual([mud])
  })

  it("is hot for a while from when the first thing is put on it", () => {
    const start = inKitchen({ ann: by("toaster") })
    const cooked = stepsIn(recipes.toast.steps[0].takes, CONFIG)
    const kitchen = { opensOn: 1, toast: start.step - cooked }
    const plated = press({ ...start, kitchen, trays: held })
    const tray = plated.trays[HOT]
    expect(isHot(tray, plated.step, CONFIG)).toBe(true)
    const lasts = stepsIn(breakfast.coldAfter, CONFIG)
    expect(isHot(tray, plated.step + lasts - 5, CONFIG)).toBe(true)
    expect(isHot(tray, plated.step + lasts + 1, CONFIG)).toBe(false)
    // The rest doesn't warm it up again.
    const later = { ...plated, step: plated.step + 100 }
    const cooker = {
      ...{ ...later, players: [{ id: "ann", place: by("cooker") }] },
      kitchen: { opensOn: 1, eggs: later.step - 400 },
    }
    expect(press(cooker).trays[HOT]).toMatchObject({
      ...{ toast: "good", eggs: "good", since: tray.since },
    })
  })
})

describe("serving breakfast", () => {
  const eaten = (state: GameState) => {
    expect(canDo(state).tap).toEqual({ kind: "serveBreakfast", guest: EATER })
    const after = press(state)
    const guest = eaterIn(after)
    expect(guest.breakfast).toBeUndefined()
    // It is on its shelf again, or to be washed up.
    expect(
      Object.values(after.trays).some(({ kind }) => kind === "carried"),
    ).toBe(false)
    return guest
  }
  const before = eaterIn(serving("toast", TOAST))
  const starsFor = (guest: Guest) => happinessOf(guest) - happinessOf(before)

  it("wins a star if it is hot and in time, and goes on their bill", () => {
    const guest = eaten(serving("both", BOTH))
    expect(reasonsOf(guest, CONFIG)).toContain("goodBreakfast")
    expect(starsFor(guest)).toBe(stars.goodBreakfast)
    expect(stars.goodBreakfast).toBeGreaterThan(0)
    expect(guest.says?.line).toBe("lovesBreakfast")
    const [toast, eggs] = [recipes.toast.price, recipes.eggs.price]
    expect(guest.ate?.costs).toBe(toast + eggs)
    // At the stars that they give for it
    const nights = (guest.checksOut - guest.cameOn) * roomPrices[ROOM]
    const percent = CONFIG.paysPercent[stars.most]
    expect(billOf(guest)).toBe(
      Math.round(((nights + toast + eggs) * percent) / 100),
    )
  })

  it.each([
    ["coldBreakfast", { ...TOAST, since: 0 }, NOW],
    ["burntBreakfast", { toast: "burnt" }, NOW],
    ["lateBreakfast", TOAST, BY + 5],
    // The worst of it counts, and only that.
    ["burntBreakfast", { toast: "burnt", since: 0 }, BY + 5],
    ["lateBreakfast", { ...TOAST, since: 0 }, BY + 5],
  ] as const)("costs a star for a %s, given %o", (reason, on, minutes) => {
    const guest = eaten(serving("toast", on, { minutes }))
    expect(reasonsOf(guest, CONFIG)).toContain(reason)
    expect(starsFor(guest)).toBe(stars[reason])
    expect(stars[reason]).toBeLessThan(0)
    // They pay for it all the same.
    expect(guest.ate?.costs).toBe(recipes.toast.price)
  })

  it("adds up over several mornings, but each of these counts once", () => {
    const first = eaten(serving("toast", TOAST))
    const again = eaten(
      serving("toast", TOAST, { change: { ate: first.ate! } }),
    )
    expect(again.ate?.costs).toBe(2 * recipes.toast.price)
    expect(starsFor(again)).toBe(stars.goodBreakfast)
  })

  it("isn't done with something else on the tray, which nobody drops there", () => {
    for (const on of [{}, { eggs: "good" }] as const) {
      const state = serving("toast", on)
      expect(canDo(state).tap).toEqual({ kind: "notOrdered", guest: EATER })
      const after = press(state)
      expect(eaterIn(after).breakfast).toEqual(eaterIn(state).breakfast)
      expect(after.trays).toEqual(state.trays)
    }
    // More than that will do.
    eaten(serving("toast", BOTH))
  })

  it("isn't done for who sleeps, or wants none", () => {
    const asleep = serving("toast", TOAST, {
      minutes: BY - breakfast.wakesBefore - 20,
      change: {
        ...{ doing: "sleeping", abed: true },
        tired: {
          ...{ level: 60_000, at: BY - 200, isFalling: true },
          ...{ rises: 60, falls: 170 },
        },
      },
    })
    expect(canDo(asleep).tap?.kind).toBe("putDown")
    const { breakfast: _, ...sated } = before
    void _
    const none = serving("toast", TOAST)
    const guests = none.guests.map((each) => (each.id === EATER ? sated : each))
    expect(canDo({ ...none, guests }).tap?.kind).toBe("putDown")
  })

  it("is done once by two who bring it at the same moment", () => {
    const start = serving("toast", TOAST, { ids: ["ann", "bob"] })
    const after = step(step(start, { ann: PRESS, bob: PRESS }))
    expect(eaterIn(after).ate?.costs).toBe(recipes.toast.price)
    expect(
      Object.values(after.trays).filter(({ kind }) => kind === "carried"),
    ).toHaveLength(1)
  })
})

describe("breakfast that never comes", () => {
  const start = waiting(
    { what: "both", by: BY },
    BY + breakfast.givesUpAfter - 3,
  )
  const givenUp = () => {
    let state = start
    while (eaterIn(state).breakfast) state = step(state)
    return state
  }

  it("costs a star, and nothing on the bill", () => {
    const guest = eaterIn(givenUp())
    expect(reasonsOf(guest, CONFIG)).toContain("noBreakfast")
    expect(happinessOf(guest) - happinessOf(eaterIn(start))).toBe(
      stars.noBreakfast,
    )
    expect(stars.noBreakfast).toBeLessThan(0)
    expect(guest.ate?.costs).toBe(0)
    expect(guest.says?.line).toBe("givesUpOnBreakfast")
  })

  it("is said once, and then no more", () => {
    let state = givenUp()
    const until = minutesOf(state) + 30
    while (minutesOf(state) < until) state = step(state)
    expect(eaterIn(state).says).toBeUndefined()
  })
})

describe("where a tray goes", () => {
  const goals = (state: GameState) =>
    whereItGoes(world, state, state.players[0], CONFIG)

  it("is to who has ordered what is on it", () => {
    const { id } = bedOf(world, ROOM)!
    const inRoom = serving("both", BOTH)
    expect(goals(inRoom)).toEqual({ goals: [{ kind: "bed", id }], door: null })
    const far = { ...inRoom, players: inKitchen({ ann: by("trays") }).players }
    const [door] = world.rooms[KITCHEN].doors
    expect(goals(far)).toEqual({ goals: [], door: door.id })
  })

  it("is to what is ready in the kitchen, or else to its shelf", () => {
    const inside = {
      ...serving("both", {}),
      players: inKitchen({ ann: by("trays") }).players,
    }
    const shelf = { kind: "trays", id: KITCHEN }
    expect(goals(inside)).toEqual({ goals: [shelf], door: null })
    const eggs = inside.step - stepsIn(recipes.eggs.steps[0].takes, CONFIG)
    const ready = { ...inside, kitchen: { opensOn: 1, eggs } }
    expect(goals(ready).goals).toEqual([{ kind: "cooker", id: KITCHEN }])
  })

  it("is to where the rest is made of what somebody waits for", () => {
    const half = {
      ...serving("both", TOAST),
      players: inKitchen({ ann: by("trays") }).players,
    }
    expect(goals(half).goals).toEqual([{ kind: "cooker", id: KITCHEN }])
  })
})
