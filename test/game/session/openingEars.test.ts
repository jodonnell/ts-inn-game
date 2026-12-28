import { describe, expect, it } from "vitest"
import { OPENING, TOWN_CONFIG } from "@/src/game/sim/config"
import { openingInTown } from "@/src/game/sim/opening"
import type { Opening, WholeState } from "@/src/game/sim/state"
import {
  COUGHS,
  heardInOpening,
  type OpeningNoise,
} from "@/src/game/session/openingEars"
import { GAME_NAME } from "@/src/ui/gameName"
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
  it("is the power going out, once, after they have been seen asleep", () => {
    const all = Array.from({ length: OPENING.wakes + 20 }, (_, i) =>
      after(opens, i),
    )
    const heardAt = all.flatMap((state, i) =>
      names(all[i - 1], state).includes("powerOut") ? [i] : [],
    )
    expect(heardAt).toEqual([OPENING.fails])
    expect(OPENING.fails).toBeGreaterThan(2 * TOWN_CONFIG.stepsPerSecond)
  })

  it("isn't the power for who joins later", () => {
    const later = after(opens, OPENING.fails + 5)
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
      const all = heard(at, { ...at, step: at.step + COUGHS.every })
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
    const later = { ...pours, step: pours.step + COUGHS.every }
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

  it("is each letter of the sign, and then all of it", () => {
    const { lights, letters, blazes, lasts } = OPENING.title
    const title = withOpening({ at: "title", since: opens.step })
    const heardAt = (noise: OpeningNoise) =>
      Array.from({ length: lasts - 2 }, (_, i) => i + 1).filter((i) =>
        names(
          { ...title, step: title.step + i - 1 },
          { ...title, step: title.step + i },
        ).includes(noise),
      )
    expect(heardAt("letter")).toEqual(
      [...GAME_NAME].map((_, i) => lights + i * letters),
    )
    expect(heardAt("sign")).toEqual([blazes])
  })

  it("is nothing in any other game", () => {
    const { opening: _, ...town } = opens.town!
    void _
    const other = { ...opens, town }
    expect(names(undefined, other)).toEqual([])
    expect(names(other, after(other, 60))).toEqual([])
  })
})
