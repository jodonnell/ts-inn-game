import { describe, expect, it } from "vitest"
import { createTrouble } from "@/src/session/trouble"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"

/** The states of so many seconds with a trouble that was asked for. */
const played = (start: GameState, name: string | null, seconds = 8) => {
  const bring = createTrouble(name)
  const states = [start]
  for (let i = 0; i < seconds * CONFIG.stepsPerSecond; i += 1)
    states.push(bring(tick(innWorld, states.at(-1)!, {})))
  return states
}
const game = createGame(innWorld, { seed: 1, players: ["p1"] })

describe("a trouble that is asked for in the dev build", () => {
  it("begins once, a few seconds into play", () => {
    const states = played(game, "smoke")
    const began = states.findIndex(({ smoke }) => smoke !== null)
    expect(began).toBeGreaterThan(CONFIG.stepsPerSecond)
    const [first, ...others] = new Set(
      states.slice(began).map(({ smoke }) => smoke?.since),
    )
    expect(first).toBe(states[began].step)
    expect(others).toEqual([])
  })

  it("waits for the opening scene to be over", () => {
    const scene = createGame(innWorld, {
      ...{ seed: 1, players: ["p1"], scene: true },
    })
    const states = played(scene, "smoke")
    expect(states.at(-1)!.playFrom).toBeNull()
    expect(states.at(-1)!.smoke).toBeNull()
  })

  it("is none if none is asked for, or one that there isn't", () => {
    for (const name of [null, "dragon"])
      expect(played(game, name).at(-1)!.smoke).toBeNull()
  })
})
