import { describe, expect, it } from "vitest"
import { readSave } from "@/src/save/format"
import { placedInInn } from "@/src/save/byRoom"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { frozenTick } from "../sim/frozen"
import { saidAnew } from "./saidAnew"
import saves from "./version5.json"

/*
 * Games saved by version 5, the last in which a talk didn't say since when its
 * line was said, just as it wrote them. Never change them: people still have
 * such ones.
 */

const MINUTE = 60 * CONFIG.stepsPerSecond

describe.each(Object.entries(saves))("a game of version 5, %s", (_, save) => {
  const read = readSave(JSON.stringify(save))

  it("still opens, with each line said anew from then, and all else as it was", () => {
    expect(read).toEqual({
      ok: true,
      state: placedInInn(innWorld)(saidAnew(save.state)),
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
