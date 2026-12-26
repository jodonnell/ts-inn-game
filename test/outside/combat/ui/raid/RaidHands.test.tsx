// @vitest-environment jsdom
import { expect, it } from "vitest"
import { render, screen } from "@testing-library/react"
import type { Kit } from "@/src/outside/combat/sim/raid/kit"
import type { Fighter } from "@/src/outside/combat/sim/yard/state"
import { handsOf } from "@/src/outside/combat/ui/raid/hands"
import { RaidHands } from "@/src/outside/combat/ui/raid/RaidHands"
import { RAID_WORDS } from "@/src/outside/combat/ui/raid/raidWords"
import { NO_KIT, withKit } from "../../sim/raid/having"
import { quietYard } from "../../sim/yard/play"

const { ann } = quietYard().fighters
const KIT: Kit = {
  arms: [
    { kind: "shotgun", loaded: 1 },
    { kind: "mop", loaded: 0 },
  ],
  ...{ shells: 4, nails: 0, bandages: 2 },
}
const armed = withKit(ann, KIT)
const out: Fighter = { ...armed, found: { ...armed.found!, isOut: true } }

it("knows what is in hand, what is the other, and what is left for it", () => {
  expect(handsOf(ann)).toMatchObject({
    ...{ inHand: "pistol", other: null, spare: null, bandages: 0 },
  })
  expect(handsOf(armed)).toMatchObject({ inHand: "pistol", other: "shotgun" })
  expect(handsOf(out)).toMatchObject({
    ...{ inHand: "shotgun", other: "pistol", loaded: 1, spare: 4, bandages: 2 },
    more: ["mop"],
  })
})

it("shows it, in the player's language", () => {
  for (const locale of ["en", "es"] as const) {
    const { arms } = RAID_WORDS[locale]
    const { unmount } = render(
      <RaidHands {...{ locale, hands: handsOf(out) }} />,
    )
    expect(screen.getByText(arms.shotgun)).toBeDefined()
    expect(screen.getByText(arms.pistol)).toBeDefined()
    expect(screen.getByText(/2/)).toBeDefined()
    unmount()
  }
})

it("says nothing of bandages or others for who has found nothing", () => {
  render(
    <RaidHands {...{ locale: "en", hands: handsOf(withKit(ann, NO_KIT)) }} />,
  )
  expect(screen.queryByText(RAID_WORDS.en.bandage)).toBeNull()
  expect(screen.queryByText("Q")).toBeNull()
})

it("tells of the gamepad's buttons for who aims with one", () => {
  const { container } = render(
    <RaidHands {...{ locale: "en", hands: handsOf(out) }} />,
  )
  const named = (what: string) =>
    [...container.querySelectorAll(`kbd.${what}`)].map(
      ({ textContent }) => textContent,
    )
  expect(named("by-keys")).toEqual(["Q", "X", "F"])
  expect(named("by-pad")).toEqual(["Y", "RB", "LB"])
})
