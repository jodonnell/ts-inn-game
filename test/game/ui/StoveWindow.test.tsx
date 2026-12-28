// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { TOWN_CONFIG as config } from "@/src/game/sim/config"
import { DINNER } from "@/src/game/sim/dinner"
import type { WholeState } from "@/src/game/sim/state"
import { GOOD_THINGS } from "@/src/game/sim/tonight"
import { homeHudOf, type HomeHud } from "@/src/game/ui/homeHud"
import { HomeNotes, sayingsIn } from "@/src/game/ui/HomeNotes"
import { HOME_WORDS } from "@/src/game/ui/homeWords"
import { STOVE_WORDS } from "@/src/game/ui/stoveWords"
import { StoveWindow } from "@/src/game/ui/StoveWindow"
import type { Pocket } from "@/src/outside/town/session/pocket"
import { packOf } from "@/src/outside/town/sim/packing"
import { TOWN_WORDS } from "@/src/outside/town/ui/townWords"
import { dayOf, timeOf } from "@/src/sim/clock"
import { isDinnerOn, type Dish } from "@/src/sim/dinner"
import { innWorld } from "@/src/sim/rooms"
import {
  after,
  atTime,
  begun,
  beside,
  pressing,
  until,
  withAt,
  withTown,
} from "../sim/days"

/* The small panel at the stove, and what is said of dinner on the slip and by guests. */

afterEach(cleanup)
const text = TOWN_WORDS.en
const own = STOVE_WORDS.en
const [GOOD] = GOOD_THINGS

const start = (() => {
  const first = begun()
  const { stock } = first.town!
  const some = withTown(first, {
    ...{ stock: { ...stock, food: 9, water: 9 }, chest: packOf([GOOD]) },
  })
  return withAt(after(atTime(some, DINNER.at - 60), 1), beside("cooker"))
})()
const open = after(start, 1, { ann: pressing })
/** With a breakfast that day. */
const fed = withTown(start, {
  supplied: {
    ...{ ...start.town!.supplied, day: dayOf(timeOf(start, config), config) },
    food: start.guests.map(({ id }) => id),
  },
})
const hudOf = (state: WholeState): HomeHud => homeHudOf(innWorld, state, "ann")!
const withPick = (state: WholeState, dish: Dish) =>
  withTown(state, {
    tonight: { day: Math.floor(day(state)), dish },
  })
const day = (state: WholeState) => hudOf(state).dinner.day
const mount = (state: WholeState, i = 0) => {
  const mark = { side: "there", i } as const
  const pocket = {
    ...{ mark: () => mark, places: () => null, throwing: () => 0 },
    ...{ watch: () => () => {}, hold: () => () => {} },
    ...{ pointAt: vi.fn(), choose: vi.fn() },
  } satisfies Pocket
  const { panel } = hudOf(state).dinner
  render(<StoveWindow {...{ stove: panel!, text, own, pocket }} />)
  return pocket
}
const rows = () => screen.getAllByRole("button")

describe("the panel at the stove", () => {
  it("is there while one has it open, and no chest is", () => {
    expect(hudOf(start).dinner.panel).toBeNull()
    const { dinner, chest, bench } = hudOf(open)
    expect(dinner.panel).not.toBeNull()
    expect(chest).toBeNull()
    expect(bench).toBeNull()
  })

  it("says of each what it takes and does, and which it is now", () => {
    mount(withPick(open, "soup"))
    const { offers, food, heads } = hudOf(open).dinner.panel!
    expect(rows()).toHaveLength(offers.length)
    offers.forEach(({ dish, portions }, i) => {
      const said = rows()[i].textContent
      expect(said).toContain(own.dishes[dish].name)
      expect(said).toContain(own.dishes[dish].does)
      expect(said).toContain(own.takes(portions))
      expect(rows()[i].getAttribute("aria-pressed")).toBe(
        String(dish === "soup"),
      )
    })
    expect(rows().at(-1)!.textContent).toContain(text.loot[GOOD].toLowerCase())
    expect(screen.getByText(own.has(food, heads))).toBeDefined()
  })

  it("says what a feast lacks", () => {
    mount(withTown(open, { chest: [] }))
    expect(rows().at(-1)!.textContent).toContain(own.lacks.good)
    expect(rows().at(-1)!.dataset.canHave).toBe("false")
    cleanup()
    const { stock } = open.town!
    mount(withTown(open, { stock: { ...stock, food: 0 } }))
    expect(rows().at(-1)!.textContent).toContain(own.lacks.food)
  })

  it("has a click pick one, and the mouse mark it", () => {
    const pocket = mount(open)
    fireEvent.mouseEnter(rows()[2])
    expect(pocket.pointAt).toHaveBeenCalledWith({ side: "there", i: 2 })
    fireEvent.click(rows()[2])
    expect(pocket.choose).toHaveBeenCalledWith("dinner feast")
  })
})

const slip = (state: WholeState) => {
  render(
    <HomeNotes
      {...{ hud: hudOf(state), world: innWorld, text: HOME_WORDS.en }}
      town={text}
      dinner={own}
    />,
  )
  return screen
}
/** Dinner as it has been on for a while. */
const served = (state: WholeState) => {
  const on = until(after(atTime(state, DINNER.at - 2), 1), (now) =>
    isDinnerOn(now, config),
  )
  return after(on, 300)
}

describe("what is said of dinner", () => {
  it("is on the slip once somebody has picked something, or if there is too little", () => {
    slip(start)
    expect(hudOf(start).dinner).toMatchObject({ tonight: null, short: null })
    cleanup()
    slip(withPick(start, "feast"))
    expect(screen.getByText(own.tonight.feast)).toBeDefined()
    cleanup()
    slip(withTown(withPick(start, "feast"), { chest: [] }))
    expect(screen.getByText(own.short.good)).toBeDefined()
    cleanup()
    // Also of the usual one, which nobody has to pick
    const { stock } = start.town!
    const bare = { stock: { ...stock, food: 0 } }
    slip(withTown(fed, bare))
    expect(screen.getByText(own.short.usual)).toBeDefined()
    cleanup()
    // There is none at all if there was no breakfast either, whatever was picked.
    for (const dish of ["soup", "usual", "feast"] as const) {
      slip(withTown(withPick(start, dish), bare))
      expect(screen.getByText(own.short.soup)).toBeDefined()
      expect(screen.queryByText(own.tonight.feast)).toBeNull()
      cleanup()
    }
  })

  it("is on the slip while it is less than what was picked", () => {
    const evening = served(withTown(withPick(start, "feast"), { chest: [] }))
    slip(evening)
    expect(screen.getByText(own.fellShort.usual)).toBeDefined()
    cleanup()
    slip(served(start))
    expect(screen.queryByText(own.fellShort.usual)).toBeNull()
  })

  it.each(["soup", "usual", "feast"] as const)(
    "is a line for a %s of somebody who eats, to who is in the same room",
    (dish) => {
      const evening = served(withPick(start, dish))
      const lobby = withAt(evening, beside("table"))
      const saying = until(lobby, (now) => hudOf(now).dinner.says !== null)
      const said = sayingsIn(hudOf(saying), HOME_WORDS.en, own)
      expect(said.some(({ line }) => own.says[dish].includes(line))).toBe(true)
      const away = withAt(saying, beside("cooker"))
      expect(hudOf(away).dinner.says).toBeNull()
    },
  )
})
