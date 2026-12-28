// @vitest-environment jsdom
import { render } from "@testing-library/react"
import { expect, it } from "vitest"
import { OPENING, TOWN_CONFIG } from "@/src/game/sim/config"
import { openingInTown } from "@/src/game/sim/opening"
import { OpeningOver } from "@/src/game/ui/OpeningOver"
import { openingHudOf } from "@/src/game/ui/openingHud"
import { innWorld } from "@/src/sim/rooms"

it("has eyes that are as far open as they are awake, though the menu was over them", () => {
  const state = openingInTown(innWorld, { seed: 5, players: ["ann"] })
  const gone = OPENING.wakes / 2
  const hud = openingHudOf(innWorld, state, "ann")!
  const shown = {
    ...{ watch: () => () => {}, now: () => hud, held: () => 0 },
    since: () => gone,
  }
  render(<OpeningOver {...{ hud, shown, locale: "en" }} />)
  const { style } = document.querySelector<HTMLElement>(".opening-eyes")!
  expect(style.getPropertyValue("--gone")).toBe(
    `${-gone / TOWN_CONFIG.stepsPerSecond}s`,
  )
})
