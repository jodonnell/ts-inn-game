import { expect, it } from "vitest"
import { inTown } from "@/src/game/sim/refuge/places"
import { beginSpotter } from "@/src/game/sim/spotter/begin"
import { isFlying, walkerOf } from "@/src/game/sim/spotter/seats"
import { tickSpotter } from "@/src/game/sim/spotter/tick"
import { STATION } from "@/src/outside/town/sim/map/twisted"
import { NO_INPUT } from "@/src/shared/sim/input"

it("whoever sits down at the desk flies, and the other one goes out", () => {
  const begun = beginSpotter({ seed: 5, players: ["p1", "p2"] })
  const { yard } = begun
  const p1 = { ...yard.fighters.p1, ...inTown(yard.map, STATION) }
  const fighters = { ...yard.fighters, p1 }
  const pressed = tickSpotter(
    { ...begun, yard: { ...yard, fighters } },
    { p1: { ...NO_INPUT, interactPressed: true } },
  )
  expect(pressed.own.p1.talk?.with).toBe("station")
  const out = tickSpotter(pressed, { p1: { ...NO_INPUT, choice: "fly" } })
  expect(out.refuge.phase).toBe("out")
  expect(walkerOf(out)).toBe("p2")
  expect(isFlying(out, "p1")).toBe(true)
})
