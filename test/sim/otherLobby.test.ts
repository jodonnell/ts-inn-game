import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { DIALOGUE } from "@/src/sim/dialogue"
import { interactionsOf } from "@/src/sim/interaction"
import { moneyOf } from "@/src/sim/money"
import {
  CALLS,
  callerAt,
  IT_IS,
  LINES_OF,
  meetInLobby,
  OTHER_INNS,
  WAITS,
  waiterAt,
} from "@/src/sim/otherLobby"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { stepsInside } from "@/src/sim/stranger"
import { asSeen } from "@/src/sim/uproar"
import { distance, roomAt } from "@/src/sim/world"
import { answered, minutes, onLine, waitingInLobby } from "./otherLobbyDay"
import {
  beforeShoe,
  beside,
  isRinging,
  placed,
  playUntil,
  step,
} from "./shoeDay"
import { playerOf, PRESS } from "./states"

const { otherLobby: rules } = CONFIG
const HALL = Object.values(world.guestRooms)[0].hallwayEntrance
const tapOf = (state: GameState, id = "ann") =>
  interactionsOf(world, state, playerOf(state, id), CONFIG).tap
const isOffPhone = (state: GameState) => !playerOf(state).talk
const isWaiting = (state: GameState) =>
  waiterAt(world, state, CONFIG)?.does === "waits"
const seenIds = (state: GameState) =>
  asSeen(world, state, CONFIG).guests.map(({ id }) => id)

describe("the dialogue with who is in another lobby", () => {
  it("has the one right inn, and only that, end the matter", () => {
    for (const inn of OTHER_INNS)
      for (const line of [LINES_OF[inn].sees, LINES_OF[inn].hears]) {
        const { choices } = DIALOGUE[line]
        for (const other of OTHER_INNS)
          expect(choices.find(({ id }) => id === IT_IS[other])?.next).toBe(
            other === inn ? "readsTheSign" : "signSaysNo",
          )
      }
  })

  it("asks for a clue before anybody can guess", () => {
    for (const { first, again } of Object.values(LINES_OF))
      for (const line of [first, again])
        expect(DIALOGUE[line].choices.map(({ id }) => id)).toEqual([
          ...["whatDoYouSee", "whatDoYouHear"],
        ])
  })
})

describe("somebody who waits in the lobby", () => {
  it("comes in for that, and isn't there twice", () => {
    const begun = meetInLobby(world, beforeShoe(), CONFIG)
    expect(begun.otherLobby).toMatchObject({ since: begun.step })
    expect(OTHER_INNS).toContain(begun.otherLobby!.inn)
    const [one, other] = begun.otherLobby!.looks
    expect(one).not.toBe(other)
    expect(meetInLobby(world, begun, CONFIG)).toBe(begun)
    expect(begun.otherLobby!.ringsAt).toBeDefined()
  })

  it("says so once they are there, and is seen, but is no guest", () => {
    const there = step(playUntil(waitingInLobby(), isWaiting))
    expect(there.otherLobby?.says?.line).toBe("meetsInLobby")
    expect(seenIds(there)).toContain(WAITS)
    expect(there.guests.map(({ id }) => id)).not.toContain(WAITS)
    expect(stateOf(there, world)).toBe(there)
  })

  /** They have waited for so many minutes. */
  const waited = (count: number, other = {}) => {
    const start = waitingInLobby(other)
    const since = start.step - minutes(count) - stepsInside(world, CONFIG)
    return {
      ...start,
      otherLobby: { ...start.otherLobby!, since },
    }
  }

  it("gets worried, and can be calmed once, to stay longer", () => {
    const worried = step(waited(rules.worriesAfter + 10))
    expect(worried.otherLobby?.says?.line).toBe("worriesInLobby")
    const at = waiterAt(world, worried, CONFIG)!.place
    const near = placed(worried, beside(at))
    expect(tapOf(near)).toEqual({ kind: "calmWaiting" })
    const calmed = step(near, { ann: PRESS })
    expect(calmed.otherLobby).toMatchObject({
      ...{ asked: true, says: { line: "staysInLobby" } },
    })
    expect(playerOf(calmed).said?.choice).toBe("weWillFindThem")
    expect(tapOf(step(calmed))?.kind).not.toBe("calmWaiting")
    expect(stateOf(calmed, world)).toBe(calmed)
  })

  it("gives up at last, later if calmed, and is gone for good", () => {
    const over = rules.waits + 10
    const leaves = step(waited(over))
    expect(leaves.otherLobby).toMatchObject({
      ...{ left: leaves.step, says: { line: "leavesLobby" } },
    })
    expect(step(waited(over, { asked: true })).otherLobby?.left).toBeUndefined()
    expect(stateOf(leaves, world)).toBe(leaves)
    const gone = playUntil(leaves, ({ otherLobby }) => !otherLobby)
    expect("otherLobby" in gone).toBe(false)
    expect(moneyOf(gone)).toBe(moneyOf(leaves))
    expect(isRinging(gone)).toBe(false)
  })
})

