import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { innWorld as world } from "@/src/sim/rooms"
import { seatWith } from "@/src/sim/seats"
import type { GameState } from "@/src/sim/state"
import type { World } from "@/src/sim/world"
import {
  emptyEvening,
  last,
  playUntil,
  sitting,
  townIn,
} from "../sim/townNight"
import { innMovedBy, movedInto } from "./movedInn"

/* A game saved with people from the town in it: see townspeople.ts in src/sim. */

const evening = last(
  playUntil(
    emptyEvening(),
    (state) =>
      sitting(state).length > 0 &&
      townIn(state).some(({ does }) => does === "comes"),
  ),
)
const readIn = (inn: World, state: GameState): GameState => {
  const read = readSave(writeSave(state), { world: inn })
  if (!read.ok) throw new Error("It can't be read")
  return read.state
}

describe("a saved evening in the bar", () => {
  it("goes on with everybody from the town where they were", () => {
    expect(readIn(world, evening).bar).toEqual(evening.bar)
  })

  it("has them in the same spots of an inn that is laid out in another way", () => {
    const inn = innMovedBy({ x: 3, y: 2 })
    const { guests } = movedInto(world, inn, {
      ...evening,
      guests: townIn(evening).map(({ id, place }) => ({ id, place }) as never),
    })
    const people = townIn(readIn(inn, evening))
    expect(people).toHaveLength(guests.length)
    for (const { place, seat, does } of people)
      expect(
        does === "sits"
          ? seatWith(inn, seat)!.down
          : guests.find((each) => each.place.x === place.x)?.place,
      ).toEqual(place)
  })

  it("goes on without who sat in a seat that is no more", () => {
    const [{ seat, id }] = sitting(evening)
    const less = {
      ...world,
      barSeats: world.barSeats!.filter((each) => each.id !== seat),
    }
    const people = townIn(readIn(less, evening))
    expect(people.map((who) => who.id)).not.toContain(id)
    expect(people).toHaveLength(townIn(evening).length - 1)
  })
})
