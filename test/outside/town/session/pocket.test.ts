// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { ARENAS } from "@/src/outside/combat/sim/yard/arena"
import { createGamepad } from "@/src/shared/session/gamepad"
import { createKeyboard } from "@/src/shared/session/keyboard"
import { createStreetControls } from "@/src/outside/town/session/streetControls"
import {
  chestDoes,
  inCells,
  roomOfChest,
  type Store,
} from "@/src/outside/town/sim/chest"
import { LOOT } from "@/src/outside/town/sim/gives"
import { CHEST, THROWS_AFTER } from "@/src/outside/town/sim/numbers"
import { packOf } from "@/src/outside/town/sim/packing"
import { OWN_PACK } from "@/src/outside/town/sim/searching"
import type { Night } from "@/src/outside/town/sim/state"
import { createToyControls } from "../../combat/session/toyControls"
import { quietYard } from "../../combat/sim/yard/play"

type Pad = { axes: number[]; buttons: { pressed: boolean }[] }
const padWith = (down: readonly number[], axes = [0, 0, 0, 0]): Pad => ({
  axes,
  buttons: Array.from({ length: 17 }, (_, i) => ({
    pressed: down.includes(i),
  })),
})
const [A, B, X, Y, LB, VIEW] = [0, 1, 2, 3, 4, 8]
const [UP, LEFT, RIGHT] = [12, 14, 15]

const yard = quietYard(["ann"])
const open: Pick<
  Night,
  "lies" | "uncovered" | "packs" | "searches" | "places"
> = {
  lies: { crate: ["wood", null, "medicine", "money"] },
  uncovered: { crate: { shown: 3, took: 0 } },
  packs: { ann: packOf(["tins", "flour"]) },
  searches: { ann: { spot: "crate", since: 0 } },
  places: 8,
}

let night: typeof open
let pads: Pad[]
let controls: ReturnType<typeof createToyControls>
let fight: ReturnType<typeof createStreetControls>
const key = (code: string, repeat = false, shiftKey = false) => {
  for (const type of repeat ? ["keydown"] : ["keydown", "keyup"])
    window.dispatchEvent(
      new KeyboardEvent(type, {
        code,
        repeat,
        shiftKey,
        bubbles: true,
        cancelable: true,
      }),
    )
}
const take = () => {
  fight.update()
  return fight.takeInput(null)
}
const press = (button: number) => {
  pads = [padWith([button])]
  const input = take()
  pads = [padWith([])]
  take()
  return input
}

beforeEach(() => {
  night = open
  pads = [padWith([])]
  const pad = { gamepads: () => pads, hasFocus: () => true }
  controls = createToyControls([createKeyboard(), createGamepad(pad)])
  fight = createStreetControls(controls, pad)
  fight.begin({
    aimAt: () => null,
    look: () => ({
      arena: ARENAS.front,
      yard,
      id: "ann",
      night: night as Night,
    }),
  })
  take()
})
afterEach(() => {
  fight.dispose()
  controls.dispose()
})

