// @vitest-environment jsdom
import { describe, expect, it } from "vitest"
import { act, fireEvent, render, screen } from "@testing-library/react"
import { createControls } from "@/src/session/controls"
import type { Action } from "@/src/shared/session/devices"
import { CONFIG } from "@/src/sim/config"
import { LYLE } from "@/src/sim/hiring"
import { askedOf } from "@/src/sim/report"
import { innWorld } from "@/src/sim/rooms"
import { lineSteps } from "@/src/sim/speech"
import type { GameState, Player } from "@/src/sim/state"
import { overPerson } from "@/src/ui/Floating"
import { hudOf } from "@/src/ui/hud"
import { GameHud } from "@/src/ui/GameHud"
import { createPictures } from "@/src/ui/pictures"
import { createWords } from "@/src/ui/words"
import type { Locale } from "@/src/shared/ui/locale"
import { at as atMinute, DAY } from "../sim/saturday"
import { gameWith, IN_HALLWAY, pictureOf } from "./inn"

const { firstDay, wage } = CONFIG.maid
const { perDay } = CONFIG.handyman

/** Ann is in the shop on an evening, without any money, and he is hired from these days on. */
const shopping = (
  hired: readonly number[] = [],
  change: Partial<Player> = {},
): GameState => ({
  ...gameWith({
    ann: {
      ...{ place: IN_HALLWAY, inBed: firstDay, page: "shop", reads: 0 },
      ...change,
    },
  }),
  ...(hired.length > 0 && { handyman: { hired, random: 1, day: firstDay } }),
})

const mount = async (state: GameState, locale: Locale = "en") => {
  const down: Action[] = []
  const controls = createControls([
    {
      held: () => new Set(),
      takePressed: () => down.splice(0),
      release() {},
      dispose() {},
    },
  ])
  const pictures = createPictures()
  const playing = { world: innWorld, playerId: "ann", pictures, controls }
  render(<GameHud words={createWords(locale)} playing={playing} />)
  /** The game's next step, and what it has for the player to do. */
  const show = async (state: GameState) =>
    act(async () => {
      pictures.show(pictureOf(state))
      return controls.takeInput(askedOf(innWorld, state, "ann")).choice
    })
  await show(state)
  return { show, down }
}
const findButton = () => screen.queryByRole("button", { name: /Lyle/ })
const turn = () => fireEvent.click(document.querySelector(".turns.next")!)
/** How often the pages can be turned until all have been seen. */
const TURNS = 30
/** His button, once the pages are turned to where he is. */
const button = () => {
  for (let i = 0; i < TURNS && !findButton(); i += 1) turn()
  return screen.getByRole("button", { name: /Lyle/ })
}
const card = () => button().closest(".item")!
const openShelf = () =>
  screen.getAllByRole("tab").find((tab) => tab.ariaSelected === "true")

describe("hiring Lyle in the shop", () => {
  it("says who he is, what he does and what he costs, also without any money", async () => {
    const { show } = await mount(shopping())
    expect(card().textContent).toContain("Lyle")
    expect(openShelf()?.textContent).toContain("Staff")
    expect(card().textContent).toContain("cobwebs")
    expect(card().textContent).toContain("floorboards")
    expect(button().textContent).toBe(`$${perDay} a day`)
    expect(button().getAttribute("aria-disabled")).toBe("false")
    fireEvent.click(button())
    expect(await show(shopping())).toBe("lyle")
  })

  it("has him let go there, but not by a press meant for the other", async () => {
    const { show } = await mount(shopping())
    const hired = [firstDay + 1]
    await show(shopping(hired, { reads: CONFIG.closeSteps }))
    expect(button().textContent).toBe("Let go")
    expect(button().getAttribute("aria-disabled")).toBe("true")
    fireEvent.click(button())
    expect(await show(shopping(hired))).toBeNull()
    fireEvent.click(button())
    expect(await show(shopping(hired))).toBe("end:lyle")
  })

  it("is reached with the arrows, with the way out marked at first", async () => {
    const { show, down } = await mount(shopping())
    const leave = screen.getByRole("button", { name: "Goodnight" })
    button()
    await show(shopping())
    expect(document.activeElement).toBe(leave)
    for (let i = 0; i < TURNS && document.activeElement === leave; i += 1) {
      down.push("answerUp")
      await show(shopping())
    }
    expect(document.activeElement).toBe(button())
    down.push("interact")
    expect(await show(shopping())).toBe("lyle")
  })

  it("isn't there before anybody can hire him, nor on another page", async () => {
    const { show } = await mount(shopping([], { inBed: firstDay - 1 }))
    for (let i = 0; i < TURNS; i += 1) {
      expect(findButton()).toBeNull()
      turn()
    }
    await show(shopping([], { page: "mortgage" }))
    expect(findButton()).toBeNull()
  })

  it("is in Spanish too", async () => {
    const { show } = await mount(shopping(), "es")
    expect(card().textContent).toContain("telarañas")
    expect(button().textContent).toBe(`$${perDay} al día`)
    await show(shopping([firstDay + 1]))
    expect(button().textContent).toBe("Despedir")
  })
})

