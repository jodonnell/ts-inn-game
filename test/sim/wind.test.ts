import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { isFireLow } from "@/src/sim/fire"
import type { GameState, Guest } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { frontDoorOf } from "@/src/sim/visitor"
import { gustSince, isBlownIn } from "@/src/sim/wind"
import { isOverlapping, middleOf, roomAt, type Place } from "@/src/sim/world"
import { quietInn as innWorld } from "../quietInn"
import { gameWith, IN_LOBBY, IN_ROOM_1 } from "../ui/inn"

describe("the wind", () => {
  const { wind, windBy, windOver, gustSteps, gustEvery } = CONFIG.firstDay
  const stepAt = (minute: number) =>
    stepsIn(minute - CONFIG.startMinute, CONFIG)
  const door = frontDoorOf(innWorld)!.id
  const lobby = roomAt(innWorld, innWorld.desk)
  const isBlown = (state: GameState) => state.mud.some(isBlownIn)
  /** Ann somewhere at a step, in a clean inn with a good fire. */
  const annIn = (place: Place, step: number): GameState => ({
    ...gameWith({ ann: { place } }, { step }),
    ...{ mud: [], fire: { fed: wind - 1, work: 0 } },
  })
  const play = (start: GameState, steps: number) => {
    const states = [start]
    for (let i = 0; i < steps; i += 1)
      states.push(tick(innWorld, states.at(-1)!, {}))
    return states
  }
  const states = play(annIn(IN_LOBBY, stepAt(wind) - 5), gustSteps + 10)
  const blown = states.findIndex(isBlown)
  const [before, after] = [states[blown - 1], states[blown]]

  it("rises for a moment for who is in the lobby, and throws the front door open", () => {
    const rises = states.findIndex(({ wind }) => wind !== null)
    expect(states[rises].step).toBeGreaterThanOrEqual(stepAt(wind))
    expect(blown - rises).toBe(gustSteps)
    expect(before.doors[door]).toBeFalsy()
    expect(after.doors[door]).toBe(true)
  })

  it("waits for somebody to come into the lobby", () => {
    const start = annIn(IN_ROOM_1, stepAt(wind) - 5)
    const away = play(start, 3 * gustSteps).at(-1)!
    expect(away.wind).toBeNull()
    expect(isBlown(away)).toBe(false)
    const players = away.players.map((ann) => ({ ...ann, place: IN_LOBBY }))
    expect(isBlown(play({ ...away, players }, gustSteps + 2).at(-1)!)).toBe(
      true,
    )
  })

  /** A guest on their way out, in front of the door. */
  const leaving = (state: GameState): GameState => {
    const [guest] = gameWith({ ann: { place: IN_LOBBY } }).guests
    const { x, y } = innWorld.rooms[lobby].markers["front-door"]
    const goes: Guest = { ...guest, place: { x, y }, plan: "leave" }
    return { ...state, guests: [goes] }
  }

  it("never blows unseen, however late it gets", () => {
    const away = play(annIn(IN_ROOM_1, stepAt(windBy) - 5), gustSteps + 10)
    expect(away.at(-1)!.wind).toBeNull()
    const start = annIn(IN_LOBBY, stepAt(windBy) + 100)
    expect(isBlown(play(start, gustSteps + 10).at(-1)!)).toBe(true)
  })

  it("doesn't come any more once it would hardly blow before it is over", () => {
    const late = annIn(IN_LOBBY, stepAt(windOver) - gustEvery)
    expect(play(late, gustSteps + 10).at(-1)!.wind).toBeNull()
  })

  it("waits for the guests in the doorway only so long", () => {
    const start = leaving(annIn(IN_LOBBY, stepAt(windBy) - 5))
    expect(isBlown(play(start, gustSteps + 10).at(-1)!)).toBe(true)
  })

  /** The states from one in which Ann has just shut the front door. */
  const shutIn = (state: GameState, steps: number) =>
    play({ ...state, doors: { ...state.doors, [door]: false } }, steps)

  it("blows the door open once more after somebody has shut it, and then is over", () => {
    const again = shutIn(after, gustSteps + 2)
    expect(again.some(({ doors }) => !doors[door])).toBe(true)
    expect(again.at(-1)!.doors[door]).toBe(true)
    expect(again.at(-1)!.wind?.over).toBeUndefined()
    const shut = shutIn(again.at(-1)!, 3 * gustEvery)
    expect(shut.at(-1)!.doors[door]).toBe(false)
    expect(shut.at(-1)!.wind?.over).toBeDefined()
    // One more bang, but no more mud
    const mud = (state: GameState) => state.mud.filter(isBlownIn).length
    expect(mud(shut.at(-1)!)).toBe(mud(after))
  })

  it("is over by itself at last, if nobody shuts the door", () => {
    const late = { ...after, step: stepAt(windOver) - 1 }
    expect(late.wind?.over).toBeUndefined()
    expect(tick(innWorld, late, {}).wind?.over).toBeDefined()
  })

  it("doesn't rise while a guest is on their way through the front door", () => {
    const start = leaving(annIn(IN_LOBBY, stepAt(wind) - 5))
    const all = play(start, 60 * CONFIG.stepsPerSecond)
    const isOut = ({ guests }: GameState) =>
      guests.every(
        ({ place, through }) => !through && roomAt(innWorld, place) !== lobby,
      )
    const rises = all.findIndex(({ wind }) => wind !== null)
    expect(rises).toBeGreaterThan(5)
    expect(isOut(all[rises])).toBe(true)
  })

  it("lets no guest shut the door that it blows open", () => {
    const start = leaving({
      ...annIn(IN_LOBBY, stepAt(wind) + 10),
      wind: { blows: stepAt(wind) + 13 },
    })
    const all = play(start, 60 * CONFIG.stepsPerSecond)
    const blows = all.findIndex(({ step }) => step > stepAt(wind) + 13)
    expect(all.at(-1)!.guests).toEqual([])
    expect(all.slice(blows).every(({ doors }) => doors[door])).toBe(true)
  })

  it("comes in gusts for as long as the door is open", () => {
    const gustsIn = (all: readonly GameState[]) =>
      new Set(all.flatMap((state) => gustSince(state, CONFIG) ?? [])).size
    expect(gustsIn(states)).toBe(1)
    expect(gustsIn(play(after, 3 * gustEvery + 5))).toBe(4)
    const over = { ...after, wind: { ...after.wind!, over: after.step } }
    expect(gustsIn(play(over, 3 * gustEvery))).toBe(0)
  })

  it("has the player nearest to it call out as it comes in, and as it is shut out", () => {
    const saysIn = ({ players }: GameState) => players[0].said?.choice
    expect(saysIn(after)).toBe("theDoor")
    const again = shutIn(after, gustSteps + 2).at(-1)!
    expect(saysIn(shutIn(again, 2).at(-1)!)).toBe("andStayShut")
  })

  it("blows mud over the lobby, where it can be got at, and puts the fire out", () => {
    expect(isFireLow(before, CONFIG)).toBe(false)
    expect(isFireLow(after, CONFIG)).toBe(true)
    const mud = after.mud.filter(isBlownIn)
    expect(mud.length).toBeGreaterThan(3)
    const { furniture } = innWorld.rooms[lobby]
    for (const [i, patch] of mud.entries()) {
      expect(roomAt(innWorld, middleOf(patch))).toBe(lobby)
      const others = [...furniture, ...mud.slice(i + 1)]
      expect(others.some((each) => isOverlapping(each, patch))).toBe(false)
    }
  })

  it("can be saved and loaded as it rises, and once it has blown", () => {
    for (const state of [before, after])
      expect(stateOf(JSON.parse(JSON.stringify(state)), innWorld)).toEqual(
        state,
      )
    const later = after.step + gustSteps + 1
    const { blows } = after.wind!
    for (const wind of [
      { blows: later },
      { blows, again: later },
      { blows, over: later },
    ])
      expect(stateOf({ ...after, wind }, innWorld)).toBeNull()
  })
})