describe("the call from another lobby", () => {
  it("is taken like any other, and says where they are not", () => {
    for (const inn of OTHER_INNS) {
      const { talk } = playerOf(onLine({ inn }))
      expect(talk).toMatchObject({ guest: CALLS, line: LINES_OF[inn].first })
    }
    const lost = onLine({ lost: 1 })
    expect(playerOf(lost).talk?.line).toBe(LINES_OF.mill.again)
    expect(stateOf(lost, world)).toBe(lost)
  })

  it("has them come over once they are told which inn it is", () => {
    const clue = answered(onLine(), "whatDoYouSee")
    expect(playerOf(clue).talk?.line).toBe(LINES_OF.mill.sees)
    const told = playUntil(
      answered(clue, IT_IS.mill),
      ({ otherLobby }) => otherLobby?.found !== undefined,
    )
    expect(told.otherLobby).toMatchObject({ says: { line: "isInAnother" } })
    expect(told.otherLobby?.ringsAt).toBeUndefined()
    expect(stateOf(told, world)).toBe(told)
    expect(playUntil(told, isOffPhone).otherLobby?.found).toBe(
      told.otherLobby?.found,
    )
  })

  it("comes again after a wrong inn, as often as it takes", () => {
    const lost = playUntil(
      answered(answered(onLine(), "whatDoYouHear"), IT_IS.stag),
      ({ otherLobby }) => otherLobby?.lost !== undefined,
    )
    expect(lost.otherLobby?.lost).toBe(1)
    const over = playUntil(lost, isOffPhone)
    expect(over.otherLobby).toMatchObject({ lost: 1 })
    expect(over.otherLobby?.missed).toBeUndefined()
    expect(stateOf(over, world)).toBe(over)
    const again = playUntil(over, isRinging)
    expect(again.phone.rings?.by).toBe(CALLS)
  })

  it("isn't over for who hangs up with nothing said, or hears it ring", () => {
    const clue = playUntil(onLine(), isOffPhone)
    expect(clue.otherLobby?.missed).toBe(1)
    expect(clue.otherLobby?.ringsAt).toBeDefined()
  })
})

describe("the two of them", () => {
  const found = (lost?: number) => {
    const start = waitingInLobby(
      { found: 0, ...(lost && { lost }) },
      { ann: HALL },
    )
    const since = start.step - minutes(rules.comesAfter)
    return {
      ...start,
      otherLobby: {
        ...{ ...start.otherLobby!, found: since, since: since - minutes(20) },
        says: { line: "isInAnother" as const, since },
      },
    }
  }
  const isMet = ({ otherLobby }: GameState) => otherLobby?.met !== undefined

  it("meet in the lobby, not in the same spot, and leave together", () => {
    const met = playUntil(found(), isMet)
    expect(stateOf(met, world)).toBe(met)
    const [one, other] = [waiterAt, callerAt].map(
      (at) => at(world, met, CONFIG)!.place,
    )
    expect(distance(one, other)).toBeGreaterThan(CONFIG.unitsPerTile)
    expect(roomAt(world, one)).toBe(roomAt(world, other))
    expect(seenIds(met)).toEqual(expect.arrayContaining([WAITS, CALLS]))
    const gone = playUntil(met, ({ otherLobby }) => !otherLobby)
    expect(stateOf(gone, world)).toBe(gone)
  })

  it("pay for it, and less if one was sent astray", () => {
    const paid = (lost?: number) => {
      const start = found(lost)
      return moneyOf(playUntil(start, isMet)) - moneyOf(start)
    }
    expect(paid()).toBe(rules.tip)
    expect(paid(1)).toBe(rules.tipIfLost)
  })

  it("aren't given up on while one is on the way", () => {
    const start = found()
    const long = {
      ...start,
      otherLobby: {
        ...start.otherLobby,
        since: Math.max(0, start.step - minutes(rules.waits + 30)),
      },
    }
    expect(step(long).otherLobby?.left).toBeUndefined()
  })
})

describe("a save with somebody in the lobby", () => {
  it.each([
    ["who waits", waitingInLobby()],
    ["who is lost", waitingInLobby({ lost: 2, missed: 1, asked: true })],
    ["who is found", waitingInLobby({ found: 1 })],
  ] as const)("has it as it is: %s", (_, state) => {
    expect(stateOf(state, world)).toBe(state)
    expect(readSave(writeSave(state), { world })).toMatchObject({
      ...{ ok: true, state: { otherLobby: state.otherLobby } },
    })
  })

  it("is refused with what can't be", () => {
    const state = waitingInLobby()
    const { otherLobby } = state
    for (const wrong of [
      { ...otherLobby, inn: "castle" },
      { ...otherLobby, since: state.step + 1 },
      { ...otherLobby, met: 1 },
      { ...otherLobby, found: 1 },
    ])
      expect(
        stateOf({ ...state, otherLobby: wrong } as never, world),
      ).toBeNull()
  })
})
