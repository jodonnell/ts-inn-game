import { describe, expect, it } from "vitest"
import { Box3, Mesh, type Color, type ShaderMaterial, Vector3 } from "three"
import { daylightAt } from "@/src/render/daylight"
import { SOLID } from "@/src/render/furniture"
import { RUG_HEIGHT } from "@/src/render/rugs"
import { createShine, fireAt, fireShapes } from "@/src/render/shine"
import { mudPatch } from "@/src/render/things"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { isStuck } from "@/src/sim/walking"
import type { RoomMap } from "@/src/sim/world"

/** Each sheet of light, by the points of it that shine enough to be seen. */
const sheetsOf = ({ geometry }: Mesh) => {
  const places = geometry.getAttribute("position")
  const corner = (i: number) =>
    new Vector3().fromBufferAttribute(places as never, i)
  return Array.from({ length: places.count / 4 }, (_, sheet) => {
    const [from, right, down] = [0, 1, 2].map((i) => corner(4 * sheet + i))
    const points: Vector3[] = []
    for (let u = 0.02; u < 1; u += 0.06) {
      for (let v = 0.02; v < 1; v += 0.06) {
        if (Math.hypot(u - 0.5, v - 0.5) > 0.42) continue
        points.push(
          from
            .clone()
            .addScaledVector(right.clone().sub(from), u)
            .addScaledVector(down.clone().sub(from), v),
        )
      }
    }
    return points
  })
}

/** Light that goes through somebody would end at a hard line across them. */
const expectPastPeople = (points: readonly Vector3[], room: RoomMap) => {
  const { unitsPerTile } = CONFIG
  /** A head with its hair, which is as wide as anything of a body. */
  const body = { radius: 0.35, top: 1.5 }
  const low = points.filter(({ y }) => y < body.top)
  let spots = 0
  for (const floor of room.floors) {
    for (let x = floor.x; x <= floor.x + floor.width; x += 320) {
      for (let y = floor.y; y <= floor.y + floor.height; y += 320) {
        if (isStuck({ x, y }, room, CONFIG)) continue
        const at = { x: x / unitsPerTile, z: y / unitsPerTile }
        const nearest = Math.min(
          ...low.map((point) => Math.hypot(point.x - at.x, point.z - at.z)),
        )
        expect(nearest, `${at.x}, ${at.z}`).toBeGreaterThan(body.radius)
        spots += 1
      }
    }
  }
  expect(spots).toBeGreaterThan(100)
}

/** What stands in the way of the light from each window, in order. */
const inTheWay = (map: string) => {
  const beams = createShine()
    .inAir(innWorld.rooms[map])
    .getObjectByName("beams")
  const { geometry } = beams as Mesh
  const [low, high] = ["solidLow", "solidHigh"].map((name) =>
    geometry.getAttribute(name),
  )
  const corners = low.count / innWorld.rooms[map].windows.length
  return innWorld.rooms[map].windows.map((_, i) => {
    const at = i * corners
    return {
      low: [low.getX(at), low.getY(at), low.getZ(at)],
      high: [high.getX(at), high.getY(at), high.getZ(at)],
    }
  })
}

describe("sunlight in the air", () => {
  it("ends at the furniture it falls on", () => {
    // Nothing is in the way of the one at the end of the hallway.
    const [atEnd] = inTheWay("hallway")
    expect(atEnd.high[1]).toBe(0)
    // The manager's falls on the bed under it.
    const [overBed] = inTheWay("manager-room")
    const west = innWorld.rooms["manager-room"].x / CONFIG.unitsPerTile
    expect(overBed.low[0]).toBeCloseTo(west + 1, 0)
    expect(overBed.high[1]).toBeCloseTo(SOLID.bed!)
  })

  it("ends at coats and at a stove", () => {
    const [byStove, byCoats] = inTheWay("lobby")
    const west = innWorld.rooms.lobby.x / CONFIG.unitsPerTile
    expect(byStove.high[0]).toBeCloseTo(west + 10, 0)
    expect(byStove.high[1]).toBeGreaterThan(0.7)
    expect(byCoats.low[0]).toBeCloseTo(west + 14, 0)
    expect(byCoats.high[1]).toBeGreaterThan(1.3)
  })

  it("ends at beds and baths too", () => {
    const [, overBed] = inTheWay("room-3")
    // The bathroom at the end, with a window
    const [overBath] = inTheWay("room-5-bathroom")
    for (const { low, high } of [overBed, overBath]) {
      expect(high[0]).toBeGreaterThan(low[0])
      expect(high[1]).toBeGreaterThan(0.5)
      expect(high[1]).toBeLessThan(0.7)
    }
  })
})

