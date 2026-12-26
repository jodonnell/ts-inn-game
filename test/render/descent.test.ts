import {
  Box3,
  DirectionalLight,
  Mesh,
  MeshLambertMaterial,
  PointLight,
  ShaderLib,
  Vector3,
  type Object3D,
  type ShaderMaterial,
  type Vector4,
} from "three"
import { afterAll, describe, expect, it } from "vitest"
import { flatten, toScreen } from "@/src/shared/render/camera"
import { daylightAt } from "@/src/render/daylight"
import { createInnScene } from "@/src/render/innScene"
import { createLights } from "@/src/render/lights"
import { PATTERNS, type Pattern } from "@/src/shared/render/patterns"
import { buildRoom } from "@/src/render/room"
import { toSpace } from "@/src/shared/render/space"
import { groundAt, groundPushed } from "@/src/render/stairs"
import { createSurroundings } from "@/src/render/surroundings"
import { viewFrom, WALL_HEIGHT } from "@/src/render/view"
import { LOW_WALL_HEIGHT, sharedWalls } from "@/src/render/walls"
import { buildWallThings, lampSpots } from "@/src/render/windowsAndLamps"
import { CONFIG } from "@/src/sim/config"
import { createGame, type GameState } from "@/src/sim/state"
import { middleOf, type Place, type Rect, type World } from "@/src/sim/world"
import { stairsUpIn, tallInn } from "../sim/tallInn"
import { pitInn } from "../sim/pitInn"
import { isInSight, seenAt } from "../shared/render/looking"
import { still } from "./still"

/* A room that lies lower than its door, as it is drawn: see `Descent`. */

const TILE = CONFIG.unitsPerTile
const { pit } = pitInn.rooms
const { landing, steps, rise } = pit.descent!
const DEEP = rise / TILE
const { y } = middleOf(steps)
const [floor] = pit.floors
const corner: Place = { x: floor.x + floor.width, y: floor.y + floor.height }

describe("how high somebody is in a room with steps down", () => {
  it("is that of the door on the landing, and in the doorway behind it", () => {
    expect(groundAt(pitInn, middleOf(landing))).toBe(0)
    expect(groundAt(pitInn, { x: middleOf(landing).x, y: pit.y })).toBe(0)
  })

  it("falls along the steps, down to the floor", () => {
    const along = Array.from({ length: 21 }, (_, i) =>
      groundAt(pitInn, { x: steps.x + (i / 20) * steps.width, y }),
    )
    expect(along[0]).toBeCloseTo(0)
    expect(along.at(-1)).toBeCloseTo(-DEEP)
    for (const [i, up] of along.slice(1).entries())
      expect(up).toBeLessThanOrEqual(along[i])
  })

  it("is that of the floor all over the rest of it, also right beside the steps", () => {
    const right = { x: steps.x + steps.width + TILE, y }
    const before = { x: middleOf(steps).x, y: steps.y + steps.height + TILE }
    for (const place of [right, before, corner])
      expect(groundAt(pitInn, place)).toBe(-DEEP)
  })

  it("is on the highest step under what somebody pushes", () => {
    const from = middleOf(steps)
    const ends = [from, { ...from, x: from.x - TILE }]
    expect(groundPushed(pitInn, from, ends)).toBe(groundAt(pitInn, ends[1]))
  })
})

