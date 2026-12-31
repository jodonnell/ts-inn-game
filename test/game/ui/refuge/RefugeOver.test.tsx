// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, onTestFinished, vi } from "vitest"
import { inTown } from "@/src/game/sim/refuge/places"
import { STATION } from "@/src/outside/town/sim/map/twisted"
import { talkOf } from "@/src/game/sim/refuge/talk"
import type { Refuge } from "@/src/game/sim/refuge/state"
import { beginSpotter } from "@/src/game/sim/spotter/begin"
import { asOne } from "@/src/game/sim/spotter/seats"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import { comeHome, goOutThere } from "@/src/game/sim/spotter/trip"
import { RefugeOver } from "@/src/game/ui/refuge/RefugeOver"
import { createPictures } from "@/src/shared/ui/pictures"

/* All that is written over the diner, where two live in it. */

afterEach(cleanup)

const begun = asOne(beginSpotter({ seed: 5, players: ["p1", "p2"] }), "p1")
const home = asOne(
  comeHome(
    goOutThere(beginSpotter({ seed: 5, players: ["p1", "p2"] }), "p1"),
    "home",
  ),
  "p1",
)
const withRefuge = (
  state: SpotterState,
  change: Partial<Refuge>,
): SpotterState => ({ ...state, refuge: { ...state.refuge, ...change } })

const show = (
  state: SpotterState,
  more: Partial<Parameters<typeof RefugeOver>[0]> = {},
) => {
  const again = vi.fn()
  const controls = {
    ...{ choose: vi.fn(), pointAt: vi.fn() },
    ...{ cursor: () => talkOf(state.refuge)?.choices[0] ?? null },
    watchCursor: () => () => undefined,
  }
  render(
    <RefugeOver
      {...{ controls, again, now: () => state, watch: () => () => undefined }}
      pictures={createPictures()}
      {...more}
    />,
  )
  return { ...controls, again }
}
const text = () => document.body.textContent

describe("the first day", () => {
  it("begins with the keys, and who does what where", () => {
    show(begun, { friendAte: true, friend: "Chief" })
    const guide = screen.getByRole("note")
    expect(guide.textContent).toContain("WASD")
    expect(guide.textContent).toMatch(/door.*drone.*desk/)
  })

  it("says at the desk what it is for", () => {
    const { yard } = begun
    const p1 = { ...yard.fighters.p1, ...inTown(yard.map, STATION) }
    show({ ...begun, yard: { ...yard, fighters: { p1 } } })
    const prompt = document.querySelector(".town-prompt")!
    expect(prompt.textContent).toContain("Fly the drone")
  })

  it("speaks of the helper to who has no friend there", () => {
    show(begun)
    expect(screen.getByRole("note").textContent).toContain("helper")
  })

  it("says in the evening that the night comes for both", () => {
    show(withRefuge(home, { ate: true }), { friendAte: false, friend: "Chief" })
    expect(screen.getByRole("note").textContent).toContain("both")
  })
})

it("shows at the shelf all that there is, and how much of it", () => {
  const bag = { ...home.refuge.bag, food: 3, medicine: 1 }
  const talk = { with: "shelf", line: "shelf.has" } as const
  show(withRefuge(home, { bag, talk }))
  const shelf = screen.getByRole("region", { name: /shelf/i })
  expect(shelf.textContent).toMatch(/Food×3/)
  expect(shelf.textContent).toContain("Medicine")
})

it("says plainly who has eaten, and who hasn't", () => {
  show(withRefuge(home, { ate: true }), { friendAte: false, friend: "Chief" })
  expect(text()).toContain("You've eaten")
  expect(text()).toContain("Chief hasn't eaten")
})

describe("the cot", () => {
  const lying = (change: Partial<Refuge>) =>
    withRefuge(home, {
      ate: true,
      talk: { with: "bed", line: "bed.lies" },
      ...change,
    })
  const window = () => document.querySelector(".refuge-talk")!.textContent

  it("says that the night comes for both, and what is still undone", () => {
    const { wishes, bag } = home.refuge
    const { wants } = wishes!.mechanic
    show(lying({ bag: { ...bag, [wants]: 9 } }), {
      friendAte: false,
      friend: "Chief",
    })
    expect(window()).toContain("Chief sleeps too")
    expect(window()).toMatch(/Lorne.*asked for/)
    expect(window()).toContain("Chief hasn't eaten")
  })

  it("says nothing of a friend to who is alone, nor of what is done", () => {
    show(lying({ bag: begun.refuge.bag }))
    expect(window()).not.toMatch(/sleeps too|friend|asked for/)
  })
})

describe("Escape in a talk", () => {
  const warm = withRefuge(home, {
    ate: true,
    talk: { with: "fire", line: "fire.warm" },
  })
  const press = (init: KeyboardEventInit = {}) =>
    fireEvent.keyDown(document.body, { key: "Escape", ...init })
  /** What else would hear of it, such as the menu. */
  const listen = () => {
    const heard = vi.fn()
    window.addEventListener("keydown", heard)
    onTestFinished(() => window.removeEventListener("keydown", heard))
    return heard
  }

  it("goes the way out that is there, and opens nothing else", () => {
    const { choose } = show(warm)
    const heard = listen()
    press()
    expect(choose).toHaveBeenCalledExactlyOnceWith("bye")
    expect(heard).not.toHaveBeenCalled()
  })

  it("does nothing more while it is held down", () => {
    const { choose } = show(warm)
    press({ repeat: true })
    expect(choose).not.toHaveBeenCalled()
  })

  it("is left to a menu that is open over it", () => {
    const { choose } = show(warm)
    const menu = document.createElement("div")
    menu.setAttribute("aria-modal", "true")
    document.body.append(menu)
    onTestFinished(() => menu.remove())
    const heard = listen()
    press()
    expect(choose).not.toHaveBeenCalled()
    expect(heard).toHaveBeenCalled()
  })

  it("is left to others while nobody talks", () => {
    const { choose } = show(home)
    const heard = listen()
    press()
    expect(choose).not.toHaveBeenCalled()
    expect(heard).toHaveBeenCalled()
  })
})
