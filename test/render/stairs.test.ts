import {
  Box3,
  type BufferGeometry,
  InstancedMesh,
  type Material,
  Matrix4,
  type Mesh,
  Raycaster,
  Vector3,
  type Object3D,
} from "three"
import { afterAll, describe, expect, it } from "vitest"
import { aimCamera, createCamera, toScreen } from "@/src/shared/render/camera"
import { createInnScene } from "@/src/render/innScene"
import { SPARE_BED } from "@/src/render/spareBed"
import { toSpace } from "@/src/shared/render/space"
import { asSeenOnStairs, groundAt, shiftOnStairs } from "@/src/render/stairs"
import { createGlide, viewFrom, WALL_HEIGHT } from "@/src/render/view"
import { CONFIG } from "@/src/sim/config"
import { roomsInView } from "@/src/sim/doors"
import { createGame, type GameState } from "@/src/sim/state"
import { middleOf, roomAt, type Place, type Stairs } from "@/src/sim/world"
import { DAY_OPENED, WING } from "../sim/grownInn"
import { at, DAY } from "../sim/saturday"
import { floor, stairsUpIn, tallInn, tallState } from "../sim/tallInn"
import { still } from "./still"

/* The inn with a floor above, as it is drawn: see src/render/stairs.ts. */

const WINDOW = { width: 1440, height: 900 }
const stateWithNobody: GameState = { ...tallState, players: [], guests: [] }
const shownIn = (scene: Object3D, name: string) => {
  const found: Object3D[] = []
  scene.traverseVisible((object) => {
    if (object.name === name) found.push(object)
  })
  return found
}
const figureOf = (scene: Object3D, id: string) => scene.getObjectByName(id)!

describe("the camera", () => {
  it("sees all of every room, however far down the map its floor is", () => {
    const camera = createCamera()
    for (const [name, room] of Object.entries(tallInn.rooms)) {
      const place = middleOf(room.floors[0])
      aimCamera(camera, viewFrom(tallInn, place, WINDOW))
      const { x, y, width, height } = room
      for (const corner of [
        { x, y },
        { x: x + width, y: y + height },
      ])
        for (const up of [-3, WALL_HEIGHT + 2]) {
          const at = toSpace(corner, up)
          const { z } = new Vector3(at.x, at.y, at.z).project(camera)
          expect(Math.abs(z), name).toBeLessThan(1)
        }
    }
  })
})

const [{ stairs: up, lower, upper }] = stairsUpIn(tallInn)
const down = tallInn.rooms[upper].stairs!.find(({ leads }) => leads === "down")!
/** So far up a flight, from 0 at its foot to 1 at its head, as it is in one of its rooms. */
const partUp = ({ steps }: Stairs, share: number): Place => ({
  x: Math.round(steps.x + (1 - share) * steps.width),
  y: middleOf(steps).y,
})
/** The same where people walk: in the lower room up to the middle, and then in the upper one. */
const walkedAt = (share: number) => partUp(share <= 0.5 ? up : down, share)

describe("how high somebody is", () => {
  it("rises along stairs, from the one floor to the next", () => {
    const rise = up.rise / CONFIG.unitsPerTile
    expect(groundAt(tallInn, partUp(up, 0))).toBeCloseTo(0)
    expect(groundAt(tallInn, partUp(up, 1))).toBeCloseTo(rise)
    expect(groundAt(tallInn, partUp(down, 1))).toBeCloseTo(0)
    expect(groundAt(tallInn, partUp(down, 0))).toBeCloseTo(-rise)
    const all = Array.from({ length: 101 }, (_, i) =>
      groundAt(tallInn, partUp(up, i / 100)),
    )
    expect(all).toEqual(all.toSorted((one, other) => one - other))
  })

  it("is the floor everywhere else", () => {
    expect(groundAt(tallInn, tallInn.desk)).toBe(0)
    const { entrance } = tallInn.rooms[upper].markers
    expect(groundAt(tallInn, entrance)).toBe(0)
  })
})

