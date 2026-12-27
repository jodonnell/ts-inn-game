import { afterAll, describe, expect, it } from "vitest"
import { Line3, Vector3 } from "three"
import { SEAT_TOP } from "@/src/render/bathroom"
import { PLUNGES_IN } from "@/src/render/jobPoses"
import { toSpace } from "@/src/shared/render/space"
import { HEAD } from "@/src/shared/render/stance"
import { CONFIG } from "@/src/sim/config"
import { toiletOf } from "@/src/sim/jobs"
import { type GameState } from "@/src/sim/state"
import { middleOf, type Place } from "@/src/sim/world"
import { quietInn as world } from "../quietInn"
import {
  createStage,
  depthsIn,
  standsFor as standsToWork,
  watch,
} from "./atWork"
import { seenAt, shownIn } from "../shared/render/looking"
import { busyMorning } from "../sim/busyMorning"

const { stepsPerSecond, unitsPerTile } = CONFIG
/** The steps of a go, from pump to pop. */
const goSteps = PLUNGES_IN * stepsPerSecond
const start = busyMorning(world, { seed: 1, players: ["ann", "bob"] })
const [guest] = start.guests
const rooms = Object.keys(world.guestRooms)
const toiletIn = (room: string) => toiletOf(world, room)!
const doors = Object.fromEntries(
  Object.keys(start.doors).map((id) => [id, true]),
)

/** People who hold E at these places, while the toilet of this room is blocked. */
const working = (room: string, places: readonly Place[]): GameState => ({
  ...{ ...start, doors, mud: [], mice: {} },
  guests: [
    {
      ...{ ...guest, room, plan: "stay", wants: { what: "toilet", since: 0 } },
      place: world.guestRooms[room].guestDestination,
    },
  ],
  players: places.map((place, i) => ({
    ...start.players[i],
    place,
    workIn: 0,
  })),
})

/** Everywhere that one can stand to unblock it. */
const standsFor = (room: string) =>
  standsToWork(world, toiletIn(room), "toilet", (places) =>
    working(room, places),
  )