describe("the view of such a room", () => {
  const WINDOW = { width: 1440, height: 900 }

  it("has as much left free over its walls as under its floor", () => {
    const view = viewFrom(pitInn, corner, WINDOW)
    const highest = toScreen(view, toSpace(floor, WALL_HEIGHT))
    const lowest = toScreen(view, toSpace(corner, -DEEP))
    const free = [highest.y, WINDOW.height - lowest.y]
    expect(Math.min(...free)).toBeGreaterThan(0)
    expect(Math.abs(free[0] - free[1])).toBeLessThan(view.pixelsPerTile / 2)
  })

  it("goes down the steps evenly, and over other stairs as it does over a floor", () => {
    const small = { width: 480, height: 300 }
    const pace = (world: World, along: Rect) => {
      const y = along.y + along.height / 2
      const at = [0.3, 0.33, 0.36, 0.39, 0.42].map(
        (share) =>
          viewFrom(world, { x: along.x + along.width * share, y }, small, 3)
            .centre.y,
      )
      const moves = at.slice(1).map((each, i) => each - at[i])
      for (const move of moves) expect(move).toBeCloseTo(moves[0])
      const flat = flatten(toSpace({ x: along.width * 0.03, y: 0 })).y
      return moves[0] - flat
    }
    expect(pace(pitInn, steps)).toBeGreaterThan(0)
    const [{ stairs }] = stairsUpIn(tallInn)
    expect(pace(tallInn, stairs.steps)).toBeCloseTo(0)
  })

  it("follows who is on the floor by where they are seen", () => {
    const small = { width: 1440, height: 300 }
    const seenAt = (place: Place) =>
      toScreen(
        viewFrom(pitInn, place, small, 3),
        toSpace(place, groundAt(pitInn, place)),
      ).y
    const place = middleOf(pit)
    expect(seenAt(place)).toBeCloseTo(small.height / 2)
  })
})

describe("such a room as it is built", () => {
  const { group, showDoors } = buildRoom(
    pit,
    new MeshLambertMaterial(),
    CONFIG,
    sharedWalls(pitInn, "pit"),
  )
  const [{ id }] = pit.doors
  const all = { x: pit.x / TILE, z: pit.y / TILE }
  /** So high over what one stands on there. */
  const over = (place: Place, up: number) =>
    toSpace(place, groundAt(pitInn, place) + up)
  const shown = (side: "own" | "beyond", isOpen = true) => {
    showDoors({ [id]: isOpen }, () => side)
    return group
  }
  const onSteps = (share: number): Place => ({
    x: steps.x + share * steps.width,
    y,
  })
  /** The highest that anything of the room comes there, in tiles. */
  const topOf = (
    scene: Object3D,
    isThere: (x: number, z: number) => boolean,
  ) => {
    let top = -Infinity
    scene.traverseVisible((mesh) => {
      if (!(mesh instanceof Mesh) || mesh.name === "below") return
      const places = mesh.geometry.getAttribute("position")
      for (let i = 0; i < places.count; i += 1)
        if (isThere(places.getX(i), places.getZ(i)))
          top = Math.max(top, places.getY(i))
    })
    return top
  }

  it("shows its floor, the landing and every step, and who is there from head to foot", () => {
    const scene = shown("own", false)
    const spots = [
      ...[middleOf(landing), onSteps(0.12), onSteps(0.5), onSteps(0.9)],
      ...[{ x: middleOf(steps).x, y: y + 2 * TILE }, middleOf(pit)],
    ]
    for (const [i, spot] of spots.entries()) {
      expect(seenAt(scene, over(spot, -0.02)), `${i}`).toBe(
        i < 4 ? "stairs" : "floor",
      )
      for (const up of [0.4, 1, 1.5])
        expect(isInSight(scene, over(spot, up)), `${i}, ${up}`).toBe(true)
    }
  })

  it("has walls behind it from its floor to over the door, and low ones before it", () => {
    const scene = shown("own", false)
    const back = toSpace({ x: onSteps(1).x + TILE, y: floor.y })
    for (const up of [-DEEP + 0.3, -DEEP / 2, 0.3, 1.5])
      expect(seenAt(scene, { ...back, y: up }), `${up}`).toBe("walls")
    const front = (floor.y + floor.height) / TILE
    const right = (floor.x + floor.width) / TILE
    expect(topOf(scene, (x, z) => z > front && x > all.x + 1.2)).toBeCloseTo(
      LOW_WALL_HEIGHT - DEEP,
    )
    expect(topOf(scene, (x, z) => x > right && z > all.z + 1.2)).toBeCloseTo(
      LOW_WALL_HEIGHT - DEEP,
    )
  })

  it("is a pit for who looks down into it: nothing of it stands before the room above", () => {
    const wall = (floor.y / TILE) as number
    expect(topOf(shown("beyond"), (_, z) => z >= wall - 1)).toBeLessThan(1)
    expect(topOf(shown("own"), (_, z) => z >= wall - 1)).toBeGreaterThan(1)
  })

  it("has its bulb over the heads of who is on its floor, and not over the steps", () => {
    const [bulb] = lampSpots(pit)
    expect(bulb.y).toBeGreaterThan(1.5 - DEEP)
    expect(bulb.y).toBeLessThan(WALL_HEIGHT - DEEP)
    expect(bulb.x).toBeGreaterThan((steps.x + steps.width) / TILE)
    // Nor does its cord hang in the air for who looks down from above
    const cord = buildWallThings(pit, {
      ...{ solid: new MeshLambertMaterial(), pane: new MeshLambertMaterial() },
      shade: new MeshLambertMaterial(),
    }).getObjectByName("lamps")!
    expect(new Box3().setFromObject(cord).max.y).toBeLessThanOrEqual(0)
  })

  it("has worn treads on its steps, over the rough stone of them", () => {
    const { geometry } = group.getObjectByName("stairs") as Mesh
    const [places, surface] = ["position", "surface"].map((name) =>
      geometry.getAttribute(name),
    )
    const highest = (pattern: Pattern) =>
      Math.max(
        ...Array.from({ length: places.count }, (_, i) =>
          PATTERNS[surface.getZ(i)] === pattern ? places.getY(i) : -Infinity,
        ),
      )
    expect(highest("plaster")).toBeCloseTo(0)
    expect(highest("cobbles")).toBeLessThan(highest("plaster") - 0.01)
  })
})

