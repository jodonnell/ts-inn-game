import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { isCrumbs } from "@/src/sim/cheese"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import type { ChoiceId } from "@/src/sim/dialogue"
import { interactionsOf } from "@/src/sim/interaction"
import { LATER_EVENTS } from "@/src/sim/laterEvents"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Guest } from "@/src/sim/state"
import { happinessOf } from "@/src/sim/stays"
import { toldTo } from "@/src/sim/talking"
import { distance, middleOf, roomAt } from "@/src/sim/world"
import {
  by,
  EATER,
  eaterIn,
  inn,
  KITCHEN,
  MORNING,
  step,
} from "./breakfastTime"
import {
  cabinet,
  EARLY,
  eating,
  lateNight,
  order,
  sent,
  theMorning,
} from "./cheeseNight"
import { DAY, HOUR, minutesOf } from "./saturday"
import { PRESS, withGuest } from "./states"

/*
 * A guest who eats what was meant for breakfast, in the night before: see cheese.ts.
 */

const { eats } = CONFIG.cheese
const OTHER = "sleeper-room-3-1"

const until = (
  from: GameState,
  isSo: (state: GameState) => boolean,
  most = 2 * HOUR,
): GameState => {
  let state = from
  const last = from.step + stepsIn(most, CONFIG)
  while (!isSo(state)) {
    if (state.step > last) throw new Error("It never came to that")
    state = step(state)
  }
  return state
}
const tapOf = (state: GameState) =>
  interactionsOf(world, state, state.players[0], CONFIG).tap

/** The state once a player has talked to them, and given this answer. */
const told = (from: GameState, choice: ChoiceId): GameState => {
  const isAsked = (state: GameState) =>
    toldTo(world, state, "ann", CONFIG)?.choices.length !== 0
  const asked = until(step(from, { ann: PRESS }), isAsked)
  const answered = step(asked, { ann: { ...PRESS, choice } })
  return until(answered, (state) => state.players[0].talk === undefined)
}

describe("a guest who is hungry at night", () => {
  const states = [sent(lateNight(order("toast")))]
  const isBack = (state: GameState) => eaterOf(state).doing === "sleeping"
  const eaterOf = ({ guests }: GameState) =>
    guests.find(({ cheese }) => cheese !== undefined)!
  while (states.length < 10 || !isBack(states.at(-1)!)) {
    if (states.length > stepsIn(3 * HOUR, CONFIG)) throw new Error("Not back")
    states.push(step(states.at(-1)!))
  }
  const night = states.at(-1)!
  const { room } = eaterOf(night)

  it("goes down to the kitchen, eats at the stores, and goes back to bed", () => {
    const eatsNow = states.filter((one) => eaterOf(one).cheese!.does === "eats")
    expect(eatsNow.length).toBeGreaterThanOrEqual(stepsIn(eats, CONFIG) - 1)
    for (const state of eatsNow) {
      const { place } = eaterOf(state)
      expect(roomAt(world, place)).toBe(KITCHEN)
      expect(distance(place, middleOf(cabinet))).toBeLessThan(
        2 * CONFIG.unitsPerTile,
      )
    }
    expect(eaterOf(night)).toMatchObject({ plan: "stay", abed: true })
    expect(eaterOf(night).cheese!.does).toBe("ate")
    expect(happinessOf(eaterOf(night), CONFIG)).toBe(
      happinessOf(eaterOf(states[0]), CONFIG),
    )
  })

  it("is done with it before players have to be in bed", () => {
    const { comes } = LATER_EVENTS.find(({ id }) => id === "night-cheese")!
    const to = "to" in comes ? comes.to : DAY
    const [first, last] = [states[0], night].map(minutesOf)
    expect(to + last - first).toBeLessThan(DAY)
  })

  it("leaves crumbs all the way to their door, and none in a room", () => {
    const crumbs = night.mud.filter(isCrumbs)
    expect(crumbs.length).toBeGreaterThan(2)
    const { hallwayEntrance } = world.guestRooms[room!]
    const near = (from: { x: number; y: number }) =>
      Math.min(...crumbs.map((each) => distance(middleOf(each), from)))
    expect(near(hallwayEntrance)).toBeLessThan(CONFIG.unitsPerTile)
    for (const each of crumbs)
      expect(Object.keys(world.guestRooms)).not.toContain(
        roomAt(world, middleOf(each)),
      )
    expect(states[0].mud.filter(isCrumbs)).toEqual([])
  })

  it("can be saved at any time of it", () => {
    for (const state of states.filter((_, i) => i % 97 === 0))
      expect(readSave(writeSave(state))).toMatchObject({
        ok: true,
        state: { guests: state.guests, kitchen: state.kitchen },
      })
  })
})

