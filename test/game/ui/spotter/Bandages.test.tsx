// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react"
import { afterEach, expect, it } from "vitest"
import { kitOf } from "@/src/outside/combat/sim/raid/kit"
import type { Fighter } from "@/src/outside/combat/sim/yard/state"
import { Bandages, bandagesOf } from "@/src/game/ui/spotter/Bandages"
import { beginOut } from "../../sim/spotter/out"

/* What tells the walker that F puts on a bandage, and when that is of use. */

afterEach(cleanup)
const { p1 } = beginOut().yard.fighters
const most = p1.gear!.hearts
const having = (bandages: number, more: Partial<Fighter> = {}): Fighter => ({
  ...{ ...p1, ...more },
  found: { ...p1.found, kit: { ...kitOf(p1), bandages } },
})
const shown = (fighter: Fighter | undefined) => {
  cleanup()
  const { container } = render(<Bandages {...bandagesOf(fighter)} />)
  return container.querySelector<HTMLElement>(".bandages")
}

it("shows the key with how many there are, and nothing without any", () => {
  expect(shown(having(2))!.textContent).toMatch(/F.*×2/)
  expect(shown(having(0))).toBeNull()
  expect(shown(undefined)).toBeNull()
})

it("stands out while one is hurt", () => {
  expect(shown(having(1, { hearts: most }))!.dataset.use).toBe("later")
  expect(shown(having(1, { hearts: most - 1 }))!.dataset.use).toBe("now")
})

it("says what breaks it off while it goes on", () => {
  const goesOn = shown(having(1, { hearts: most - 1, binds: 10 }))!
  expect(goesOn.dataset.use).toBe("goesOn")
  expect(goesOn.textContent).toMatch(/run.*shoot/)
})
