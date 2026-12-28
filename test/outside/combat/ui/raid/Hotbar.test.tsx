// @vitest-environment jsdom
import { readFileSync } from "node:fs"
import { afterEach, expect, it } from "vitest"
import { cleanup, render, screen, within } from "@testing-library/react"
import type { Held, Kit } from "@/src/outside/combat/sim/raid/kit"
import { RAID } from "@/src/outside/combat/sim/raid/numbers"
import type { Fighter } from "@/src/outside/combat/sim/yard/state"
import {
  ARM_PICTURES,
  armPicture,
} from "@/src/outside/combat/ui/raid/armPictures"
import { handsOf } from "@/src/outside/combat/ui/raid/hands"
import { Hotbar } from "@/src/outside/combat/ui/raid/Hotbar"
import { RAID_WORDS } from "@/src/outside/combat/ui/raid/raidWords"
import { NO_KIT, withKit } from "../../sim/raid/having"
import { quietYard } from "../../sim/yard/play"

afterEach(cleanup)

const ann: Fighter = { ...quietYard().fighters.ann, rounds: 3 }
const KIT: Kit = {
  arms: [
    { kind: "shotgun", loaded: 1 },
    { kind: "nailer", loaded: 0 },
  ],
  ...{ cartridges: 6, shells: 4, nails: 0, bandages: 2 },
}
const holding = (hand: Held, kit = KIT): Fighter => {
  const fighter = withKit(ann, kit)
  const found = { ...fighter.found!, ...(hand !== "pistol" && { hand }) }
  return { ...fighter, found }
}
const show = (fighter: Fighter, locale: "en" | "es" = "en") =>
  render(<Hotbar {...{ locale, hands: handsOf(fighter) }} />)
const slots = () => screen.getAllByRole("listitem")
const current = () =>
  slots().filter((slot) => slot.getAttribute("aria-current") === "true")

it("has the pistol and the knife for everybody, and a third for who found something", () => {
  expect(handsOf(ann).map(({ arm }) => arm)).toEqual(["pistol", "knife"])
  expect(handsOf(holding("pistol")).map(({ arm }) => arm)).toEqual([
    ...["pistol", "knife", "shotgun"],
  ])
  // The one in hand is the one that is seen there.
  const [, , third] = handsOf(holding("nailer"))
  expect(third).toMatchObject({ arm: "nailer", other: "shotgun" })
})

it("knows what is in each of them, and what is left for it", () => {
  const [pistol, knife, shotgun] = handsOf(holding("shotgun"))
  expect(pistol).toMatchObject({
    ...{ loaded: 3, holds: RAID.pistol.holds, spare: 6, isHeld: false },
  })
  expect(knife).not.toHaveProperty("loaded")
  expect(shotgun).toMatchObject({
    ...{ loaded: 1, holds: RAID.arms.shotgun.holds, spare: 4, isHeld: true },
  })
})

it("shows a key, a picture and the rounds of each, in the player's language", () => {
  for (const locale of ["en", "es"] as const) {
    const { arms } = RAID_WORDS[locale]
    show(holding("pistol"), locale)
    for (const [i, what] of (["pistol", "knife", "shotgun"] as const).entries())
      within(slots()[i]).getByRole("img", { name: arms[what] })
    expect(
      slots().map((slot) => slot.querySelector("kbd")!.textContent),
    ).toEqual(["1", "2", "3"])
    const pips = slots()[0].querySelectorAll(".yard-rounds i")
    expect(pips).toHaveLength(RAID.pistol.holds)
    expect(within(slots()[0]).getByText("6")).toBeDefined()
    cleanup()
  }
})

it("marks what is in hand, also when that is empty", () => {
  const empty = { ...NO_KIT, arms: [{ kind: "nailer", loaded: 0 }] } as const
  for (const [i, fighter] of [
    { ...ann, rounds: 0 },
    holding("knife"),
    holding("nailer", empty),
  ].entries()) {
    show(fighter)
    expect(current()).toEqual([slots()[i]])
    cleanup()
  }
})

it("tells of the gamepad's buttons for who aims with one", () => {
  const { container } = show(holding("shotgun"))
  const named = (what: string) =>
    [...container.querySelectorAll(`kbd.${what}`)].map(
      ({ textContent }) => textContent,
    )
  expect(named("by-keys")).toEqual(["1", "2", "3"])
  expect(named("by-pad")).toEqual(["↑", "←", "→"])
})

it("has a picture of each", () => {
  for (const [what, picture] of Object.entries(ARM_PICTURES)) {
    expect(picture).toContain("svg")
    const file = `src/outside/combat/ui/raid/arms/${what}.svg`
    expect(readFileSync(file, "utf8")).toContain('viewBox="0 0 128 64"')
  }
})

it("has a picture of each as it was bettered", () => {
  const [, knife, , ...none] = handsOf(holding("shotgun"))
  expect([knife.steps, none]).toEqual([0, []])
  const better: Fighter = {
    ...holding("nailer", {
      ...KIT,
      arms: [
        { kind: "shotgun", loaded: 1, steps: 3 },
        { kind: "nailer", loaded: 0, steps: 2 },
      ],
    }),
    gear: { ...ann.gear!, pistol: 1, knife: 1 },
  }
  show(better)
  const pictures = slots().flatMap((slot) =>
    [...slot.querySelectorAll("img")].map((each) => each.getAttribute("src")),
  )
  expect(pictures).toEqual([
    ...[armPicture("pistol", 1), armPicture("knife", 1)],
    ...[armPicture("nailer", 2), armPicture("shotgun", 3)],
  ])
  const all = (["pistol", "shotgun", "nailer"] as const).flatMap((held) =>
    [0, 1, 2, 3].map((steps) => armPicture(held, steps)),
  )
  expect(new Set(all).size).toBe(all.length)
})