describe("all that is in such a room", () => {
  const inn = createInnScene(pitInn)
  afterAll(() => inn.dispose())
  const [piece] = pit.junk!
  const start = createGame(pitInn, { seed: 1, players: ["ann"] })
  /** What is seen as time goes on, with ann there. */
  const show = (place: Place, change: Partial<GameState> = {}, seconds = 1) => {
    const base = { ...start, ...change, players: [{ id: "ann", place }] }
    for (let i = 0; i <= 4; i += 1)
      inn.show(
        still({
          ...base,
          step: base.step + (i * seconds * CONFIG.stepsPerSecond) / 4,
        }),
        "ann",
      )
    inn.scene.updateMatrixWorld()
    return inn.scene
  }
  const boundsOf = (scene: Object3D, name: string) =>
    new Box3().setFromObject(scene.getObjectByName(name)!)

  it("stands on its floor: the junk, and the door behind that", () => {
    const { min, max } = boundsOf(show(middleOf(landing)), "junk")
    expect(min.y).toBeCloseTo(-DEEP, 1)
    expect(max.y).toBeLessThan(2 - DEEP)
    const gone = { junk: { [piece.id]: "gone" } } as const
    const door = boundsOf(show(middleOf(landing), gone), "stuck door")
    expect(door.min.y).toBeCloseTo(-DEEP, 1)
  })

  it("flies about over its floor as somebody breaks it up", () => {
    const work = (done: number) => ({ junk: { [piece.id]: { work: done } } })
    const by = { x: piece.x - TILE, y: middleOf(piece).y }
    show(by, work(1), 0)
    const scene = show(by, work(2), 0)
    const { min, max } = boundsOf(scene, "junk hit")
    expect(min.y).toBeCloseTo(-DEEP, 1)
    expect(max.y).toBeLessThan(2 - DEEP)
  })

  it("has who falls asleep there lie on its floor, or on the step they were on", () => {
    for (const place of [middleOf(pit), middleOf(steps)]) {
      const state = { ...start, players: [{ id: "ann", place, inBed: 0 }] }
      for (let i = 0; i <= 12; i += 1)
        inn.show(
          still({ ...state, step: (i * CONFIG.stepsPerSecond) / 4 }),
          "ann",
        )
      const { rotation, position } = inn.scene.getObjectByName("ann")!
      expect(rotation.x).toBeCloseTo(-Math.PI / 2, 1)
      const over = position.y - groundAt(pitInn, place)
      expect(over).toBeGreaterThan(0)
      expect(over).toBeLessThan(0.3)
    }
  })
})

