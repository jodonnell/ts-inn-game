import { afterAll, describe, expect, it } from "vitest"
import { Box3, type Object3D } from "three"
import { createInnScene } from "@/src/render/innScene"
import { toSpace } from "@/src/render/space"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState, type LeakState } from "@/src/sim/state"
import { shownIn } from "./looking"

const inn = createInnScene(innWorld)
afterAll(() => inn.dispose())
const [ROOM, { leak, guestDestination, hallwayEntrance }] = Object.entries(
  innWorld.guestRooms,
).find(([, room]) => room.leak)!
const { puddle } = leak!
const { dripSteps, workSteps } = CONFIG.leak
const [PUDDLE, DROP] = [`${ROOM}: puddle`, `${ROOM}: drop`]

const game = createGame(innWorld, { seed: 1, players: ["ann"] })
const leaking = (state: LeakState, change: Partial<GameState> = {}) => ({
  ...game,
  step: 10 * dripSteps,
  players: [{ id: "ann", place: guestDestination }],
  leaks: { [ROOM]: state },
  ...change,
})
const show = (current: GameState, alpha = 0, isCalm = false) => {
  inn.show({ previous: current, current, alpha }, "ann", isCalm)
  inn.scene.updateMatrixWorld(true)
  return shownIn(inn.scene)
}
const named = (name: string): Object3D => inn.scene.getObjectByName(name)!
const DRIPS = { work: 0 }

describe("a leak in a room", () => {
  it("is there only while it drips", () => {
    expect(show(leaking(DRIPS))).toContain(PUDDLE)
    for (const state of ["notYet", "fixed"] as const) {
      const shown = show(leaking(state))
      expect(shown).not.toContain(PUDDLE)
      expect(shown).not.toContain(DROP)
    }
  })

  it("lies where a player can reach it, and dries as they work on it", () => {
    const sizeAt = (work: number) => {
      show(leaking({ work }))
      const { min, max } = new Box3().setFromObject(named(PUDDLE))
      const from = toSpace(puddle)
      const to = toSpace({
        x: puddle.x + puddle.width,
        y: puddle.y + puddle.height,
      })
      expect(min.x).toBeGreaterThan(from.x - 0.01)
      expect(min.z).toBeGreaterThan(from.z - 0.01)
      expect(max.x).toBeLessThan(to.x + 0.01)
      expect(max.z).toBeLessThan(to.z + 0.01)
      return max.x - min.x
    }
    const sizes = [0, workSteps / 2, workSteps - 1].map(sizeAt)
    expect(sizes[0]).toBeCloseTo(puddle.width / CONFIG.unitsPerTile, 1)
    expect(sizes[1]).toBeLessThan(sizes[0])
    expect(sizes[2]).toBeLessThan(sizes[1])
    // There is something to see until the end.
    expect(sizes[2]).toBeGreaterThan(sizes[0] / 5)
  })

  it("drips from over the heads of people into the puddle, again and again", () => {
    /** How high the drop is in each picture, or null while there is none. */
    const heights = Array.from({ length: 2 * dripSteps }, (_, i) => {
      const step = 10 * dripSteps + i
      const isThere = show(leaking(DRIPS, { step })).includes(DROP)
      return isThere ? named(DROP).position.y : null
    })
    expect(heights.slice(dripSteps)).toEqual(heights.slice(0, dripSteps))
    const falling = heights.slice(0, dripSteps).filter((each) => each !== null)
    expect(falling.length).toBeGreaterThan(3)
    expect(falling.length).toBeLessThan(dripSteps)
    expect(falling).toEqual(falling.toSorted((one, other) => other - one))
    expect(falling[0]).toBeGreaterThan(1.8)
    // It lands as its sound is heard: see src/session/sounds.ts.
    expect(heights[dripSteps - 1]).not.toBeNull()
    expect(heights[0]).toBeNull()
    show(leaking(DRIPS, { step: 11 * dripSteps - 1 }), 0.99)
    expect(named(DROP).position.y).toBeLessThan(0.3)
  })

  it("hangs still with reduced motion", () => {
    const heightAt = (step: number) => {
      expect(show(leaking(DRIPS, { step }), 0, true)).toContain(DROP)
      return named(DROP).position.y
    }
    expect(heightAt(1)).toBe(heightAt(dripSteps - 2))
  })
})

it("hangs no sign not to disturb on the door while its guest is up for it", () => {
  const { id } = innWorld.rooms.hallway.doors.find(
    ({ to }) => to.room === ROOM,
  )!
  const isSigned = (change: object) => {
    const guests = game.guests.map((guest) =>
      guest.room === ROOM ? { ...guest, ...change } : guest,
    )
    const players = [{ id: "ann", place: hallwayEntrance }]
    show(leaking(DRIPS, { guests, players }))
    let isThere = false
    inn.scene.traverse((object) => {
      if (object.name !== `door ${id}`) return
      const card = object.getObjectByName("do not disturb")
      if (card) isThere ||= card.visible
    })
    return isThere
  }
  expect(isSigned({})).toBe(true)
  expect(isSigned({ doing: "atDoor", says: undefined })).toBe(false)
  expect(isSigned({ doing: "standsBy", says: undefined })).toBe(false)
})
