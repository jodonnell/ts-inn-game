import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { middleOf, type Place } from "@/src/sim/world"
import { quietInn as innWorld } from "../quietInn"
import { builtInn, find, game } from "./shownInn"
import { still } from "./still"

const hallway = innWorld.guestRooms["room-3"].hallwayEntrance
const { markers } = innWorld.rooms["manager-room"]

describe("a player asleep", () => {
  const seen = (place: Place, inBed?: number) => {
    const inn = builtInn()
    const state = game({ ann: place }, { step: 15000 })
    const [ann] = state.players
    const players = [{ ...ann, ...(inBed !== undefined && { inBed }) }]
    for (let i = 0; i <= 12; i += 1) {
      const step = state.step + (i * CONFIG.stepsPerSecond) / 4
      inn.show(still({ ...state, players, step }), "ann")
    }
    inn.scene.updateMatrixWorld()
    return find(inn.scene, "ann")
  }

  it("lies on the floor, on their back, where they fell asleep", () => {
    const { rotation, position } = seen(hallway, 0)
    expect(rotation.x).toBeCloseTo(-Math.PI / 2, 1)
    const { unitsPerTile: tile } = CONFIG
    const far = Math.hypot(
      position.x - hallway.x / tile,
      position.z - hallway.y / tile,
    )
    expect(far).toBeLessThan(1.5)
    expect(position.y).toBeLessThan(0.3)
    expect(position.y).toBeGreaterThan(0)
  })

  it("is on their feet there while they are up, and again in the morning", () => {
    expect(seen(hallway, 0).rotation.x).not.toBe(0)
    expect(seen(hallway).rotation.x).toBe(0)
  })

  it("doesn't lie beside the bed that they are in", () => {
    expect(seen(markers["by-bed"], 0).rotation.x).toBe(0)
  })

  it("lies up on a bed if that is right where they are", () => {
    const { furniture } = innWorld.rooms["manager-room"]
    const bed = furniture.find(({ kind }) => kind === "bed")!
    const { rotation, position } = seen(middleOf(bed), 0)
    expect(rotation.x).toBeCloseTo(-Math.PI / 2, 1)
    expect(position.y).toBeGreaterThan(0.3)
  })
})
