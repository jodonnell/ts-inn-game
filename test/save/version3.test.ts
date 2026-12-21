import { describe, expect, it } from "vitest"
import { readSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { frozenTick } from "../sim/frozen"
import { innOfVersion4, movedInto } from "./movedInn"
import { saidAnew } from "./saidAnew"
import saves from "./version3.json"

/*
 * Games saved by version 3, the last in which doors took you across at once, just
 * as it wrote them. Never change them: people still have such ones.
 */

const MINUTE = 60 * CONFIG.stepsPerSecond

const CLOSED = {
  "hallway/room-1": false,
  "hallway/room-2": false,
  "hallway/lobby": false,
  "lobby/manager-room": false,
}

describe.each(Object.entries(saves))("a game of version 3, %s", (_, save) => {
  const read = readSave(JSON.stringify(save))

  it("still opens, with every door closed and all else as it was", () => {
    // The rooms were where they were at version 4.
    const state = { ...save.state, doors: CLOSED } as GameState
    expect(read).toEqual({
      ok: true,
      state: saidAnew(movedInto(innOfVersion4, innWorld, state)),
      ...("game" in save && { game: save.game }),
    })
  })

  it("goes on for a minute", () => {
    let now = (read.ok ? read.state : null) as GameState
    for (let i = 0; i < MINUTE; i += 1) {
      now = frozenTick(innWorld, now)
      expect(stateOf(now, innWorld)).toBe(now)
    }
  })
})