describe("while one looks into something", () => {
  it("takes one by its number, and all by one key", () => {
    key("Digit3")
    expect(take().choice).toBe("take 2")
    expect(take().choice).toBeNull()
    key("KeyF")
    expect(take().choice).toBe("all")
  })

  it("has a mark that arrows move, past empty places, and E takes what is there", () => {
    expect(fight.pocket.mark()).toEqual({ side: "there", i: 0 })
    key("ArrowRight")
    const input = take()
    expect(input).toMatchObject({ moveX: 0, moveY: 0 })
    expect(fight.pocket.mark()).toEqual({ side: "there", i: 2 })
    key("KeyE")
    expect(take()).toMatchObject({ choice: "take 2", interactPressed: false })
  })

  it("gives back out of the backpack, on the other side", () => {
    for (let i = 0; i < 2; i++) {
      key("ArrowRight")
      take()
    }
    // The sack is the larger one, and lies before the tins.
    expect(fight.pocket.mark()).toEqual({ side: "pack", i: 0 })
    key("Enter")
    expect(take()).toMatchObject({ choice: "drop 0", fight: {} })
    expect(take().fight).not.toHaveProperty("rolls")
  })

  it("is done with a gamepad too", () => {
    press(RIGHT)
    expect(fight.pocket.mark()).toEqual({ side: "there", i: 2 })
    const input = press(A)
    expect(input.choice).toBe("take 2")
    expect(input.fight).not.toHaveProperty("rolls")
    const all = press(Y)
    expect(all.choice).toBe("all")
    // Elsewhere it changes weapons.
    expect(all.fight).not.toHaveProperty("swaps")
    press(UP)
    expect(press(LEFT)).toMatchObject({ moveX: 0, moveY: 0 })
    expect(press(B).choice).toBe("leave")
  })

  it("turns and shoves what is marked in the backpack, by keys and by buttons", () => {
    key("KeyR")
    expect(take().choice).toBeNull()
    fight.pocket.pointAt({ side: "pack", i: 1 })
    key("KeyR")
    expect(take()).toMatchObject({ choice: "turn 1" })
    key("ArrowLeft", false, true)
    expect(take().choice).toBe("shove 1 left")
    const turn = press(X)
    expect(turn.choice).toBe("turn 1")
    expect(turn.fight).not.toHaveProperty("reloads")
    pads = [padWith([LB])]
    expect(take().fight).not.toHaveProperty("binds")
    pads = [padWith([LB, UP])]
    expect(take().choice).toBe("shove 1 up")
    expect(fight.pocket.mark()).toEqual({ side: "pack", i: 1 })
  })

  it("has R turn what is held by the mouse instead, for as long as it is", () => {
    let turns = 0
    fight.pocket.pointAt({ side: "pack", i: 0 })
    const letGo = fight.pocket.hold(() => turns++)
    key("KeyR")
    expect([take().choice, turns]).toEqual([null, 1])
    letGo()
    key("KeyR")
    expect([take().choice, turns]).toEqual(["turn 0", 1])
  })

  it("is left by Escape, and by walking", () => {
    key("Escape")
    expect(take().choice).toBe("leave")
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyD" }))
    expect(take()).toMatchObject({ moveX: 1 })
  })

  it("takes a click", () => {
    fight.pocket.choose("take 0")
    expect(take().choice).toBe("take 0")
  })

  it("isn't taken out of by who still holds E from opening it", () => {
    key("KeyE", true)
    expect(take().choice).toBeNull()
  })

  it("has a place for each, and what is taken leaves its gap", () => {
    const before = fight.pocket.places()!
    expect(before.there).toHaveLength(open.lies.crate.length)
    expect(before.pack).toHaveLength(open.packs.ann.length)
    expect(fight.pocket.places()).toBe(before)
    night = { ...open, lies: { crate: [null, null, "medicine", "money"] } }
    expect(fight.pocket.places()!.there).toEqual(before.there)
    night = { ...open, searches: {} }
    expect(fight.pocket.places()).toBeNull()
  })

  it("has the mark on something that is there", () => {
    key("ArrowRight")
    take()
    night = { ...open, lies: { crate: ["wood", null, null, "money"] } }
    take()
    expect(fight.pocket.mark()).toEqual({ side: "there", i: 0 })
    night = { ...night, lies: { crate: [null, null, null, "money"] } }
    take()
    expect(fight.pocket.mark()).toBeNull()
    // Then the arrows still get to what is in the backpack.
    key("ArrowRight")
    take()
    expect(fight.pocket.mark()).toEqual({ side: "pack", i: 0 })
  })
})

it("opens one's own backpack by a key and a button, and closes it by them", () => {
  const closed = { ...open, searches: {} }
  night = closed
  for (const go of [
    ...["Tab", "KeyB"].map((code) => () => {
      key(code)
      return take()
    }),
    () => press(VIEW),
  ]) {
    expect(go().choice).toBe(OWN_PACK)
    expect(take().choice).toBeNull()
    night = { ...open, searches: { ann: { spot: OWN_PACK, since: 0 } } }
    take()
    expect(fight.pocket.mark()?.side).toBe("pack")
    expect(go().choice).toBe("leave")
    night = closed
    take()
  }
})

describe("Tab", () => {
  const closed = { ...open, searches: {} }
  /** Whether the browser would go on to the next button of the page. */
  const movesFocus = (from: EventTarget = window, more = {}) =>
    from.dispatchEvent(
      new KeyboardEvent("keydown", {
        ...{ code: "Tab", bubbles: true, cancelable: true },
        ...more,
      }),
    )

  it("doesn't move the focus outside, however long it is held", () => {
    for (const each of [closed, open]) {
      night = each
      expect(movesFocus()).toBe(false)
      expect(movesFocus(window, { repeat: true })).toBe(false)
      // As one runs
      expect(movesFocus(window, { shiftKey: true })).toBe(false)
    }
  })

  it("does in the menu, over whatever is open, and opens nothing there", () => {
    const menu = document.body.appendChild(document.createElement("div"))
    menu.setAttribute("aria-modal", "true")
    const button = menu.appendChild(document.createElement("button"))
    for (const each of [closed, open]) {
      night = each
      expect(movesFocus(button)).toBe(true)
      expect(take().choice).toBeNull()
    }
    menu.remove()
  })

  it("does where there is no night, as in the inn", () => {
    fight.begin({ aimAt: () => null, look: () => null })
    expect(movesFocus()).toBe(true)
  })
})