describe("the light in the air around lamps", () => {
  it("is there around small ones on furniture too", () => {
    for (const room of Object.values(innWorld.rooms)) {
      const { lamps, scenery } = room
      const small = scenery.onTop.filter(({ kind }) => kind === "lamp")
      const halos = createShine().inAir(room).getObjectByName("halos") as Mesh
      // Each has four corners.
      const { count } = halos.geometry.getAttribute("position")
      expect(count).toBe(4 * (lamps.length + small.length))
    }
  })

  it("goes through nobody who stands by a lamp on the desk", () => {
    const { lobby } = innWorld.rooms
    const halos = createShine().inAir(lobby).getObjectByName("halos") as Mesh
    const small = sheetsOf(halos).slice(lobby.lamps.length)
    expect(small).toHaveLength(3)
    // The last is between the armchairs, where nobody gets to.
    for (const points of small.slice(0, 2)) expectPastPeople(points, lobby)
  })
})

describe("the fire in a stove", () => {
  const { lobby } = innWorld.rooms
  const stove = lobby.furniture.find(({ kind }) => kind === "stove")!

  it("breathes gently, and never flickers", () => {
    const times = Array.from({ length: 1200 }, (_, i) => i / 20)
    const light = times.map(fireAt)
    expect(Math.min(...light)).toBeGreaterThan(0.8)
    expect(Math.max(...light)).toBeLessThanOrEqual(1.1)
    expect(Math.max(...light) - Math.min(...light)).toBeGreaterThan(0.1)
    const swells = light.filter(
      (here, i) => here > light[i - 1] && here >= light[i + 1],
    )
    // Less than one in a second
    expect(swells.length).toBeLessThan(60)
  })

  it("glows on the floor before it, and nowhere else", () => {
    const shine = createShine()
    const warmth = shine.inAir(lobby).getObjectByName("warmth") as Mesh
    const box = new Box3().setFromObject(warmth)
    const middle = box.getCenter(new Vector3())
    expect(middle.x).toBeCloseTo(
      (stove.x + stove.width / 2) / CONFIG.unitsPerTile,
      0,
    )
    expect(box.max.z).toBeGreaterThan(
      (stove.y + stove.height) / CONFIG.unitsPerTile,
    )
    expect(shine.inAir(innWorld.rooms.hallway).getObjectByName("warmth")).toBe(
      undefined,
    )
  })

  it("glows in the air right at it, and through nobody beside it", () => {
    const shine = createShine()
    const warmth = shine.inAir(lobby).getObjectByName("warmth") as Mesh
    const inAir = sheetsOf(warmth).filter((points) =>
      points.some(({ y }) => y > 0.1),
    )
    expect(inAir).toHaveLength(1)
    const middle = new Box3().setFromPoints(inAir[0]).getCenter(new Vector3())
    const fire = new Box3()
      .setFromBufferAttribute(
        fireShapes(lobby)[0].getAttribute("position") as never,
      )
      .getCenter(new Vector3())
    expect(middle.distanceTo(fire)).toBeLessThan(0.3)
    expectPastPeople(inAir[0], lobby)
  })

  it("glows on the hearth, but under mud before it, which stays dark", () => {
    const shine = createShine()
    const warmth = shine.inAir(lobby).getObjectByName("warmth") as Mesh
    const onFloor = sheetsOf(warmth)
      .flat()
      .filter(({ y }) => y < 0.1)
    const edge = (stove.y + stove.height) / CONFIG.unitsPerTile
    const hearth = onFloor.filter(({ z }) => z < edge - 0.05)
    const before = onFloor.filter(({ z }) => z > edge)
    expect(Math.min(...hearth.map(({ y }) => y))).toBeGreaterThan(0.035)
    const mud = new Box3().setFromBufferAttribute(
      mudPatch(
        { ...CONFIG.mudPatch, x: 0, y: 0 },
        CONFIG.unitsPerTile,
      ).getAttribute("position") as never,
    )
    expect(Math.max(...before.map(({ y }) => y))).toBeLessThan(mud.min.y)
    expect(Math.min(...before.map(({ y }) => y))).toBeGreaterThan(RUG_HEIGHT)
  })

  it("is as bright as ever at any hour, and stands still if asked to", () => {
    const shine = createShine()
    const warmth = shine.inAir(lobby).getObjectByName("warmth") as Mesh
    const { uLight } = (warmth.material as ShaderMaterial).uniforms
    const { uSeconds, uLevel } = shine.fire.uniforms
    shine.burn(3)
    const before = uLight.value.clone()
    expect(uSeconds.value).toBe(3)
    expect(uLevel.value).toBeCloseTo(fireAt(3))
    expect(before.r).toBeGreaterThan(before.b)
    shine.burn(4.3)
    expect(uLight.value.r).not.toBeCloseTo(before.r, 3)
  })

  it("only glows once it has burned down", () => {
    const shine = createShine()
    const { uLevel } = shine.fire.uniforms
    shine.burn(3, true)
    expect(uLevel.value).toBeGreaterThan(0)
    expect(uLevel.value).toBeLessThan(fireAt(3) / 5)
  })
})

it("has shades of cream cloth on its lamps, also by day", () => {
  const shine = createShine()
  shine.follow(daylightAt(12.5 * 60))
  const { r, g, b } = shine.shade.uniforms.uDay.value as Color
  const { color } = daylightAt(12.5 * 60).sky
  expect(b / color.b).toBeLessThan((0.65 * r) / color.r)
  expect(g).toBeGreaterThan(b)
})
