import { describe, expect, it } from "vitest"
import { BOX } from "@/src/sim/boxOnDesk"
import { MINUTES_PER_DAY, timeOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { KEEPSAKES, keepsakeIdOf } from "@/src/sim/keepsakes"
import { lyingAt } from "@/src/sim/loose"
import { stepPriscilla } from "@/src/sim/priscilla"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { whereItGoes } from "@/src/sim/whereTo"
import { outsideOf } from "@/src/sim/priscilla"
import { priscillasEvening } from "./stagedEvening"

/*
 * What a guest gives away and wants back, on a day on which somebody else's mother is in a
 * box on the desk: she is none of that.
 */

const evening = priscillasEvening(world, { seed: 1, players: ["ann"] })
const her = evening.guests.find(
  ({ look, room }) => room !== null && look === CONFIG.keepsakes.look,
)!
const lying = lyingAt(outsideOf(world, her.room!), CONFIG.mother.size)
const DAY_AGO = MINUTES_PER_DAY
const NOW = Math.floor(timeOf(evening, CONFIG))

/** She has laid all of hers out so many minutes ago, and these are left. */
const laidOut = (
  ago: number,
  ids: readonly string[],
  wants?: true,
): GameState => ({
  ...evening,
  priscilla: {
    ...{ guest: her.id, took: [], since: NOW - ago },
    ...(wants && { wants }),
  },
  keepsakes: Object.fromEntries(ids.map((id) => [id, lying])),
})

describe("the box on an evening on which a guest gives things away", () => {
  it("is taken by nobody who may help themselves", () => {
    const { takenAfter } = CONFIG.keepsakes
    const isTaken = (id: string) =>
      stepPriscilla(world, laidOut(takenAfter, [id]), CONFIG).guests.some(
        ({ pottersTo }) => pottersTo !== undefined,
      )
    expect(isTaken(keepsakeIdOf(KEEPSAKES[0]))).toBe(true)
    expect(isTaken(BOX)).toBe(false)
  })

  it("doesn't keep her from having all of hers back, and stays where it is", () => {
    const over = stepPriscilla(world, laidOut(DAY_AGO, [BOX], true), CONFIG)
    expect(over.priscilla).toBeUndefined()
    expect(over.keepsakes).toEqual({ [BOX]: lying })
  })

  it("isn't what players are sent to fetch", () => {
    const wayTo = (id: string) => {
      const at = lyingAt(world.desk, CONFIG.mother.size)
      const state = {
        ...laidOut(DAY_AGO, [], true),
        keepsakes: { [id]: at },
      }
      const [ann] = state.players
      const away = { ...ann, place: outsideOf(world, her.room!) }
      return whereItGoes(world, { ...state, players: [away] }, away, CONFIG)
    }
    expect(wayTo(keepsakeIdOf(KEEPSAKES[0])).door).not.toBeNull()
    expect(wayTo(BOX)).toEqual({ goals: [], door: null })
  })
})