it("throws nothing away in the street, where there is no time to be sorry", () => {
  const got: string[] = []
  const listen = ({ code }: KeyboardEvent) => void got.push(code)
  window.addEventListener("keydown", listen)
  window.dispatchEvent(
    new KeyboardEvent("keydown", { code: "KeyX", bubbles: true }),
  )
  window.removeEventListener("keydown", listen)
  for (let i = 0; i < 2 * THROWS_AFTER; i += 1) expect(take().choice).toBeNull()
  expect(got).toEqual(["KeyX"])
})

it("leaves all keys as they are while nothing is open", () => {
  night = { ...open, searches: {} }
  key("ArrowRight")
  key("KeyF")
  expect(take()).toMatchObject({ moveX: 1, choice: null })
  key("KeyE")
  expect(take()).toMatchObject({ interactPressed: true, choice: null })
  expect(fight.pocket.mark()).toBeNull()
})

describe("at the chest of the inn", () => {
  const chest = packOf(["wood", "soap", "comb"], CHEST)
  const cellOf = (what: string) =>
    inCells({ chest }).findIndex((each) => each === what)
  const store = (more: Partial<Store> = {}): Store => ({
    ...{ chest, packs: { ann: packOf(["wine", "book"]) }, places: 8 },
    stock: Object.fromEntries(LOOT.map((each) => [each, 0])) as Store["stock"],
    ...more,
  })
  let now: Store | null
  let end: () => void
  beforeEach(() => {
    now = store()
    // There is no fight now, as one is at home.
    fight.dispose()
    const pad = { gamepads: () => pads, hasFocus: () => true }
    fight = createStreetControls(controls, pad)
    end = fight.atHome(() => ({ id: "ann", chest: now }))
    take()
  })

  it("puts away and takes out by the keys, what is taken by its cell", () => {
    expect(fight.pocket.mark()).toEqual({ side: "pack", i: 0 })
    key("KeyE")
    expect(take()).toMatchObject({ choice: "drop 0", interactPressed: false })
    fight.pocket.pointAt({ side: "there", i: cellOf("soap") })
    key("KeyE")
    expect(take().choice).toBe(`take ${cellOf("soap")}`)
    key("KeyF")
    expect(take().choice).toBe("all")
    key("KeyQ")
    expect(take().choice).toBe("leave")
  })

  it("sells what is marked by the same key where somebody buys it, and moves nothing across", () => {
    end()
    end = fight.atHome(() => ({ id: "ann", chest: now, sells: true }))
    fight.pocket.pointAt({ side: "pack", i: 1 })
    key("KeyE")
    expect(take().choice).toBe("sell 1 book")
    expect(press(A).choice).toBe("sell 1 book")
    fight.pocket.pointAt({ side: "there", i: cellOf("soap") })
    key("KeyE")
    expect(take().choice).toBe(`sell ${cellOf("soap")} soap there`)
    for (const code of ["KeyF", "Digit1"]) {
      key(code)
      expect(take().choice).toBeNull()
    }
    key("KeyR")
    expect(take().choice).toBe(`turn ${cellOf("soap")} there`)
    key("KeyQ")
    expect(take().choice).toBe("leave")
  })

  describe("throwing away", () => {
    const hold = (type: "keydown" | "keyup") =>
      void window.dispatchEvent(
        new KeyboardEvent(type, { code: "KeyX", bubbles: true }),
      )
    /** All that is chosen in so many steps. */
    const choices = (steps: number) =>
      Array.from({ length: steps }, () => take().choice).filter(
        (each) => each !== null,
      )
    const HELD = THROWS_AFTER

    it("takes a key that is held for a moment, one thing at a time", () => {
      fight.pocket.pointAt({ side: "pack", i: 1 })
      hold("keydown")
      expect(choices(HELD - 1)).toEqual([])
      expect(fight.pocket.throwing()).toBeGreaterThan(0.5)
      expect(choices(3 * HELD)).toEqual(["trash 1 book"])
      expect(fight.pocket.throwing()).toBe(0)
      hold("keyup")
      fight.pocket.pointAt({ side: "there", i: cellOf("soap") })
      hold("keydown")
      expect(choices(HELD)).toEqual([`trash ${cellOf("soap")} soap there`])
      hold("keyup")
    })

    it("doesn't by a press, nor if the mark goes elsewhere meanwhile", () => {
      hold("keydown")
      choices(HELD - 1)
      hold("keyup")
      expect(choices(HELD)).toEqual([])
      expect(fight.pocket.throwing()).toBe(0)
      hold("keydown")
      choices(HELD - 1)
      fight.pocket.pointAt({ side: "pack", i: 1 })
      expect(choices(HELD - 1)).toEqual([])
      hold("keyup")
    })

    it("throws away nothing but what it began with, whatever a friend does meanwhile", () => {
      const [soap, comb] = ["soap", "comb"] as const
      const lies = (...all: ("soap" | "comb" | "painting")[]) =>
        store({ chest: all.map((what, i) => ({ what, x: 2 * i, y: 0 })) })
      for (const next of [lies("painting", comb), store({ chest: [] })]) {
        now = lies(soap, comb)
        fight.pocket.pointAt({ side: "there", i: 0 })
        hold("keydown")
        expect(choices(HELD - 1)).toEqual([])
        now = next
        expect(choices(3 * HELD)).toEqual([])
        expect(fight.pocket.throwing()).toBe(0)
        hold("keyup")
      }
    })

    it("begins again for who has it shut meanwhile, or looks elsewhere", () => {
      hold("keydown")
      now = null
      take()
      now = store()
      expect(choices(2 * HELD)).toEqual([])
      hold("keyup")
      hold("keydown")
      window.dispatchEvent(new Event("blur"))
      expect(choices(2 * HELD)).toEqual([])
    })

    it("asks the game for nothing, and tells nobody, as gamepads are looked at", () => {
      // The game is about to go on then, and asked for how it is it would go on first, without end.
      let isLooking = false
      let asked = 0
      end()
      end = fight.atHome(() => {
        if (isLooking) asked += 1
        return { id: "ann", chest: now }
      })
      const stops = fight.pocket.watch(() => (asked += isLooking ? 1 : 0))
      const lookAt = (down: readonly number[]) => {
        pads = [padWith(down)]
        isLooking = true
        fight.update()
        isLooking = false
        fight.takeInput(null)
      }
      for (const down of [[6], [6], [], [6], []]) lookAt(down)
      stops()
      expect(asked).toBe(0)
      expect(fight.pocket.throwing()).toBe(0)
    })

    it("is done with a gamepad too", () => {
      const LT = 6
      pads = [padWith([LT])]
      expect(choices(2 * HELD)).toEqual(["trash 0 wine"])
      pads = [padWith([])]
      expect(choices(HELD)).toEqual([])
    })
  })

  it("goes over both sides by the arrows, as far apart as the chest is wide", () => {
    fight.pocket.pointAt({ side: "there", i: cellOf("wood") })
    const seen = new Set<string>()
    for (let i = 0; i < 6; i++) {
      seen.add(JSON.stringify(fight.pocket.mark()))
      key("ArrowRight")
      expect(take()).toMatchObject({ moveX: 0, moveY: 0, choice: null })
    }
    for (const what of ["wood", "soap", "comb"])
      expect(seen).toContain(JSON.stringify({ side: "there", i: cellOf(what) }))
    expect(fight.pocket.mark()?.side).toBe("pack")
  })

  it("turns and shoves things in the chest too, and says that it is there", () => {
    const i = cellOf("wood")
    fight.pocket.pointAt({ side: "there", i })
    key("KeyR")
    expect(take().choice).toBe(`turn ${i} there`)
    key("ArrowDown", false, true)
    expect(take().choice).toBe(`shove ${i} down there`)
    fight.pocket.pointAt({ side: "pack", i: 1 })
    key("KeyR")
    expect(take().choice).toBe("turn 1")
  })

  it("keeps the mark on what is shoved or turned in the chest, wherever it lies then", () => {
    const [soap, comb] = [
      { what: "soap", x: 5, y: 0 },
      { what: "comb", x: 7, y: 0 },
    ] as const
    now = store({ chest: [soap, comb] })
    fight.pocket.pointAt({ side: "there", i: 5 })
    /** As the game does it, and shows it then. */
    const goesOn = () => {
      const { choice } = take()
      now = chestDoes(now!, "ann", choice!)
      take()
    }
    for (let i = 0; i < 2; i++) {
      key("ArrowLeft", false, true)
      goesOn()
    }
    expect(now.chest).toEqual([{ ...soap, x: 3 }, comb])
    expect(fight.pocket.mark()).toEqual({ side: "there", i: 3 })
  })

  it("leaves all keys to the menu while that is over it, and does nothing by them later", () => {
    const menu = document.body.appendChild(document.createElement("div"))
    menu.setAttribute("aria-modal", "true")
    const got: string[] = []
    const listen = ({ code }: KeyboardEvent) => void got.push(code)
    window.addEventListener("keydown", listen)
    for (const code of ["ArrowDown", "Enter", "KeyF", "Escape"]) key(code)
    pads = [padWith([Y])]
    fight.update()
    pads = [padWith([])]
    fight.update()
    window.removeEventListener("keydown", listen)
    menu.remove()
    expect(got).toEqual(["ArrowDown", "Enter", "KeyF", "Escape"])
    expect(take().choice).toBeNull()
  })

  it("has its keys from the first moment, while the title still fades out over it", () => {
    const leaving = document.body.appendChild(document.createElement("div"))
    leaving.setAttribute("inert", "")
    const title = leaving.appendChild(document.createElement("div"))
    title.setAttribute("aria-modal", "true")
    key("KeyF")
    leaving.remove()
    expect(take().choice).toBe("all")
  })

  it("is done with a gamepad too, which walks nowhere meanwhile", () => {
    expect(press(A)).toMatchObject({
      ...{ choice: "drop 0", interactPressed: false },
    })
    expect(press(Y).choice).toBe("all")
    expect(press(LEFT)).toMatchObject({ moveX: 0, moveY: 0 })
    expect(press(B).choice).toBe("leave")
  })

  it("shows all where it lies, each at its cell", () => {
    const { there } = fight.pocket.places()!
    expect(there).toHaveLength(CHEST.columns * CHEST.rows)
    for (const { what, x, y } of chest)
      expect(there[cellOf(what)]).toMatchObject({ x, y })
  })

  it("has the shelves over it as more rows, which the keys go on to", () => {
    const { rows, columns } = roomOfChest(1)
    const last = { what: "comb", x: 0, y: rows - 1 } as const
    now = store({
      ...{ chest: [{ what: "soap", x: 0, y: 0 }, last], shelves: 1 },
    })
    expect(fight.pocket.places()!.there).toHaveLength(columns * rows)
    fight.pocket.pointAt({ side: "there", i: 0 })
    key("ArrowDown")
    take()
    const cell = (rows - 1) * columns
    expect(fight.pocket.mark()).toEqual({ side: "there", i: cell })
    key("KeyE")
    expect(take().choice).toBe(`take ${cell}`)
  })

  it("leaves all keys to the inn while it is shut, or once one is out", () => {
    now = null
    key("KeyE")
    expect(take()).toMatchObject({ interactPressed: true, choice: null })
    key("Tab")
    expect(take().choice).toBeNull()
    now = store()
    end()
    key("ArrowRight")
    expect(take()).toMatchObject({ moveX: 1, choice: null })
  })
})

