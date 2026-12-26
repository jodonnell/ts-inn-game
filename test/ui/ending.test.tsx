// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { createControls } from "@/src/session/controls"
import { TITLE, type EndingPart } from "@/src/sim/ending"
import type { GameState } from "@/src/sim/state"
import { GameHud } from "@/src/ui/GameHud"
import { createPictures } from "@/src/ui/pictures"
import { createWords } from "@/src/ui/words"
import { LOCALES, type Locale } from "@/src/shared/ui/locale"
import { OVER, SERVED, startOf } from "../ending"
import { quietInn as inn } from "../quietInn"
import { BEHIND_DESK, BY_GUEST, gameWith, pictureOf } from "./inn"

afterEach(cleanup)

const stateIn = (part: EndingPart) =>
  gameWith({ ann: { place: BEHIND_DESK } }, { ...SERVED, step: startOf(part) })
const mount = async (state: GameState, locale: Locale = "en") => {
  const pictures = createPictures()
  const onOpen = vi.fn()
  const { container } = render(
    <GameHud
      words={createWords(locale)}
      playing={{
        ...{ world: inn, playerId: "ann", pictures },
        controls: createControls([]),
        menu: { onOpen } as never,
      }}
    />,
  )
  const show = (next: GameState) =>
    act(async () => pictures.show(pictureOf(next)))
  await show(state)
  return { container, show }
}
const menuButton = () => screen.queryByRole("button", { name: "Menu" })
/** The words of the title that are seen now, in order. */
const title = () =>
  [...document.querySelectorAll<HTMLElement>(".ending-title span")]
    .filter(({ style }) => style.visibility !== "hidden")
    .map(({ textContent }) => textContent)

describe("the ending of the first day, over the inn", () => {
  it("leaves nothing over it once players only look on", async () => {
    const { container, show } = await mount(stateIn("getsKids"))
    expect(container.textContent).not.toBe("")
    expect(menuButton()).not.toBeNull()
    for (const part of ["quiet", "children"] as const) {
      await show(stateIn(part))
      expect(container.textContent).toBe("")
      expect(menuButton()).toBeNull()
    }
  })

  it("has over it what guests cry at the children", async () => {
    const { container, show } = await mount(stateIn("quiet"))
    const state = stateIn("children")
    const [guest] = state.guests
    const says = { line: "whoseAreThese", since: state.step } as const
    await show({ ...state, guests: [{ ...guest, place: BY_GUEST, says }] })
    expect(container.textContent).toContain("WHOSE ARE THESE?!")
  })

  it("shuts the menu, which a friend's game goes on under", async () => {
    const { container, show } = await mount(stateIn("getsKids"))
    await act(async () => menuButton()!.click())
    expect(screen.queryByRole("dialog")).not.toBeNull()
    await show(stateIn("children"))
    expect(screen.queryByRole("dialog")).toBeNull()
    expect(container.textContent).toBe("")
    await show({ ...stateIn("black"), step: OVER })
    expect(screen.queryByRole("dialog")).toBeNull()
  })

  it.each(LOCALES)(
    "has the title come a word at a time: %s",
    async (locale) => {
      const { show } = await mount(stateIn("black"), locale)
      expect(title()).toEqual([])
      for (const [i, { part }] of TITLE.entries()) {
        await show(stateIn(part))
        expect(title()).toEqual(TITLE.slice(0, i + 1).map(({ word }) => word))
      }
    },
  )

  it("has a burst behind each word as it lands, and rays behind the last", async () => {
    const has = (name: string) =>
      document.querySelectorAll(`.ending-title .${name}`).length
    const { show } = await mount(stateIn("black"))
    expect([has("burst"), has("rays")]).toEqual([0, 0])
    let before: Element | null = null
    for (const [i, { part }] of TITLE.entries()) {
      await show(stateIn(part))
      expect(has("burst")).toBe(1)
      expect(has("rays")).toBe(i === TITLE.length - 1 ? 1 : 0)
      // Another one, as only that begins anew
      const burst = document.querySelector(".ending-title .burst")
      expect(burst).not.toBe(before)
      before = burst
    }
  })

  it("is dark under the title already, for the report to come out of it", async () => {
    const isDark = () =>
      document.querySelector<HTMLElement>(".night")!.dataset.isDark
    const { show } = await mount(stateIn("children"))
    expect(isDark()).toBe("false")
    await show(stateIn("black"))
    expect(isDark()).toBe("true")
  })

  it("has all as ever once it is over", async () => {
    const after = { ...stateIn("black"), step: OVER }
    const { container } = await mount(after)
    expect(title()).toEqual([])
    expect(container.textContent).not.toBe("")
  })
})
