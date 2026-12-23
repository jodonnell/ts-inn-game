import { afterAll, describe, expect, it } from "vitest"
import { Box3, Line3, Mesh, Raycaster, Vector3, type SkinnedMesh } from "three"
import { JOINTS } from "@/src/render/figures"
import { FURNITURE } from "@/src/render/furniture"
import { createInnScene, type InnScene } from "@/src/render/innScene"
import { join } from "@/src/render/shapes"
import { toSpace } from "@/src/render/space"
import { BODY, HEAD } from "@/src/render/stance"
import { CONFIG } from "@/src/sim/config"
import { interactionsOf } from "@/src/sim/interaction"
import { toiletOf } from "@/src/sim/jobs"
import { createGame, type GameState } from "@/src/sim/state"
import { isStuckIn } from "@/src/sim/walking"
import { middleOf, type Place } from "@/src/sim/world"
import { quietInn as world } from "../quietInn"
import { seenAt, shownIn } from "./looking"

const { stepsPerSecond, unitsPerTile, playerHalfSize } = CONFIG
const start = createGame(world, { seed: 1, players: ["ann", "bob"] })
const [guest] = start.guests
const rooms = Object.keys(world.guestRooms)
const toiletIn = (room: string) => toiletOf(world, room)!
const doors = Object.fromEntries(
  Object.keys(start.doors).map((id) => [id, true]),
)

/** People who hold E at these places, while the toilet of this room is blocked. */
const working = (room: string, places: readonly Place[]): GameState => ({
  ...{ ...start, doors, mud: [], leaks: {} },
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

/** So far apart are the places that are tried, in tiles. */
const apart = 0.25

/** Everywhere that one can stand to unblock it. */
const standsFor = (room: string): Place[] => {
  const { x, y, width, height } = toiletIn(room)
  const along = (from: number, size: number) => {
    const least = from - 2 * unitsPerTile
    const beside = [from - playerHalfSize - 1, from + size + playerHalfSize + 1]
    const count = (size / unitsPerTile + 4) / apart
    const all = Array.from({ length: count + 1 }, (_, i) =>
      Math.round(least + i * apart * unitsPerTile),
    )
    return [...all, ...beside]
  }
  return along(x, width).flatMap((east) =>
    along(y, height)
      .map((south) => ({ x: east, y: south }))
      .filter((place) => {
        if (isStuckIn(world, doors, place, CONFIG)) return false
        const state = working(room, [place])
        const { hold } = interactionsOf(world, state, state.players[0], CONFIG)
        return hold?.type === "toilet"
      }),
  )
}

describe("someone who unblocks a toilet", () => {
  let inn: InnScene | undefined
  afterAll(() => inn?.dispose())
  let step = 0
  const showAt = (state: GameState, passed: number, isCalm = false) => {
    inn ??= createInnScene(world)
    step += passed
    const now = { ...state, step }
    const [viewer] = state.players
    inn.show({ previous: now, current: now, alpha: 0 }, viewer.id, isCalm)
    inn.scene.updateMatrixWorld()
    return inn.scene
  }
  const spotOf = (name: string) =>
    inn!.scene.getObjectByName(name)!.getWorldPosition(new Vector3())
  const handsOf = (id: string) => {
    const { bones } = (inn!.scene.getObjectByName(id) as SkinnedMesh).skeleton
    return (["leftForearm", "rightForearm"] as const).map((name) =>
      bones[JOINTS.indexOf(name)].localToWorld(
        new Vector3(0, -BODY.arm.lower, 0),
      ),
    )
  }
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
        for (let i = 0; i < stepsPerSecond; i += 2) {
          const scene = showAt(state, 2)
          expect(fromBowl(room, "ann: plunger"), at).toBeLessThan(0.06)
          const foot = spotOf("ann: plunger")
          const [handle] = scene.getObjectByName("ann: plunger")!.children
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
        const names = shownIn(inn!.scene)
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
    expect(shownIn(inn!.scene)).not.toContain("ann: plunger")
  })

  /** Shows them at work, and looks at it all through a stroke or more. */
  const throughStroke = (state: GameState, look: () => void) => {
    showAt(state, stepsPerSecond)
    for (let i = 0; i < stepsPerSecond; i += 1) {
      showAt(state, 1)
      look()
    }
  }
  const headOf = (id: string) => {
    const { bones } = (inn!.scene.getObjectByName(id) as SkinnedMesh).skeleton
    return bones[JOINTS.indexOf("head")].localToWorld(
      new Vector3(0, HEAD.y - BODY.neck, 0),
    )
  }

  it("leaves room for the head of a friend who helps, also from the same spot", () => {
    for (const room of rooms) {
      const places = standsFor(room)
      for (const place of places) {
        throughStroke(working(room, [place, places[0]]), () => {
          const between = headOf("ann").distanceTo(headOf("bob"))
          expect(between).toBeGreaterThan(2 * HEAD.radius)
          for (const id of ["ann", "bob"]) {
            expect(fromBowl(room, `${id}: plunger`)).toBeLessThan(0.06)
          }
        })
      }
    }
  })

  it("keeps their body and head out of the toilet, through a stroke", () => {
    const [room] = rooms
    const { width, height, ...corner } = toiletIn(room)
    const { x, z } = toSpace(corner)
    const size = { width: width / unitsPerTile, depth: height / unitsPerTile }
    const toilet = new Mesh(join(FURNITURE.toilet({ x, z, ...size })))
    const around = new Box3().setFromObject(toilet)
    const down = new Vector3(0, -1, 0)
    /** How far a point is under the top of the toilet there, if it is at all. */
    const depthIn = (point: Vector3) => {
      if (!around.containsPoint(point)) return 0
      const above = point.clone().setY(around.max.y + 1)
      const [top] = new Raycaster(above, down).intersectObject(toilet)
      return top ? Math.max(0, top.point.y - point.y) : 0
    }
    const joints = ["body", "head"] as const
    const own = new Set(joints.map((name) => JOINTS.indexOf(name)))
    const cornersOf = (id: string) => {
      const mesh = inn!.scene.getObjectByName(id) as SkinnedMesh
      const { position, skinIndex, skinWeight } = mesh.geometry.attributes
      return Array.from({ length: position.count }, (_, i) => i)
        .filter((i) => {
          const share = [0, 1, 2, 3]
            .filter((by) => own.has(skinIndex.getComponent(i, by)))
            .reduce((sum, by) => sum + skinWeight.getComponent(i, by), 0)
          return share > 0.5
        })
        .map((i) => mesh.getVertexPosition(i, new Vector3()))
        .map((point) => mesh.localToWorld(point))
    }
    const places = standsFor(room)
    throughStroke(working(room, [places[0], places[0]]), () => {
      for (const id of ["ann", "bob"]) {
        const depths = cornersOf(id).map(depthIn)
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

  it("holds the plunger still with reduced motion", () => {
    const [room] = rooms
    const state = working(room, standsFor(room).slice(0, 1))
    showAt(state, stepsPerSecond, true)
    const before = spotOf("ann: plunger")
    showAt(state, stepsPerSecond / 4, true)
    expect(spotOf("ann: plunger").distanceTo(before)).toBeLessThan(1e-6)
  })
})