describe("someone who unblocks a toilet", () => {
  const stage = createStage(world)
  afterAll(() => stage.dispose())
  const { showAt, spotOf, handsOf, headOf } = stage
  /** How far something is from the middle of a toilet, on the floor. */
  const fromBowl = (room: string, name: string) => {
    const bowl = toSpace(middleOf(toiletIn(room)))
    const { x, z } = spotOf(name)
    return Math.hypot(x - bowl.x, z - bowl.z)
  }

  it.each(rooms)(
    "has a plunger in the bowl and both hands on it, from anywhere in %s",
    (room) => {
      const places = standsFor(room)
      expect(places.length).toBeGreaterThan(3)
      for (const place of places) {
        const state = working(room, [place])
        const at = JSON.stringify(place)
        showAt(state, stepsPerSecond)
        const heights: number[] = []
        const seen: (string | undefined)[] = []
        const names = shownIn(stage.shown())
        for (let i = 0; i < goSteps; i += 2) {
          const scene = showAt(state, 2)
          expect(fromBowl(room, "ann: plunger"), at).toBeLessThan(0.06)
          const foot = spotOf("ann: plunger")
          const [handle] = stage.named("ann: plunger").children
          const line = new Line3(
            foot,
            handle.localToWorld(new Vector3(0, 1, 0)),
          )
          for (const hand of handsOf("ann")) {
            const near = line.closestPointToPoint(hand, true, new Vector3())
            expect(hand.distanceTo(near), at).toBeLessThan(0.03)
          }
          heights.push(foot.y)
          seen.push(seenAt(scene, line.at(0.35, new Vector3())))
        }
        expect(names).not.toContain("ann: mop")
        expect(names).toContain("ann: plunger")
        expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(0.1)
        expect(seen, at).toContain("handle")
      }
    },
  )

  it("steps up to it and back again, without a jump", () => {
    const [room] = rooms
    const far = standsFor(room)
      .map((place) => ({
        place,
        off: Math.hypot(
          place.x - middleOf(toiletIn(room)).x,
          place.y - middleOf(toiletIn(room)).y,
        ),
      }))
      .toSorted((one, other) => other.off - one.off)[0].place
    const at = working(room, [far])
    const [ann] = at.players
    const resting = { ...at, players: [{ ...ann, workIn: undefined }] }
    const perStep = (2 * CONFIG.playerSpeed) / unitsPerTile
    showAt(resting, stepsPerSecond)
    const own = spotOf("ann")
    expect(own.distanceTo(new Vector3().copy(toSpace(far)))).toBeLessThan(0.01)
    let last = own
    const follow = (state: GameState) => {
      for (let i = 0; i < stepsPerSecond; i += 1) {
        showAt(state, 1)
        const now = spotOf("ann")
        expect(now.distanceTo(last)).toBeLessThan(perStep)
        last = now
      }
    }
    follow(at)
    expect(last.distanceTo(own)).toBeGreaterThan(0.3)
    follow(resting)
    expect(last.distanceTo(own)).toBeLessThan(0.01)
    expect(shownIn(showAt(resting, 0))).not.toContain("ann: plunger")
  })

  /** All through a go */
  const throughGo = (state: GameState, look: () => void) =>
    watch(stage, state, goSteps, look)

  it("leaves room for the head of a friend who helps, also from the same spot", () => {
    for (const room of rooms) {
      const places = standsFor(room)
      for (const place of places) {
        throughGo(working(room, [place, places[0]]), () => {
          const between = headOf("ann").distanceTo(headOf("bob"))
          expect(between).toBeGreaterThan(2 * HEAD.radius)
          for (const id of ["ann", "bob"]) {
            expect(fromBowl(room, `${id}: plunger`)).toBeLessThan(0.06)
          }
        })
      }
    }
  })

  it("keeps their body and head out of the toilet, all through a go", () => {
    const [room] = rooms
    const depthIn = depthsIn("toilet", toiletIn(room))
    const places = standsFor(room)
    throughGo(working(room, [places[0], places[0]]), () => {
      for (const id of ["ann", "bob"]) {
        const depths = stage.cornersOf(id).map(depthIn)
        expect(Math.max(...depths), id).toBeLessThan(0.01)
      }
    })
  })

  it("lets who plunges stay where they are drawn as a friend joins them", () => {
    const [room] = rooms
    const places = standsFor(room).toSorted((one, other) => one.x - other.x)
    const drawnAt = (state: GameState, id: string) => {
      showAt(state, stepsPerSecond)
      return spotOf(id)
    }
    for (const place of places) {
      const alone = drawnAt(working(room, [place]), "ann")
      for (const other of places) {
        const joined = drawnAt(working(room, [place, other]), "ann")
        expect(joined.distanceTo(alone)).toBeLessThan(0.01)
      }
    }
    // The other way round, as long as they come from different sides
    const [west, east] = [places[0], places[places.length - 1]]
    const both = working(room, [west, east])
    const alone = drawnAt({ ...both, players: [both.players[1]] }, "bob")
    expect(drawnAt(both, "bob").distanceTo(alone)).toBeLessThan(0.01)
  })

  it("takes turns with a friend, as there is one bowl for both", () => {
    const [room] = rooms
    const places = standsFor(room)
    const outOf = { ann: 0, bob: 0, both: 0 }
    throughGo(working(room, [places[0], places[0]]), () => {
      const [ann, bob] = ["ann", "bob"].map(
        (id) => spotOf(`${id}: plunger`).y > SEAT_TOP,
      )
      outOf.ann += Number(ann)
      outOf.bob += Number(bob)
      outOf.both += Number(ann && bob)
    })
    expect(outOf.ann).toBeGreaterThan(0)
    expect(outOf.bob).toBeGreaterThan(0)
    expect(outOf.both).toBe(0)
  })

  it("squashes the rubber cup, and stretches it as it sticks", () => {
    const [room] = rooms
    const state = working(room, standsFor(room).slice(0, 1))
    const inBowl: number[] = []
    const lengths: number[] = []
    throughGo(state, () => {
      const cup = stage.named("ann: plunger")
      if (spotOf("ann: plunger").y < SEAT_TOP) inBowl.push(cup.scale.y)
      const [handle] = cup.children
      const [foot, end] = [0, 1].map((y) =>
        handle.localToWorld(new Vector3(0, y, 0)),
      )
      lengths.push(foot.distanceTo(end))
    })
    expect(Math.min(...inBowl)).toBeLessThan(0.7)
    expect(Math.max(...inBowl)).toBeGreaterThan(1.2)
    // Its handle is of wood.
    expect(Math.max(...lengths) - Math.min(...lengths)).toBeLessThan(1e-6)
  })

  describe("splashes", () => {
    const [room] = rooms
    const state = working(room, standsFor(room).slice(0, 1))
    /** Every drop that is seen now. */
    const dropsIn = (scene: ReturnType<typeof showAt>) => {
      const drops: Vector3[] = []
      scene.traverseVisible((each) => {
        if (each.name !== "ann: drop") return
        drops.push(each.getWorldPosition(new Vector3()))
      })
      return drops
    }

    it("water about as the plunger pops out, which comes down again", () => {
      const seen: { isOut: boolean; drops: Vector3[] }[] = []
      throughGo(state, () => {
        const isOut = spotOf("ann: plunger").y > SEAT_TOP
        seen.push({ isOut, drops: dropsIn(stage.shown()) })
      })
      const popping = seen.filter(({ isOut }) => isOut)
      expect(
        Math.max(...popping.map(({ drops }) => drops.length)),
      ).toBeGreaterThan(5)
      const all = seen.flatMap(({ drops }) => drops)
      expect(Math.max(...all.map(({ y }) => y))).toBeGreaterThan(SEAT_TOP + 0.2)
      expect(Math.min(...all.map(({ y }) => y))).toBeGreaterThan(0)
      expect(seen.some(({ drops }) => drops.length === 0)).toBe(true)
    })

    it("no more once they stop, and none with reduced motion", () => {
      const [ann] = state.players
      const resting = { ...state, players: [{ ...ann, workIn: undefined }] }
      showAt(resting, stepsPerSecond)
      expect(dropsIn(stage.shown())).toEqual([])
      for (let i = 0; i < goSteps; i += 1) {
        expect(dropsIn(showAt(state, 1, true))).toEqual([])
      }
    })
  })

  it("holds the plunger still with reduced motion", () => {
    const [room] = rooms
    const state = working(room, standsFor(room).slice(0, 1))
    showAt(state, stepsPerSecond, true)
    const before = spotOf("ann: plunger")
    showAt(state, stepsPerSecond / 4, true)
    expect(spotOf("ann: plunger").distanceTo(before)).toBeLessThan(1e-6)
  })
})
