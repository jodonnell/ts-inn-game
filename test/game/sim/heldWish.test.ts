import { expect, it } from "vitest"
import { eventInTown } from "@/src/game/sim/events/tryOut"
import { CONFIG } from "@/src/sim/config"
import { toiletOf } from "@/src/sim/jobs"
import { innWorld } from "@/src/sim/rooms"
import { after, pressing, until, withAt } from "./days"

/* What a guest called about can be seen to while the town keeps them: see held.ts. */

it("has a toilet mended whose guest is lost out there", () => {
  const lost = until(
    eventInTown(innWorld, { seed: 5, players: ["ann"], event: "went-out" }),
    ({ town }) => town!.events?.wentOut?.does === "isOut",
  )
  const { who } = lost.town!.events!.wentOut!
  const { room } = lost.guests.find(({ id }) => id === who)!
  const called = {
    ...lost,
    guests: lost.guests.map((guest) =>
      guest.id === who
        ? { ...guest, wants: { what: "toilet" as const, since: lost.step } }
        : guest,
    ),
  }
  const { x, y, width, height } = toiletOf(innWorld, room!)!
  const at = withAt(called, {
    x: x + width / 2,
    y: y + height + CONFIG.playerHalfSize + 1,
  })
  const holding = {
    ann: { ...pressing, interactPressed: false, interactHeld: true },
  }
  const wantsOf = (state: typeof at) =>
    state.guests.find(({ id }) => id === who)!.wants
  const pressed = after(at, 1, { ann: { ...pressing, interactHeld: true } })
  const some = after(pressed, CONFIG.toilet.workSteps / 2, holding)
  expect(wantsOf(some)).toMatchObject({ what: "toilet" })
  expect(wantsOf(some)).toHaveProperty("work")
  const done = after(some, CONFIG.toilet.workSteps, holding)
  expect(wantsOf(done)).toBeUndefined()
  // They are still out there.
  expect(done.guests.find(({ id }) => id === who)!.plan).toBe("out")
})