describe("who is on the stairs", () => {
  const standing = (place: Place, id = "bob") => ({ id, place })
  const stateWith = (...players: ReturnType<typeof standing>[]): GameState => ({
    ...tallState,
    players,
  })
  const roomOf = (state: GameState, id = "bob") =>
    roomAt(tallInn, state.players.find((each) => each.id === id)!.place)

  it.each([
    [lower, 0.8],
    [upper, 0.2],
    // Through the arch
    [tallInn.wings![WING].hallway, 0.8],
    [floor.hallway, 0.2],
  ])(
    "is seen from the %s also on the half beyond the middle",
    (room, share) => {
      const state = stateWith(standing(walkedAt(share)))
      const shown = roomsInView(tallInn, state.doors, room)
      expect(shown).not.toContain(roomOf(state))
      const seen = asSeenOnStairs(tallInn, state, shown)
      expect(shown).toContain(roomOf(seen))
      // On the same step
      const [{ place }] = seen.players
      const steps = roomOf(seen) === lower ? up : down
      expect(place).toEqual(partUp(steps, share))
    },
  )

  it("has with them all that lies or goes there, and what they walked themselves", () => {
    const share = 0.8
    const [hidden, shown] = [walkedAt(share), partUp(up, share)]
    const { x, y } = hidden
    const mud = { id: "mud-1", work: 0, x, y, width: 100, height: 100 }
    const state: GameState = {
      ...stateWith(standing(partUp(up, 0))),
      mud: [mud],
      cups: { cup: { kind: "floor", x, y } },
      cart: { kind: "floor", x, y },
      maid: { ...tallState.maid, here: { place: hidden } },
    }
    const seen = asSeenOnStairs(tallInn, state, [lower])
    expect(seen.mud[0]).toMatchObject(shown)
    expect(seen.cups.cup).toMatchObject(shown)
    expect(seen.cart).toMatchObject(shown)
    expect(seen.maid.here!.place).toEqual(shown)
    // Nothing is made anew that didn't move.
    expect(seen.players).toBe(state.players)
    expect(seen.guests).toBe(state.guests)
  })

  it("isn't drawn on stairs that nobody looks at, nor moved off them", () => {
    const state = stateWith(
      standing(walkedAt(0.8)),
      standing(tallInn.desk, "ann"),
    )
    expect(asSeenOnStairs(tallInn, state, ["lobby"])).toBe(state)
    const { entrance } = tallInn.rooms[upper].markers
    const off = stateWith(standing(entrance))
    expect(asSeenOnStairs(tallInn, off, [lower])).toBe(off)
  })
})

describe("the view of who walks on stairs", () => {
  it("keeps the step that they are on where it is as they get past the middle", () => {
    const glide = createGlide((from, to) => shiftOnStairs(tallInn, from, to))
    const screenOf = (share: number, seconds: number) => {
      const place = walkedAt(share)
      const room = roomAt(tallInn, place)
      const view = glide(viewFrom(tallInn, place, WINDOW), room, seconds)
      return toScreen(view, toSpace(place, groundAt(tallInn, place)))
    }
    screenOf(0.499, 0)
    const before = screenOf(0.5, 0.001)
    const after = screenOf(0.501, 0.002)
    const tile = viewFrom(tallInn, up.steps, WINDOW).pixelsPerTile
    expect(Math.abs(after.x - before.x)).toBeLessThan(tile / 10)
    expect(Math.abs(after.y - before.y)).toBeLessThan(tile / 10)
  })
})

