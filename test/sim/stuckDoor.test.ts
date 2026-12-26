import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT } from "@/src/shared/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { isInReach } from "@/src/sim/reach"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { isStuckDoorSeen } from "@/src/sim/stuckDoor"
import { tick } from "@/src/sim/tick"
import { isOverlapping, middleOf, type Junk } from "@/src/sim/world"
import { emptyInn } from "./sallysDay"
import { HOUR } from "./saturday"

/*
 * The other door of the cellar, which leads nowhere yet: see stuckDoor.ts.
 */

const cellar = world.rooms[world.cellar!]
const door = cellar.stuckDoor!
const all = cellar.junk!
const before = all.filter((piece) => isOverlapping(piece, door))
const others = all.filter((piece) => !before.includes(piece))
const half = Math.ceil(all.length / 2)

const without = (gone: readonly Junk[]): GameState["junk"] =>
  Object.fromEntries(gone.map(({ id }) => [id, "gone" as const]))
const inn = (
  junk: GameState["junk"],
  place = middleOf(door),
  names = ["ann"],
): GameState => ({
  ...emptyInn(CONFIG.cellar.opensOn, 12 * HOUR),
  players: names.map((id) => ({ id, place })),
  junk,
})
const tapOf = (state: GameState) =>
  interactionsOf(world, state, state.players[0], CONFIG).tap
const press = { ...NO_INPUT, interactPressed: true }

describe("the other door of the cellar", () => {
  it("is across from the first, with junk before it, and no way for anybody", () => {
    const [first] = cellar.doors
    expect(first.facing ?? "south").toBe("south")
    expect(door.facing).toBe("north")
    expect(before.length).toBeGreaterThan(0)
    expect(cellar.doors).toHaveLength(1)
  })

  it("comes into view with half of the junk gone, whichever that is", () => {
    for (const from of [others, others.toReversed()]) {
      const isSeen = (count: number) =>
        isStuckDoorSeen(world, inn(without(from.slice(0, count))))
      expect(isSeen(0)).toBe(false)
      expect(isSeen(half - 1)).toBe(false)
      expect(isSeen(half)).toBe(true)
    }
  })

  it("is in view too for who has dug straight to it", () => {
    expect(before.length).toBeLessThan(half)
    expect(isStuckDoorSeen(world, inn(without(before)))).toBe(true)
    expect(isStuckDoorSeen(world, inn(without(before.slice(1))))).toBe(false)
  })

  it("is only tried once nothing stands before it any more", () => {
    expect(tapOf(inn(without(others)))?.kind).not.toBe("tryStuckDoor")
    expect(tapOf(inn(without(all)))).toEqual({ kind: "tryStuckDoor" })
    const { entrance } = cellar.markers
    expect(isInReach(entrance, door, CONFIG)).toBe(false)
    expect(tapOf(inn(without(all), entrance))?.kind).not.toBe("tryStuckDoor")
  })

  it("is stuck for all who try it, who say so, and it stays shut", () => {
    const start = inn(without(all), middleOf(door), ["ann", "bob"])
    let state = tick(world, start, { ann: press, bob: press })
    expect(state.players.map(({ said }) => said?.choice)).toEqual([
      "doorIsStuck",
      "doorIsStuck",
    ])
    expect(state.doors).toEqual(start.doors)
    expect(stateOf(state, world)).toBe(state)
    // Whoever goes on trying doesn't begin anew each time.
    const { said } = state.players[0]
    state = tick(world, state, {})
    state = tick(world, state, { ann: press })
    expect(state.players[0].said).toEqual(said)
  })
})
