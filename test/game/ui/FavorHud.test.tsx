// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"
import type { Picture } from "@/src/render/gameView"
import { packOf } from "@/src/outside/town/sim/packing"
import { TOWN_CONFIG as CONFIG } from "@/src/game/sim/config"
import { LEAVES, type Favor } from "@/src/game/sim/favors"
import type { Town, WholeState } from "@/src/game/sim/state"
import { TownHud } from "@/src/game/ui/TownHud"
import { favorHudOf } from "@/src/game/ui/favorHud"
import { dayOf, minutesIntoDay, timeOf } from "@/src/sim/clock"
import { HOME_WORDS } from "@/src/game/ui/homeWords"
import { innWorld } from "@/src/sim/rooms"
import { createPictures } from "@/src/ui/pictures"
import { numberOf } from "@/src/ui/hud/places"
import { begun, beside, withAt, withTown } from "../sim/days"

/* What a guest asks for, by them and on the slip. */

const text = HOME_WORDS.en.favor
afterEach(cleanup)

const guest = begun().guests.find(({ room }) => room === "room-3")!
const room = numberOf(innWorld, "room-3")
const at = {
  ...begun(),
  guests: begun().guests.map((each) =>
    each === guest
      ? { ...each, place: beside("table"), plan: "stand" as const }
      : each,
  ),
}
const asks = (more: Partial<Favor> = {}, town: Partial<Town> = {}) =>
  withTown(withAt(at, beside("table")), {
    favor: { guest: guest.id, what: "comb", since: at.step, ...more },
    ...town,
  })
const mount = (state: WholeState) => {
  const pictures = createPictures()
  const picture = {
    frame: { previous: state, current: state, alpha: 0 },
    view: {
      ...{ width: 1000, height: 800, pixelsPerTile: 50 },
      centre: { x: 0, y: 0 },
    },
  } as unknown as Picture
  act(() => pictures.show(picture))
  render(
    <TownHud
      {...{ locale: "en", world: innWorld, playerId: "ann", pictures }}
    />,
  )
}
const saidBy = () => document.querySelector(".town-wants")?.textContent

describe("what a guest asks for on the screen", () => {
  it("says until when there is time: a day, or until they leave if that is sooner", () => {
    const today = dayOf(timeOf(at, CONFIG), CONFIG)
    const untilFor = (days: number) => {
      const state = asks()
      const guests = state.guests.map((each) =>
        each.id === guest.id ? { ...each, checksOut: today + days } : each,
      )
      return favorHudOf(innWorld, { ...state, guests }, "ann", CONFIG).open!
        .until
    }
    const hour = Math.floor(minutesIntoDay(timeOf(at, CONFIG), CONFIG) / 60)
    expect(untilFor(3)).toEqual({ hour, isTomorrow: true })
    expect(untilFor(1)).toEqual({ hour: LEAVES / 60, isTomorrow: true })
    expect(LEAVES / 60).toBeLessThan(hour)
  })

  it("is said by them, and is on the slip with their room", () => {
    mount(asks())
    expect(text.asks.comb).toContain(saidBy())
    expect(
      screen.getByText(text.onSlip(room, text.things.comb), { exact: false }),
    ).toBeDefined()
    expect(screen.queryByText(text.isHere, { exact: false })).toBeNull()
  })

  it("is only named by them a while later", () => {
    mount(asks({ since: at.step - 1000 }))
    expect(saidBy()).toBe(text.waits(text.things.comb))
  })

  it("is handed over with E, and the slip says that there is one", () => {
    mount(asks({}, { chest: packOf(["comb"], 40) }))
    expect(screen.getByText(text.give(text.things.comb))).toBeDefined()
    expect(screen.getByText(text.isHere, { exact: false })).toBeDefined()
  })

  it("ends with a line, and is off the slip", () => {
    for (const over of ["got", "never"] as const) {
      mount(asks({ over, said: at.step }))
      expect(text.over[over]).toContain(saidBy())
      expect(
        screen.queryByText(text.onSlip(room, text.things.comb), {
          exact: false,
        }),
      ).toBeNull()
      cleanup()
    }
    mount(asks({ over: "never", said: at.step - 1000 }))
    expect(saidBy()).toBeUndefined()
  })
})
