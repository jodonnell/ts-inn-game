import { describe, expect, it } from "vitest"
import { goOut } from "@/src/game/sim/leaving"
import type { WholeState } from "@/src/game/sim/state"
import { DAY } from "@/src/outside/town/sim/hours"
import { NIGHT } from "@/src/outside/town/sim/numbers"
import { stepsIn } from "@/src/sim/clock"
import { TOWN_CONFIG as CONFIG } from "@/src/game/sim/config"
import type { Guest } from "@/src/sim/state"
import { unhunted } from "../../outside/town/sim/field"
import { after, atTime, begun, withTown } from "./days"

/* Somebody who asks for a room as nobody is there: who still waits once one is back. */

const TRIP = NIGHT.clock.most
const FALL = stepsIn(DAY.sleeps, CONFIG)

/** One has just come in, and all who play go out. */
const waitsAlone = (personality: Guest["personality"], steps: number) => {
  const now = atTime(begun(), 13 * 60)
  const guest = now.guests.find(({ plan }) => plan === "wait")!
  const guests = [
    ...now.guests.filter(({ id }) => id !== guest.id),
    { ...guest, personality, unanswered: 0, waited: null },
  ]
  const inn: WholeState = { ...now, guests }
  const out = goOut(inn, inn.town!)
  const calm = {
    ...withTown(out, { night: unhunted(out.town!.night!) }),
    yard: { ...out.yard!, foes: {} },
  }
  const later = after(calm, steps)
  return later.guests.find(({ id }) => id === guest.id)?.plan === "wait"
}

describe("who waits at the desk while one is out", () => {
  it("is still there after a whole trip, unless in a hurry", () => {
    expect(waitsAlone("ordinary", TRIP - 1)).toBe(true)
    expect(waitsAlone("easygoing", TRIP - 1)).toBe(true)
    expect(waitsAlone("hurried", TRIP - 1)).toBe(false)
  })

  it("waits even while one sleeps off a fall, if they are easygoing", () => {
    const { patience } = CONFIG.personalities.easygoing
    expect(stepsIn(patience, CONFIG)).toBeGreaterThan(FALL)
  })
})
