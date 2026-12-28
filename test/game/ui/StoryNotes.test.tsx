// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"
import type { Picture } from "@/src/render/gameView"
import type { WholeState } from "@/src/game/sim/state"
import { STORIES } from "@/src/game/sim/stories/residents"
import { REGULAR_IDS } from "@/src/game/sim/stories/regulars"
import type { Regular, RegularId, Telling } from "@/src/game/sim/stories/state"
import { TownHud } from "@/src/game/ui/TownHud"
import { packOf } from "@/src/outside/town/sim/packing"
import { TOWN_WORDS } from "@/src/outside/town/ui/townWords"
import { innWorld } from "@/src/sim/rooms"
import { createPictures } from "@/src/ui/pictures"
import { begun, livingHere, withAt, withTown } from "../sim/days"

/* What the screen says of the stories. */

const text = TOWN_WORDS.en
afterEach(cleanup)

const lives = livingHere(begun(), { armorer: { thanked: ["ann"] } })
const home = withTown(
  withAt(lives, lives.town!.residents.armorer!.place, "ann"),
  { heard: ["armorer", "baker", "sally", "villa"] },
)
const at = (step: number, does: Telling["does"], state = home) =>
  withTown(state, {
    stories: { residents: { ambrose: { step, does, since: 0 } }, made: [] },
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
const slip = () => document.querySelector(".town-slip")!.textContent

describe("a wish on the slip", () => {
  it("is there once somebody has heard it out, with the place", () => {
    mount(at(0, "asks"))
    expect(slip()).not.toContain(text.places.workshop)
    cleanup()
    mount(at(0, "waits"))
    expect(slip()).toContain(text.wishes.panSign(text.places.workshop))
    cleanup()
    mount(at(1, "rests"))
    expect(slip()).not.toContain(text.places.workshop)
  })

  it("says so once it is at the inn", () => {
    const { what } = STORIES.ambrose.steps[0]
    mount(at(0, "waits", withTown(home, { chest: packOf([what], 40) })))
    expect(slip()).toContain(text.isHere)
  })
})

describe("a guest who comes back", () => {
  /** One of the guests of the start is them. */
  const { id: guest, place } = begun().guests.find(({ room }) => room !== null)!
  const here = (who: RegularId, more: Partial<Regular> = {}, state = home) =>
    withTown(withAt(state, place, "ann"), {
      talks: { ann: { who: guest, line: `${who}1Hello`, page: 0 } },
      stories: {
        ...{ residents: {}, made: [] },
        regulars: {
          [who]: {
            ...{ visits: 0, does: "here", day: 0, guest, hasRoom: true },
            ...more,
          },
        },
      },
    })
  const heard = ["Hello"] as const

  it("has a name over what they say", () => {
    mount(here("judith"))
    const { names } = text.regulars
    expect(document.querySelector(".town-talk b")!.textContent).toBe(
      names.judith,
    )
  })

  it("has what they want on the slip, from when it was heard until they have it", () => {
    const { wants } = text.regulars
    for (const who of REGULAR_IDS) {
      mount(here(who))
      expect(slip()).not.toContain(wants[who])
      cleanup()
      mount(here(who, { heard }))
      expect(slip()).toContain(wants[who])
      cleanup()
      mount(here(who, { heard, got: "no" }))
      expect(slip()).not.toContain(wants[who])
      cleanup()
      mount(here(who, { heard, got: "yes" }))
      // A light that hasn't gone out may still do so.
      if (who === "silas") expect(slip()).toContain(wants[who])
      else expect(slip()).not.toContain(wants[who])
      cleanup()
    }
  })

  it("is given a blanket with E", () => {
    const has = withTown(home, { chest: packOf(["blanket"], 40) })
    const state = here("judith", { heard }, has)
    mount(withTown(state, { talks: {} }))
    expect(screen.getByText(text.regulars.giveBlanket)).toBeDefined()
  })
})

it("says what E gives to whoever waits for it", () => {
  mount(at(0, "waits", withTown(home, { chest: packOf(["panSign"], 40) })))
  expect(screen.getByText(text.gives.panSign)).toBeDefined()
})

it("says that a blue heart is mended for nothing, once it is", () => {
  const { people } = home.town!
  const broken = withTown(home, {
    people: { ann: { ...people.ann, blue: 0 } },
    stories: { residents: {}, made: ["ticket"] },
  })
  mount(broken)
  const { name } = text.people.armorer
  expect(screen.getByText(text.does.mend(name, 0))).toBeDefined()
  expect(text.does.mend(name, 0)).not.toContain("$")
})
