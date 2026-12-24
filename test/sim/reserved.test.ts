import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { MASTER_BEDROOM } from "@/src/sim/dialogue"
import { interactionsOf } from "@/src/sim/interaction"
import { isReserved } from "@/src/sim/reserved"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import { keepPromises, toldTo } from "@/src/sim/talking"
import { at, DAY, HOUR } from "./saturday"
import { otherRoomFor } from "@/src/sim/freeRooms"

const NOON = 12 * HOUR
const game = createGame(world, { seed: 1, players: ["ann"] })
/** Not the first guest, who can only be told that their room is to be cleaned. */
const walkIn: Guest = {
  ...game.guests.find(({ plan }) => plan === "wait")!,
  id: "walk-in",
}

/** Nobody there but the walk-in and those who have these rooms, and all is made up. */
const inn = (minutes: number, taken: readonly string[] = []): GameState => {
  const others = taken.map((room): Guest => ({
    ...{ ...walkIn, id: room, plan: "stay", room },
    place: world.guestRooms[room].guestDestination,
  }))
  return at(
    {
      ...{ ...game, guests: [walkIn, ...others] },
      keys: Object.fromEntries(
        Object.keys(world.guestRooms).map((room) => [
          room,
          taken.includes(room) ? { kind: "guest", id: room } : "rack",
        ]),
      ),
      fixtures: Object.fromEntries(
        Object.keys(game.fixtures).map((id) => [id, { done: true, work: 0 }]),
      ),
      litter: Object.fromEntries(
        Object.keys(game.litter).map((id) => [id, { kind: "putAway" }]),
      ),
    },
    minutes,
  )
}
const OTHERS = Object.keys(world.guestRooms).filter(
  (room) => room !== MASTER_BEDROOM,
)

/** What E does right at the hook of the master bedroom's key. */
const atItsHook = (state: GameState) => {
  const { x, y, width, height } = world.guestRooms[MASTER_BEDROOM].keySlot
  const place = { x: x + width / 2, y: y + height + CONFIG.playerHalfSize }
  return interactionsOf(world, state, { id: "ann", place }, CONFIG).tap
}
/** The answers that the walk-in can be given. */
const answers = (state: GameState) => {
  const talk = { guest: walkIn.id, line: "needsRoomAgain", since: 0 } as const
  const players = [{ id: "ann", place: world.desk, talk }]
  return toldTo(world, { ...state, players }, "ann")!.choices
}

describe("the master bedroom, which is reserved for the first evening", () => {
  it("is so all of the first day, and no other room is, or later", () => {
    expect(isReserved(world, inn(NOON), MASTER_BEDROOM)).toBe(true)
    expect(isReserved(world, inn(DAY + HOUR), MASTER_BEDROOM)).toBe(true)
    expect(isReserved(world, inn(DAY + NOON), MASTER_BEDROOM)).toBe(false)
    for (const room of OTHERS)
      expect(isReserved(world, inn(NOON), room)).toBe(false)
  })

  it("keeps its key on its hook until the next day", () => {
    const key = { kind: "takeKey", room: MASTER_BEDROOM }
    expect(atItsHook(inn(NOON, OTHERS))).toBeNull()
    expect(atItsHook(inn(DAY + NOON, OTHERS))).toEqual(key)
  })

  it("can't be offered until then, in any way", () => {
    const offers = ["offerMaster", "letThemChoose"]
    expect(answers(inn(NOON))).toEqual(["offerRoom5", "noRoomTonight"])
    expect(answers(inn(DAY + NOON))).toEqual(expect.arrayContaining(offers))
    expect(otherRoomFor(world, inn(NOON, OTHERS))).toBeNull()
    expect(otherRoomFor(world, inn(DAY + NOON, OTHERS))).toBe(MASTER_BEDROOM)
  })

  it("is no room to wait for, once others have all the rest", () => {
    const promised = (minutes: number) => {
      const state = inn(minutes, OTHERS)
      const [first, ...rest] = state.guests
      const guests = [{ ...first, answer: "given" as const }, ...rest]
      return keepPromises(world, { ...state, guests }, state).guests[0].answer
    }
    expect(promised(NOON)).toBe("letDown")
    expect(promised(DAY + NOON)).toBe("given")
  })
})
