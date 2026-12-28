import { expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import { worldOf } from "@/src/sim/wings"
import { wingNewsFor } from "@/src/ui/hud/news"
import { emptyInn } from "../sim/sallysDay"

const DAY = 2

it("tells of a wing that was bought, and of none that somebody has just won back by hand", () => {
  const wings = { "east-wing": { opensOn: DAY, isOpen: true as const } }
  const morning = { ...emptyInn(DAY, CONFIG.bedtime.wakeAt), wings }
  const inn = worldOf(world, morning)
  expect(wingNewsFor(inn, morning, CONFIG)).toBe("wing")
  // Its rooms are still boarded up then.
  expect(wingNewsFor(inn, { ...morning, projects: {} }, CONFIG)).toBeNull()
})
