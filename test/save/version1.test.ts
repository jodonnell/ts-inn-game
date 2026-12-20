import { describe, expect, it } from "vitest"
import { readSaveCode } from "@/src/save/code"
import { readSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { frozenTick } from "../sim/frozen"
import saves from "./version1.json"

/*
 * Games saved by version 1, which was the first one out, just as it wrote them.
 * They can't be made again, so never change them: people still have such ones.
 */

/** A save code of version 1, of a game with a friend. */
const CODE =
  "INN1-eJx1kV1rwjAUhv_Le32EpHY6czc2ZB84tjHmmHgRbZTStClNqhbJfx9prciGd-czz3veHLFTlU1NAcEJ1kmnII6wTpUQfBwTSi2baWVyCEaoZJGEkHd1VVmIxRFpAoGSo62u2xdyWUJAm9WqAeEAMRkxRmgg-CRizBOc1FmY3NbKOghYIzOVDLqUoNNCQWCfaj2XqYP31IOi_6DKmHwQdaQ4YifUMGYtam-q7KmAYH5J2KQHV1fKhuWVSgY8BIkJNFfVqpsOs9S2o-ttrWR2ub6R2p4HOPeekKmmBbX6eBAq1xmo13vKPSGvE4jFkjo7Lmz9Y8t1g_moPzsa30RBX6llESwM9nVIiKLWmpCbnUrOgrUxWUgZYa9cf6dNi7WaBVmtbaVsclW0ypaesJV5-J73l-HX-Octmn3Hn5OP-f3o8fn24XV6B_8L8h65ZQ"

describe.each(Object.entries(saves))("a game of version 1, %s", (_, save) => {
  const read = readSave(JSON.stringify(save))
  const state = read.ok ? read.state : null

  it("still opens, with nothing in it lost, and nothing on the floors", () => {
    expect(read).toEqual({
      ok: true,
      state: {
        ...save.state,
        guests: save.state.guests.map((guest) => ({ ...guest, asked: false })),
        litter: {
          ...{ "towels-1": false, "pillow-1": false },
          ...{ "bottle-1": false, "tray-1": false },
        },
      },
      ...("game" in save && { game: save.game }),
    })
  })

  it("goes on for a minute", () => {
    let now: GameState = state!
    for (let i = 0; i < 60 * CONFIG.stepsPerSecond; i += 1) {
      now = frozenTick(innWorld, now)
      expect(stateOf(now, innWorld)).toBe(now)
    }
  })
})

it("has a guest settle in who was on the way to room 2, once it is dry", () => {
  const read = readSave(
    JSON.stringify(saves["alone, as the guest walks to room 2"]),
  )
  let now = (read as { state: GameState }).state
  now = {
    ...now,
    fixtures: { ...now.fixtures, "leak-1": { done: true, work: 0 } },
  }
  for (let i = 0; i < 60 * CONFIG.stepsPerSecond; i += 1) {
    now = frozenTick(innWorld, now)
  }
  expect(now.guests).toMatchObject([{ plan: "stay", room: "room-2" }])
})

it("still reads a code of version 1", async () => {
  const save = saves["together, as the guest will wait"]
  expect(await readSaveCode(CODE)).toEqual({
    ...readSave(JSON.stringify(save)),
    ok: true,
  })
})