describe("the stairs as they are built", () => {
  const inn = createInnScene(tallInn)
  afterAll(() => inn.dispose())
  const heightAt = (room: string, place: Place) => {
    const players = [{ id: "ann", place: tallInn.rooms[room].markers.entrance }]
    inn.show(still({ ...tallState, players }), "ann")
    inn.scene.updateMatrixWorld()
    const { x, z } = toSpace(place)
    const ray = new Raycaster(new Vector3(x, 9, z), new Vector3(0, -1, 0))
    const parts = ["stairs", "floor"]
    const [hit] = ray
      .intersectObject(inn.scene, true)
      .filter(({ object }) => parts.includes(object.name))
    return hit.point.y
  }

  it.each([
    ["up out of the lower room", lower, up],
    ["down through the floor of the upper one", upper, down],
  ])("have a step under everybody who is on them, %s", (_, room, stairs) => {
    const step = up.rise / CONFIG.unitsPerTile / 8
    for (const share of [0.1, 0.3, 0.5, 0.7, 0.9]) {
      const place = partUp(stairs, share)
      const off = heightAt(room, place) - groundAt(tallInn, place)
      expect(Math.abs(off), `${share}`).toBeLessThan(step)
    }
  })

  it("are reached through an arch, which has no leaf", () => {
    const arches = Object.values(tallInn.rooms).flatMap(({ doors }) =>
      doors.filter(({ isArch }) => isArch),
    )
    expect(arches).not.toEqual([])
    for (const { id } of arches) {
      const door = inn.scene.getObjectByName(`door ${id}`)
      expect(door?.getObjectByName("leaf")).toBeUndefined()
    }
  })

  it("leave the door in the lobby clear of the racks to both sides of it", () => {
    const players = [{ id: "ann", place: tallInn.desk }]
    inn.show(still({ ...stateWithNobody, players }), "ann")
    inn.scene.updateMatrixWorld()
    const racks = shownIn(inn.scene, "key rack").map((rack) =>
      new Box3().setFromObject(rack),
    )
    const slots = Object.values(tallInn.guestRooms).map(
      ({ keySlot }) => keySlot,
    )
    const walls = new Set(slots.map(({ facing }) => facing))
    expect(racks.length).toBeGreaterThan(walls.size)
    for (const door of tallInn.rooms.lobby.doors) {
      const { x, z } = toSpace(middleOf(door))
      for (const { min, max } of racks) {
        const isInFront =
          x > min.x - 0.5 && x < max.x + 0.5 && z > min.z && z < max.z
        expect(isInFront, door.id).toBe(false)
      }
    }
  })

  it("are freed at the end, with all that the cellar has made for them", () => {
    const own = createInnScene(tallInn)
    const freed: string[] = []
    let made = 0
    own.scene.traverse((each) => {
      if (each.name === "below") {
        const { material } = each as Mesh<BufferGeometry, Material>
        made += 1
        material.addEventListener("dispose", () => freed.push(each.name))
      }
      if (each instanceof InstancedMesh) {
        made += 1
        each.addEventListener("dispose", () => freed.push(each.name))
      }
    })
    own.dispose()
    expect(made).toBeGreaterThan(1)
    expect(freed).toHaveLength(made)
  })

  it("have what is dropped on them on the step", () => {
    const share = 0.35
    const place = partUp(up, share)
    const { entrance } = tallInn.rooms[lower].markers
    const { mudPatch } = CONFIG
    const mud = {
      ...{ id: "mud-1", work: 0, ...mudPatch },
      x: place.x - mudPatch.width / 2,
      y: place.y - mudPatch.height / 2,
    }
    const state = { ...stateWithNobody, mud: [mud] }
    inn.show(
      still({ ...state, players: [{ id: "ann", place: entrance }] }),
      "ann",
    )
    const [patch] = shownIn(inn.scene, "mud")
    expect(patch.position.y).toBeCloseTo(groundAt(tallInn, place), 5)
  })

  it("have the drops off a wet coat fall no further than onto the step", () => {
    const place = partUp(up, 0.45)
    const { entrance } = tallInn.rooms[lower].markers
    const [gus] = createGame(tallInn, { seed: 1, players: ["ann"] }).guests
    const ground = groundAt(tallInn, place)
    const heights = Array.from({ length: 80 }, (_, i) => {
      const state: GameState = {
        ...{ ...stateWithNobody, step: tallState.step + i },
        players: [{ id: "ann", place: entrance }],
        guests: [{ ...gus, place, wet: true }],
      }
      inn.show(still(state), "ann")
      return shownIn(inn.scene, "drop off a coat").map(
        ({ position }) => position.y - ground,
      )
    }).flat()
    expect(heights).not.toEqual([])
    expect(Math.min(...heights)).toBeGreaterThan(0)
    expect(Math.max(...heights)).toBeLessThan(0.6)
  })

  it("have the spare bed that somebody brings up along them, front first", () => {
    const [spare, ahead] = [0.4, 0.48].map((share) => partUp(up, share))
    const show = (heldBy: readonly string[]) => {
      const state: GameState = {
        ...stateWithNobody,
        players: [{ id: "ann", place: ahead }],
        brokenBed: {
          ...{ guest: "gus", room: upper, since: 0, spare, heldBy },
        },
      }
      inn.show(still(state), "ann")
      inn.scene.updateMatrixWorld(true)
      const bed = shownIn(inn.scene, SPARE_BED)[0]
      const ends = [1, -1].map((way) =>
        bed.localToWorld(new Vector3(0, 0, way * 0.8)),
      )
      return { bed, ends }
    }
    const { bed, ends } = show(["ann", "bob"])
    const step = up.rise / CONFIG.unitsPerTile / 8
    const off = bed.position.y - groundAt(tallInn, spare)
    expect(off).toBeGreaterThan(-0.01)
    expect(off).toBeLessThan(2 * step)
    // Its front is up the stairs, to the west.
    expect(ends[0].x).toBeLessThan(ends[1].x)
    expect(ends[0].y).toBeGreaterThan(ends[1].y + step)
  })

  it("don't turn round who walks up them, nor who sees it", () => {
    const headings = [0.3, 0.45, 0.499, 0.501, 0.55].map((share, i) => {
      const place = walkedAt(share)
      const state = {
        ...{ ...stateWithNobody, step: tallState.step + i },
        players: [{ id: "ann", place }],
      }
      const shown = roomsInView(tallInn, state.doors, roomAt(tallInn, place))
      inn.show(still(asSeenOnStairs(tallInn, state, shown)), "ann")
      return figureOf(inn.scene, "ann").rotation.y
    })
    // Up the stairs is to the west.
    for (const heading of headings.slice(1))
      expect(Math.sin(heading)).toBeLessThan(-0.5)
  })

  it("show who is on them from either end, with their feet on the steps", () => {
    for (const [room, share] of [
      [lower, 0.7],
      [upper, 0.3],
    ] as const) {
      const { entrance } = tallInn.rooms[room].markers
      const state = {
        ...tallState,
        players: [
          { id: "ann", place: entrance },
          { id: "bob", place: walkedAt(share) },
        ],
      }
      const shown = roomsInView(tallInn, state.doors, room)
      const seen = asSeenOnStairs(tallInn, state, shown)
      inn.show(still(seen), "ann")
      const bob = figureOf(inn.scene, "bob")
      expect(bob.visible).toBe(true)
      const { place } = seen.players[1]
      expect(bob.position.y).toBeCloseTo(groundAt(tallInn, place), 5)
    }
  })

  it.each([
    ["foot", lower, 0.02, 1],
    ["lower half", lower, 0.3, -1],
    ["upper half", lower, 0.7, -1],
    ["head", lower, 0.98, -1],
    ["foot", upper, 0.02, 1],
    ["lower half", upper, 0.3, 1],
    ["head", upper, 0.98, 1],
  ] as const)(
    "have the cart on top of the steps at their %s, as seen from the %s",
    (_, room, share, x) => {
      const { entrance } = tallInn.rooms[room].markers
      const state: GameState = {
        ...tallState,
        cart: { kind: "carried", by: "bob", ahead: { x, y: 0 } },
        players: [
          { id: "ann", place: entrance },
          { id: "bob", place: walkedAt(share) },
        ],
      }
      const shown = roomsInView(tallInn, state.doors, room)
      const seen = asSeenOnStairs(tallInn, state, shown)
      inn.show(still(seen), "ann")
      const cart = inn.scene.getObjectByName("cart")!
      expect(cart.visible).toBe(true)
      const bob = figureOf(inn.scene, "bob").position.y
      // Near the step that he is on, and as he goes up not down in it
      expect(cart.position.y).toBeGreaterThanOrEqual(
        x < 0 ? bob : bob - up.rise / CONFIG.unitsPerTile / 2,
      )
      expect(Math.abs(cart.position.y - bob)).toBeLessThan(
        up.rise / CONFIG.unitsPerTile / 2,
      )
    },
  )

  it("have the smell of a skunk on who reeks, and the ring of a wedding in their hands", () => {
    const place = walkedAt(0.4)
    const onStep = groundAt(tallInn, place)
    const ann = { id: "ann", place }
    const show = (state: GameState) => {
      inn.show(still(state), "ann")
      return inn.scene
    }
    const reeks = { left: 1000, work: 0 }
    const stench = show({
      ...stateWithNobody,
      players: [{ ...ann, reeks }],
    }).getObjectByName("stench") as InstancedMesh
    expect(stench.visible).toBe(true)
    const puffs = Array.from({ length: stench.count }, (_, i) => {
      const matrix = new Matrix4()
      stench.getMatrixAt(i, matrix)
      return new Vector3().setFromMatrixPosition(matrix).y
    })
    expect(Math.min(...puffs)).toBeGreaterThan(onStep)

    const { hour, ringFalls, ruinedAfter } = CONFIG.wedding
    const wedding = at(
      stateWithNobody,
      DAY_OPENED * DAY + hour + (ringFalls + ruinedAfter) / 2,
    )
    const { entrance } = tallInn.rooms[lower].markers
    const [onFloor, onStairs] = [entrance, place].map((each) => {
      const ring = show({
        ...{ ...wedding, players: [{ ...ann, place: each }] },
        wedding: {
          ...{ booked: wedding.step - 1, hour: DAY_OPENED * DAY + hour },
          ...{ seats: [null, null, null], ringBy: "ann" },
        },
      }).getObjectByName("wedding ring")!
      expect(ring.visible).toBe(true)
      return ring.position.y
    })
    expect(onStairs - onFloor).toBeCloseTo(onStep, 5)
  })
})
