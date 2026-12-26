import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { buildWorld } from "@/src/sim/buildWorld"
import { CONFIG } from "@/src/sim/config"
import { innPlan, innWorld } from "@/src/sim/rooms"
import type { Seat } from "@/src/sim/seats"
import type { GameState, Guest } from "@/src/sim/state"
import { isStuck } from "@/src/sim/walking"
import { roomAt, type World } from "@/src/sim/world"
import { guestIn, morning } from "../sim/downstairs"
import { castIn, begun, playedUntil, settledIn } from "../sim/stories/playing"

/*
 * The seats of the lobby may stand elsewhere by the time a save is read. Who sits in one
 * goes along with it.
 */

const { lobby } = innPlan.rooms
const isSeat = ({ kind }: { kind: string }) =>
  ["armchair", "settee", "games"].includes(kind)
/** The inn with every seat of the lobby a bit further up. */
const later: World = buildWorld({
  ...innPlan,
  rooms: {
    ...innPlan.rooms,
    lobby: {
      ...lobby,
      furniture: lobby.furniture.map((piece) =>
        isSeat(piece) ? { ...piece, y: piece.y - 0.3 } : piece,
      ),
    },
  },
})

const read = (state: GameState, world: World = later) => {
  const saved = readSave(writeSave(state), { world })
  if (!saved.ok) throw new Error(`It doesn't open: ${saved.problem}`)
  return saved.state
}

const { helen } = CONFIG.stories.affair
const EACH = innWorld.seats.map((seat) => [seat.id, seat] as const)
const nowOf = ({ id }: Seat) => later.seats.find((seat) => seat.id === id)!

describe("a game read into an inn whose seats have moved", () => {
  const sitting = (seat: Seat, change: Partial<Guest> = {}) =>
    morning({
      change: {
        ...{ plan: "sit", doing: "sitting", seat: seat.id, place: seat.down },
        ...change,
      },
    })

  it.each(EACH)("has who sits in %s sit there still", (_, seat) => {
    const state = sitting(seat)
    expect(read(state, innWorld)).toEqual(state)
    const { down } = nowOf(seat)
    expect(down).not.toEqual(seat.down)
    expect(read(state)).toEqual(sitting(seat, { place: down }))
  })

  it.each(EACH)("has who gets up from %s do it there", (_, seat) => {
    const doing = { rises: 3, from: "seat", then: "toBed" } as const
    const state = sitting(seat, { plan: "goUp", doing })
    expect(read(state, innWorld)).toEqual(state)
    expect(guestIn(read(state)).place).toEqual(nowOf(seat).down)
  })

  it("has who sits there for a story sit there still", () => {
    const state = playedUntil(
      settledIn(
        begun("affair-3", {
          past: [
            ["affair-1", "paid"],
            ["affair-2", "told"],
          ],
        }),
        ...(["jones", "room-5", helen.comes - 1] as const),
      ),
      (state) => castIn(state, "helen")?.does === "sits",
      60,
    )
    const { seat } = castIn(state, "helen")!
    const { down } = later.seats.find(({ id }) => id === seat)!
    expect(castIn(read(state, innWorld), "helen")).toEqual(
      castIn(state, "helen"),
    )
    expect(castIn(read(state), "helen")!.place).toEqual(down)
  })

  it.each(EACH)("has who stands beside %s stand free there", (_, seat) => {
    const state = morning({ players: { ann: seat.beside, bob: seat.beside } })
    for (const { place } of read(state).players) {
      expect(isStuck(place, later.rooms.lobby, CONFIG)).toBe(false)
      expect(roomAt(later, place)).toBe("lobby")
    }
  })
})