describe("word of Lyle in the morning", () => {
  const day = firstDay + 1
  const told = (turnsUp?: "late" | "never", on = day): GameState => {
    const state = gameWith({ ann: { place: IN_HALLWAY } })
    return {
      ...atMinute(state, on * DAY + CONFIG.handyman.tellsAt + 1),
      handyman: {
        ...{ hired: [day], random: 1, day: on },
        ...(turnsUp && { turnsUp }),
      },
    }
  }
  const news = () => document.querySelector(".news")!.textContent

  it.each([
    ["en", "late", "Lyle will be late."],
    ["en", "never", "Lyle isn't coming today."],
    ["es", "late", "Lyle llegará tarde."],
    ["es", "never", "Lyle no viene hoy."],
  ] as const)(
    "is a note, with an excuse: %s, %s",
    async (locale, how, text) => {
      const { show } = await mount(told(how), locale)
      const first = news()
      expect(first).toContain(text)
      expect(first.length).toBeGreaterThan(text.length + 5)
      await show(told(how, day + 1))
      expect(news()).toContain(text)
      expect(news()).not.toBe(first)
      await show(told())
      expect(news()).not.toContain("Lyle")
    },
  )
})

describe("what Lyle says to Sally", () => {
  const says = { line: "isAPleasure", since: 5 } as const
  const quarrel = (step: number, place = IN_HALLWAY): GameState => ({
    ...gameWith({ ann: { place: IN_HALLWAY } }, { guests: [], step }),
    handyman: { hired: [], random: 1, day: 1, here: { place, says } },
  })
  const saidAt = (state: GameState) =>
    hudOf(innWorld, pictureOf(state).frame, "ann", CONFIG)!.saying

  it("is over his head for who sees him, from when he begins until it is said", () => {
    const by = { kind: "handyman", id: LYLE }
    expect(saidAt(quarrel(5))).toMatchObject([{ by, ...says }])
    expect(saidAt(quarrel(4))).toEqual([])
    const over = 5 + lineSteps(says.line, CONFIG)
    expect(saidAt(quarrel(over))).toEqual([])
    expect(saidAt(quarrel(5, innWorld.desk))).toEqual([])
    const picture = pictureOf(quarrel(5))
    expect(overPerson({ kind: "handyman", id: LYLE })(picture)).toEqual(
      overPerson({ kind: "player", id: "ann" })(picture),
    )
  })
})

describe("what Lyle costs, on the evening's bill", () => {
  const bill = (hired: readonly number[]) =>
    shopping(hired, { page: "mortgage", inBed: firstDay + 1 })
  const sums = () =>
    [...document.querySelectorAll(".sum")].map((each) => each.textContent)

  it("is on a line of his own, beside what Sally does", async () => {
    const { show } = await mount(bill([firstDay + 1]))
    expect(sums()).toContain(`Staff: Sally-$${wage}`)
    expect(sums()).toContain(`Staff: Lyle-$${perDay}`)
    await show(bill([firstDay + 2]))
    expect(sums().join()).not.toContain("Lyle")
  })
})