describe("what somebody makes at the inn", () => {
  /** Two beside each other, and one below the first. */
  const makes = [
    { choice: "make mend", x: 0, y: 0 },
    { choice: "make shells", x: 0, y: 1 },
    { choice: "make pistol 2", x: 1, y: 0 },
  ]
  beforeEach(() => {
    // The one out in the street would have the keys first.
    fight.dispose()
    const pad = { gamepads: () => pads, hasFocus: () => true }
    fight = createStreetControls(controls, pad)
    fight.atHome(() => ({ id: "ann", makes }))
    take()
  })

  it("is had by the keys, each where the mark is, or by its number", () => {
    expect(fight.pocket.mark()).toEqual({ side: "there", i: 0 })
    key("KeyE")
    expect(take().choice).toBe("make mend")
    key("ArrowDown")
    key("Enter")
    expect(take().choice).toBe("make shells")
    key("Digit3")
    expect(take().choice).toBe("make pistol 2")
    for (const other of ["KeyF", "KeyR", "Digit7"]) {
      key(other)
      expect(take().choice).toBeNull()
    }
    key("Escape")
    expect(take().choice).toBe("leave")
  })

  it("is had by a gamepad and the mouse too", () => {
    pads = [padWith([RIGHT])]
    expect(take().choice).toBeNull()
    pads = [padWith([])]
    take()
    expect(fight.pocket.mark()).toEqual({ side: "there", i: 2 })
    pads = [padWith([A])]
    expect(take().choice).toBe("make pistol 2")
    pads = [padWith([])]
    take()
    fight.pocket.choose("make shells")
    expect(take().choice).toBe("make shells")
  })
})
