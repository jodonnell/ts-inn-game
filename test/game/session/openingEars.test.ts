import { describe, expect, it } from "vitest"
import { OPENING } from "@/src/game/sim/config"
import { openingInTown } from "@/src/game/sim/opening"
import type { Opening, WholeState } from "@/src/game/sim/state"
import { COUGHS, heardInOpening } from "@/src/game/session/openingEars"
import { innWorld } from "@/src/sim/rooms"
import { placeOf } from "@/src/sim/world"
import { after, withAt, withTown } from "../sim/days"

/* What is heard of the opening besides the inn's own sounds. */

const opens = openingInTown(innWorld, { seed: 5, players: ["ann"] })
const withOpening = (more: Partial<Opening>, state = opens) =>
  withTown(state, { opening: { ...state.town!.opening!, ...more } })
const heard = (before: WholeState | undefined, now: WholeState) =>
  heardInOpening(innWorld, before, now, "ann")
const names = (...of: Parameters<typeof heard>) =>
  heard(...of).map(({ name }) => name)

describe("what is heard of the opening", () => {
  it("is the power going out, once, as it begins", () => {
    expect(names(undefined, opens)).toContain("powerOut")
    expect(names(opens, after(opens, 1))).not.toContain("powerOut")
    const later = after(opens, OPENING.wakes + 20)
    expect(names(undefined, later)).not.toContain("powerOut")
  })

  it("is the lantern as it is lit", () => {
    const lit = after(opens, OPENING.wakes)
    expect(names(after(opens, OPENING.wakes - 1), lit)).toContain("lantern")
  })

  it("is each thing that is taken", () => {
    const seeks = withOpening({ at: "seeks" })
    const took = withOpening({ at: "seeks", took: ["can"] })
    expect(names(seeks, took)).toContain("takes")
    expect(names(took, took)).not.toContain("takes")
  })

  it("is the generator, louder with each door that is behind one", () => {
    const seeks = withOpening({ at: "seeks", since: 0 })
    const loudness = (room: string, marker: string) => {
      const at = withAt(seeks, placeOf(innWorld.rooms, { room, marker }))
      const all = heard(at, { ...at, ahead: (at.ahead ?? 0) + COUGHS.every })
      return all.find(({ name }) => name === "coughs")!.loudness
    }
    const all = [
      loudness("manager-room", "by-bed"),
      loudness("lobby", "hallway-door"),
      loudness("hallway", "supply-closet-door"),
      loudness("supply-closet", "entrance"),
      loudness("lean-to", "entrance"),
    ]
    expect(all[0]).toBeGreaterThan(0)
    expect(all).toEqual(all.toSorted((one, other) => one - other))
    expect(new Set(all).size).toBe(all.length)
  })

  it("is that until there is fuel in it", () => {
    const pours = withOpening({ at: "pours", since: 0 })
    const later = { ...pours, ahead: (pours.ahead ?? 0) + COUGHS.every }
    expect(names(pours, later)).toContain("coughs")
    const lights = withOpening({ at: "lights", lit: {} }, later)
    expect(names(lights, after(lights, COUGHS.every))).not.toContain("coughs")
  })

  it("is the lights of each room as they come on", () => {
    const one = withOpening({ at: "lights", lit: { lobby: 1 } })
    const two = withOpening({ at: "lights", lit: { lobby: 1, hallway: 9 } })
    expect(names(one, two)).toEqual(["lights"])
    expect(names(two, two)).toEqual([])
  })

  it("is the sign, once the picture is there", () => {
    const { lights, lasts } = OPENING.title
    const title = withOpening({ at: "title", since: opens.ahead ?? 0 })
    const heardAt = Array.from({ length: lasts - 2 }, (_, i) => i).filter((i) =>
      names(
        { ...title, ahead: (title.ahead ?? 0) + i },
        { ...title, ahead: (title.ahead ?? 0) + i + 1 },
      ).includes("sign"),
    )
    expect(heardAt).toEqual([lights - 1])
  })

  it("is nothing in any other game", () => {
    const { opening: _, ...town } = opens.town!
    void _
    const other = { ...opens, town }
    expect(names(undefined, other)).toEqual([])
    expect(names(other, after(other, 60))).toEqual([])
  })
})
