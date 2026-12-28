// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest"
import { act, fireEvent, render, screen } from "@testing-library/react"
import type { YardPicture } from "@/src/outside/combat/render/yard/picture"
import { ARENAS } from "@/src/outside/combat/sim/yard/arena"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import type { Yard } from "@/src/outside/combat/sim/yard/state"
import { createPictures } from "@/src/shared/ui/pictures"
import type { Locale } from "@/src/shared/ui/locale"
import { YardHud } from "@/src/outside/combat/ui/yard/YardHud"
import { YARD_WORDS } from "@/src/outside/combat/ui/yard/yardWords"
import { quietYard, runner, withFighter } from "../../sim/yard/play"
import { createToyControls } from "../../session/toyControls"
import { TOY_WORDS } from "../../../../shared/ui/toyWords"

const onOpen = vi.fn()
beforeEach(() => vi.clearAllMocks())

const pictureOf = (yard: Yard, now = 1): YardPicture => ({
  arena: ARENAS.front,
  ...{ yard, now, pixelsPerTile: 50, size: { width: 800, height: 600 } },
  toScreen: ({ x, z }) => ({ x: x * 50, y: z * 50 }),
  placeOf: () => ({ x: 1, y: 0, z: 1 }),
})
const mount = (yard: Yard, { now = 1, locale = "en" as Locale } = {}) => {
  const pictures = createPictures<YardPicture>()
  pictures.show(pictureOf(yard, now))
  render(
    <YardHud
      {...{ locale, words: TOY_WORDS }}
      playing={{
        ...{ playerId: "ann", pictures, controls: createToyControls() },
        menu: { role: "alone", onLeave: null, onOpen },
      }}
    />,
  )
  return {
    show: (next: Yard) => act(() => pictures.show(pictureOf(next, now))),
  }
}
const { hearts } = YARD.fighter
const dialog = () => screen.queryByRole("dialog")

describe("what is over a fight", () => {
  it("shows the hearts that are left", () => {
    const { show } = mount(quietYard())
    const label = (left: number) => YARD_WORDS.en.hearts(left, hearts)
    expect(screen.getByRole("img", { name: label(hearts) })).toBeDefined()
    show(withFighter(quietYard(), { hearts: 2 }))
    expect(screen.getByRole("img", { name: label(2) })).toBeDefined()
  })

  it("shows blue hearts beside them, whole or broken", () => {
    const { show } = mount(
      withFighter(quietYard(), { blue: { left: 1, most: 1 } }),
    )
    const label = (blue: number) =>
      YARD_WORDS.en.hearts(hearts, hearts, { left: blue, most: 1 })
    const all = () => screen.getByRole("img", { name: label(1) })
    expect(all().querySelectorAll(".blue.full")).toHaveLength(1)
    expect(all().querySelectorAll("svg")).toHaveLength(hearts + 1)
    show(withFighter(quietYard(), { blue: { left: 0, most: 1 } }))
    const broken = screen.getByRole("img", { name: label(0) })
    expect(broken.querySelectorAll(".blue.gone")).toHaveLength(1)
  })

  it("shows what a guest shouts, in the player's language", () => {
    const foes = { a: runner(1, 1, { does: "warns" }) }
    mount({ ...quietYard(), foes }, { locale: "es" })
    expect(screen.getByText(/^¡/)).toBeDefined()
  })

  it("names the key and the gamepad's button that help up who is down", () => {
    const both = quietYard(["ann", "ben"])
    const { x, y } = both.fighters.ann
    const down = { x, y, hearts: 0, down: { since: 0, helped: 0 } }
    mount(withFighter(both, down, "ben"))
    const { help } = YARD_WORDS.en
    expect(screen.getByText(help("E")).className).toBe("by-keys")
    expect(screen.getByText(help("A")).className).toBe("by-pad")
  })

  it("asks to start again once all is over", () => {
    const yard: Yard = { ...quietYard(), phase: { kind: "lost", since: 0 } }
    mount(yard, { now: YARD.startsAfter })
    expect(screen.getByText(YARD_WORDS.en.again)).toBeDefined()
  })

  it("opens the menu by Escape for one who plays alone", () => {
    mount(quietYard())
    fireEvent.keyDown(window, { key: "Escape" })
    expect(dialog()).not.toBeNull()
    expect(onOpen).toHaveBeenCalledWith(true)
  })

  it("does so for two only by its button, as the fight goes on", () => {
    mount(quietYard(["ann", "ben"]))
    fireEvent.keyDown(window, { key: "Escape" })
    expect(dialog()).toBeNull()
    fireEvent.click(screen.getByRole("button", { name: "menu" }))
    expect(dialog()).not.toBeNull()
  })
})