describe("around such a room", () => {
  it("is ground that is drawn before it, with its light where one sees its floor", () => {
    const { object, moveTo, dispose } = createSurroundings([[pit]])
    moveTo([pit])
    expect(object.renderOrder).toBeLessThan(0)
    const { uniforms } = (object as Mesh).material as ShaderMaterial
    const { x, y: z } = (uniforms.uFloors.value as Vector4[])[0]
    const lit = flatten({ x, y: object.position.y, z })
    const seen = flatten(toSpace(middleOf(floor), -DEEP))
    expect(Math.hypot(lit.x - seen.x, lit.y - seen.y)).toBeLessThan(0.2)
    dispose()
  })

  it("has the light that casts shadows reach all of it, down to its floor", () => {
    const { group, moveTo, follow, dispose } = createLights([[pit]])
    moveTo([pit])
    follow(daylightAt(12 * 60))
    const key = group.children.find(
      (each) => each instanceof DirectionalLight && each.castShadow,
    ) as DirectionalLight
    group.updateMatrixWorld()
    key.shadow.updateMatrices(key)
    const { camera } = key.shadow
    for (const x of [floor.x, floor.x + floor.width])
      for (const y of [floor.y, floor.y + floor.height]) {
        const at = new Vector3().copy(toSpace({ x, y }, -DEEP)).project(camera)
        for (const each of [at.x, at.y, at.z])
          expect(Math.abs(each)).toBeLessThan(1)
      }
    const { x, y, z } = key.target.position
    expect({ x, y, z }).toEqual(toSpace(middleOf(floor), -DEEP))
    dispose()
  })
})

describe("the light in such a room", () => {
  const { hall } = pitInn.rooms
  const lights = createLights([[hall, pit], [pit, hall], [hall]])
  const material = new MeshLambertMaterial()
  lights.light(material)
  const { vertexShader, fragmentShader } = ShaderLib.lambert
  const shader = {
    uniforms: {} as Record<string, { value: number }>,
    ...{ vertexShader, fragmentShader },
  }
  material.onBeforeCompile(shader as never, undefined as never)
  afterAll(() => lights.dispose())
  const day = daylightAt(12 * 60)
  const lampLight = () =>
    lights.group.children
      .filter((each) => each instanceof PointLight)
      .reduce((sum, { intensity }) => sum + intensity, 0)

  it("falls in from above as its door opens, while there are lamps on", () => {
    lights.moveTo([pit, hall])
    lights.follow(day)
    lights.openTo(() => 0)
    const shut = lampLight()
    lights.openTo(() => 0.5)
    const ajar = lampLight()
    lights.openTo(() => 1)
    expect(ajar).toBeGreaterThan(shut)
    expect(lampLight()).toBeGreaterThan(ajar)
    lights.follow({ ...day, lamps: 0 })
    lights.openTo(() => 1)
    expect(lampLight()).toBe(0)
  })

  it("is less the further down one looks from above, and only then", () => {
    const { uGloom } = shader.uniforms
    lights.moveTo([hall, pit])
    lights.follow(day, undefined, 1)
    expect(uGloom.value).toBeGreaterThan(0.5)
    expect(uGloom.value).toBeLessThan(1)
    lights.follow(day, undefined, 0)
    expect(uGloom.value).toBe(0)
    lights.moveTo([hall])
    lights.follow(day, undefined, 1)
    expect(uGloom.value).toBe(0)
  })
})