it("doesn't come while the kitchen isn't open, or with nobody to be hungry", () => {
  const shut = { ...lateNight(), innOwns: [], kitchen: null }
  expect(sent(shut)).toBe(shut)
  const empty = { ...lateNight(), guests: [] }
  expect(sent(empty)).toBe(empty)
})

it("is rather somebody who is still there for breakfast", () => {
  const state = withGuest(lateNight(), EATER, { checksOut: MORNING - 1 })
  expect(sent(state).guests.find(({ cheese }) => cheese)?.id).toBe(OTHER)
})

describe("caught at it", () => {
  const half = eating(stepsIn(eats / 2, CONFIG), order("toast"), {
    ann: { x: cabinet.x - 1.5 * CONFIG.unitsPerTile, y: cabinet.y },
  })

  it("is asked, and doesn't eat on meanwhile", () => {
    expect(tapOf(half)).toEqual({ kind: "talk", guest: EATER })
    const talks = until(
      step(half, { ann: PRESS }),
      ({ players }) => players[0].talk !== undefined,
    )
    expect(talks.players[0].talk!.line).toBe("ateHalf")
    let later = talks
    for (let i = 0; i < stepsIn(eats, CONFIG); i += 1) later = step(later)
    expect(eaterIn(later).cheese!.does).toBe("eats")
  })

  it("goes to bed once told to, with nothing gone, and no worse for it", () => {
    const after = told(half, "sayGoodNight")
    expect(eaterIn(after)).toMatchObject({
      plan: "goUp",
      cheese: { does: "stopped" },
    })
    expect(after.kitchen!.gone).toBeUndefined()
    expect(happinessOf(eaterIn(after), CONFIG)).toBe(
      happinessOf(eaterIn(half), CONFIG),
    )
    expect(tapOf(after)?.kind).not.toBe("talk")
  })

  it("eats up if they may, is happier, and pays for it, but it is gone", () => {
    const { ate: _, ...before } = eaterIn(half)
    void _
    const may = told(half, "goAhead")
    const after = until(may, (state) => eaterIn(state).cheese!.does === "fed")
    expect(after.kitchen!.gone).toEqual({ toast: 1, eggs: 1 })
    const { toast, eggs } = CONFIG.recipes
    expect(eaterIn(after).ate?.costs).toBe(toast.price + eggs.price)
    expect(happinessOf(eaterIn(after), CONFIG)).toBe(
      happinessOf(before, CONFIG) + CONFIG.cheese.stars.fed,
    )
  })
})

it("goes home without it if something else comes between", () => {
  const { pottersTo: _, ...guest } = eaterIn(eating(5))
  void _
  const state = eating(5)
  const away: GameState = {
    ...state,
    guests: state.guests.map((each): Guest =>
      each.id === EATER
        ? { ...guest, plan: "goUp", doing: "toBed", pottersTo: guest.place }
        : each,
    ),
  }
  const after = step(away)
  expect(eaterIn(after).cheese).toBeUndefined()
  expect(eaterIn(after).pottersTo).toBeUndefined()
  expect(after.kitchen!.gone).toBeUndefined()
})

describe("the breakfast after that", () => {
  const night = (orders: Readonly<Record<string, "toast" | "eggs" | "both">>) =>
    Object.entries(orders).reduce<GameState>(
      (state, [id, what]) => withGuest(state, id, order(what)),
      {
        ...inn(
          EARLY - 1,
          { ...{ abed: true } },
          { players: { ann: by("toaster") } },
        ),
        kitchen: { opensOn: 1, gone: { toast: 1, eggs: 1 } },
      },
    )
  const early = (orders: Parameters<typeof night>[0]) =>
    until(night(orders), (state) => state.kitchen!.gone === undefined)

  it("has too little for all who have ordered", () => {
    const { left } = early({ [EATER]: "both", [OTHER]: "toast" }).kitchen!
    expect(left).toEqual({ toast: 1, eggs: 0 })
  })

  it("is as ever if nobody has ordered any", () => {
    expect(early({}).kitchen).toEqual({ opensOn: 1 })
  })

  it("runs out with what is made of it", () => {
    const state = early({ [EATER]: "toast", [OTHER]: "toast" })
    expect(tapOf(state)).toEqual({ kind: "cook", course: "toast" })
    const made = step(step(state, { ann: PRESS }))
    expect(made.kitchen!.left!.toast).toBe(0)
    const { toast: _, ...cleared } = made.kitchen!
    void _
    const none = { ...made, kitchen: cleared }
    expect(tapOf(none)).toEqual({ kind: "outOfFood", course: "toast" })
    expect(step(step(none, { ann: PRESS })).kitchen!.toast).toBeUndefined()
  })

  it("is enough again once nobody waits for it any more", () => {
    const state = early({ [EATER]: "toast" })
    const { breakfast: _, ...fed } = eaterIn(state)
    void _
    const after = step({
      ...state,
      guests: state.guests.map((each) => (each.id === EATER ? fed : each)),
    })
    expect(after.kitchen!.left).toBeUndefined()
  })
})

