import { expect, it } from "vitest"
import { createEars, type Sound } from "@/src/session/sounds"
import { startOfEvent } from "@/src/sim/eventStart"
import { NO_INPUT } from "@/src/sim/input"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"

const heardIn = (states: readonly GameState[]) => {
  const heard: Sound[] = []
  const listen = createEars({
    ...{ world, playerId: "ann", loop() {}, hush() {} },
    play: (sound) => heard.push(sound),
  })
  states.forEach(listen)
  return heard
}
const night = startOfEvent(world, "broken-bed", {
  ...{ seed: 1, players: ["ann", "bob"] },
})
const states = [night]
while (!states.at(-1)!.brokenBed) states.push(tick(world, states.at(-1)!, {}))

it("has the whole inn hear a bed break", () => {
  expect(heardIn(states)).toContain("slam")
  expect(heardIn(states.slice(0, -1))).not.toContain("slam")
})

it("bumps along as one drags the spare bed, but not as two carry it", () => {
  const { spare } = states.at(-1)!.brokenBed!
  const bumps = (heldBy: readonly string[]) => {
    const start = states.at(-1)!
    const moved: GameState[] = [
      {
        ...start,
        players: start.players.map((each) => ({ ...each, place: spare })),
        brokenBed: { ...start.brokenBed!, heldBy },
      },
    ]
    const go = { ...NO_INPUT, moveX: 1 } as const
    for (let i = 0; i < 60; i += 1)
      moved.push(tick(world, moved.at(-1)!, { ann: go, bob: go }))
    return heardIn(moved).filter((sound) => sound === "slam").length
  }
  expect(bumps(["ann"])).toBeGreaterThan(1)
  expect(bumps(["ann", "bob"])).toBe(0)
})