describe("once somebody knows who it was", () => {
  const beside = eaterIn(theMorning()).place
  const at = (change: Partial<Guest> = {}, left = { toast: 1, eggs: 0 }) => {
    const state = theMorning(change, { players: { ann: beside } })
    return {
      ...withGuest(state, OTHER, order("toast")),
      kitchen: { ...state.kitchen!, left },
    }
  }

  it("doesn't mind that they come in, and says so when asked", () => {
    const state = at(order("toast"))
    expect(tapOf(state)).toEqual({ kind: "talk", guest: EATER })
    const talks = step(state, { ann: PRESS })
    expect(eaterIn(talks).doing).not.toMatchObject({ upset: 0 })
    expect(talks.players[0].talk?.line).toBe("ownsUp")
  })

  it("can go without theirs, and doesn't mind, so that another gets it", () => {
    const state = at(order("toast"))
    const after = told(state, "youHadYours")
    expect(eaterIn(after).breakfast).toBeUndefined()
    expect(eaterIn(after).ate).toBeUndefined()
    expect(after.kitchen!.left).toEqual({ toast: 1, eggs: 0 })
    expect(after.guests.find(({ id }) => id === OTHER)?.breakfast).toBeDefined()
    expect(tapOf(after)?.kind).not.toBe("talk")
  })

  it("isn't told so if they have ordered none", () => {
    const asked = until(
      step(at(), { ann: PRESS }),
      (state) => toldTo(world, state, "ann", CONFIG)?.choices.length !== 0,
    )
    const { choices } = toldTo(world, asked, "ann", CONFIG)!
    expect(choices).toEqual(["ontoYourBill", "neverMindIt"])
  })

  it("can have it on their bill, and minds that", () => {
    const state = at()
    const after = told(state, "ontoYourBill")
    const { toast, eggs } = CONFIG.recipes
    expect(eaterIn(after).ate).toEqual({
      costs: toast.price + eggs.price,
      were: [],
    })
    expect(happinessOf(eaterIn(after), CONFIG)).toBe(
      happinessOf(eaterIn(state), CONFIG) + CONFIG.cheese.stars.billed,
    )
  })

  it("can be let off, and isn't asked again", () => {
    const state = at(order("toast"))
    const after = told(state, "neverMindIt")
    expect(eaterIn(after)).toMatchObject(order("toast"))
    expect(happinessOf(eaterIn(after), CONFIG)).toBe(
      happinessOf(eaterIn(state), CONFIG),
    )
    expect(tapOf(after)?.kind).not.toBe("talk")
  })

  it("gives their breakfast up on the way home too, so less is missing", () => {
    const { pottersTo: _, ...walker } = eaterIn(eating())
    void _
    const state = eating(0, {}, { ann: walker.place })
    const home: GameState = {
      ...state,
      kitchen: { ...state.kitchen!, gone: { toast: 1, eggs: 1 } },
      guests: state.guests.map((each): Guest =>
        each.id === EATER
          ? {
              ...{ ...walker, plan: "goUp", doing: "toBed" },
              ...{ ...order("toast"), cheese: { does: "ate", since: 0 } },
            }
          : each,
      ),
    }
    const after = told(home, "youHadYours")
    expect(after.kitchen!.gone).toEqual({ toast: 0, eggs: 1 })
  })
})

it("is refused by the check if more is known than can be", () => {
  const fine = eating(3)
  expect(stateOf(fine, world)).toBe(fine)
  const early = withGuest(fine, EATER, {
    cheese: { does: "eats", since: fine.step + 1 },
  })
  expect(stateOf(early, world)).toBeNull()
})
