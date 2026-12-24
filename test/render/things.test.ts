import { describe, expect, it } from "vitest"
import {
  Box3,
  Mesh,
  MeshBasicMaterial,
  Raycaster,
  Vector3,
  type BufferGeometry,
} from "three"
import {
  madePillow,
  makeBed,
  ownQuilt,
  smoothOn,
  stripBed,
  unmadePillow,
  unmakeBed,
} from "@/src/render/beds"
import { PATTERNS } from "@/src/render/patterns"
import { POLISHED } from "@/src/render/shapes"
import { RUG_HEIGHT } from "@/src/render/rugs"
import { daybed } from "@/src/render/seats"
import {
  drop,
  KEY_COLORS,
  keyRack,
  keyShape,
  mudPatch,
  puddle,
} from "@/src/render/things"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { coversOf } from "./looking"

/** Every corner of a shape, with its colour and what covers it. */
const cornersOf = (shape: BufferGeometry) => {
  const places = shape.getAttribute("position")
  const normals = shape.getAttribute("normal")
  const colors = shape.getAttribute("color")
  const surface = shape.getAttribute("surface")
  return Array.from({ length: places.count }, (_, i) => ({
    ...{ x: places.getX(i), y: places.getY(i), z: places.getZ(i) },
    ...{ r: colors.getX(i), g: colors.getY(i), b: colors.getZ(i) },
    up: normals.getY(i),
    ...{ pattern: PATTERNS[surface.getZ(i)], gloss: surface.getW(i) },
  }))
}
type Seen = ReturnType<typeof cornersOf>[number]
const boxOf = (corners: readonly Seen[]) =>
  new Box3().setFromPoints(corners.map(({ x, y, z }) => new Vector3(x, y, z)))
const trianglesIn = (shape: BufferGeometry) =>
  shape.getAttribute("position").count / 3

describe("a bed", () => {
  const area = { x: 13, z: 7, width: 2, depth: 2 }
  const states = [
    ["made", makeBed],
    ["unmade", unmakeBed],
  ] as const

  it.each(states)("has matt cloth in wood and brass when %s", (_, bed) => {
    const covers = coversOf(bed(area))
    const glossesOf = (wanted: string) =>
      covers
        .filter(({ pattern }) => pattern === wanted)
        .map(({ gloss }) => gloss)
    expect(glossesOf("sprigs")).toEqual([0])
    // And its frame of brass
    expect(glossesOf("plain").toSorted()).toEqual([0, POLISHED])
    expect(Math.min(...glossesOf("wood"))).toBeGreaterThan(0.3)
  })

  it.each([
    ["made", makeBed, madePillow],
    ["unmade", unmakeBed, unmadePillow],
    ["stripped", stripBed, madePillow],
  ] as const)(
    "can be drawn without one pillow, which is drawn by itself, when %s",
    (_, bed, pillow) => {
      const [whole, lacking, alone] = [
        bed(area),
        bed(area, { lacking: true }),
        pillow(area),
      ]
      expect(trianglesIn(lacking) + trianglesIn(alone)).toBe(trianglesIn(whole))
      // On the mattress, inside the bed
      const box = boxOf(cornersOf(alone))
      expect(box.min.y).toBeGreaterThan(0.45)
      expect(box.min.x).toBeGreaterThan(area.x)
      expect(box.max.x).toBeLessThan(area.x + area.width)
      expect(box.min.z).toBeGreaterThan(area.z)
      expect(box.max.z).toBeLessThan(area.z + area.depth)
    },
  )

  it.each([...states, ["stripped", stripBed] as const])(
    "keeps to its place when %s",
    (_, bed) => {
      const box = boxOf(cornersOf(bed(area)))
      expect(box.min.y).toBeCloseTo(0)
      // Under the window over it
      expect(box.max.y).toBeLessThan(1.1)
      for (const [low, high, from] of [
        [box.min.x, box.max.x, area.x],
        [box.min.z, box.max.z, area.z],
      ]) {
        expect(low).toBeGreaterThanOrEqual(from)
        expect(high).toBeLessThanOrEqual(from + 2)
      }
      expect(trianglesIn(bed(area))).toBeLessThan(6000)
    },
  )

  /** The quilt where it lies on the mattress, away from the edges. */
  const quiltOn = (bed: typeof makeBed) =>
    cornersOf(bed(area)).filter(
      ({ pattern, x, z }) =>
        pattern === "sprigs" && x > 13.25 && x < 14.75 && z > 8.1 && z < 8.7,
    )
  const spread = (values: readonly number[]) =>
    Math.max(...values) - Math.min(...values)

  it("has a smooth quilt over all of it only when it is made", () => {
    const [made, unmade] = [makeBed, unmakeBed].map(quiltOn)
    expect(spread(made.map(({ x }) => x))).toBeGreaterThan(1.2)
    expect(spread(made.map(({ y }) => y))).toBeLessThan(0.03)
    // In a heap at one side, with the sheet bare at the other
    expect(Math.min(...unmade.map(({ x }) => x))).toBeGreaterThan(13.6)
    expect(spread(unmade.map(({ y }) => y))).toBeGreaterThan(0.12)
  })

  it("shows its bare, striped mattress once it is stripped, unlike one to make", () => {
    const colorsOf = (bed: typeof makeBed) =>
      new Set(
        cornersOf(bed(area))
          .filter(
            // Right on top of the mattress
            ({ up, y, x }) =>
              up > 0.99 && y > 0.565 && y < 0.57 && x > 13.3 && x < 14.7,
          )
          .map(({ r, g, b }) => [r, g, b].map((c) => c.toFixed(2)).join()),
      )
    expect(colorsOf(stripBed).size).toBeGreaterThan(1)
    for (const color of colorsOf(stripBed))
      expect(colorsOf(unmakeBed)).not.toContain(color)
    // The quilt is folded up at its foot.
    expect(quiltOn(stripBed)).toEqual([])
  })

  it("has a quilt with stuffing, which rises between its seams, when made", () => {
    const onTop = quiltOn(makeBed).map(({ y }) => y)
    expect(spread(onTop)).toBeGreaterThan(0.01)
  })

  it.each(states)(
    "has pillows with corners, thinner than their middle, when %s",
    (_, bed) => {
      const alone = bed === makeBed ? madePillow(area) : unmadePillow(area)
      const corners = cornersOf(alone)
      const box = boxOf(corners)
      const middle = box.getCenter(new Vector3())
      const thickAt = (near: (far: number) => boolean) => {
        const heights = corners
          .filter(({ x, z }) => near(Math.hypot(x - middle.x, z - middle.z)))
          .map(({ y }) => y)
        return heights.length ? spread(heights) : 0
      }
      expect(thickAt((far) => far < 0.12)).toBeGreaterThan(0.11)
    },
  )

  it.each(states)("has a panel set into its headboard when %s", (_, bed) => {
    const front = new Raycaster(
      new Vector3(area.x + 1, 0.86, area.z + 1),
      new Vector3(0, 0, -1),
    )
    const side = new Raycaster(
      new Vector3(area.x + 0.22, 0.72, area.z + 1),
      new Vector3(0, 0, -1),
    )
    const mesh = new Mesh(bed(area), new MeshBasicMaterial())
    const [panel, frame] = [front, side].map(
      (ray) => ray.intersectObject(mesh)[0].point.z,
    )
    expect(panel - frame).toBeGreaterThan(0.008)
  })

  it.each(states)(
    "has a headboard with buttons in its padding when %s",
    (_, bed) => {
      const mesh = new Mesh(bed(area), new MeshBasicMaterial())
      // Right under the arch of its top, over the pillows
      const outs = Array.from({ length: 80 }, (_, i) => {
        const from = new Vector3(area.x + 0.4 + (i / 79) * 1.2, 0.8, area.z + 1)
        const ray = new Raycaster(from, new Vector3(0, 0, -1))
        return ray.intersectObject(mesh)[0].point.z
      })
      const hollows = outs.filter(
        (out, i) => i > 0 && i < 79 && out < outs[i - 1] && out <= outs[i + 1],
      )
      expect(hollows.length).toBeGreaterThanOrEqual(3)
    },
  )

  it("has a quilt that no mattress pokes through at its side, when made", () => {
    const mesh = new Mesh(makeBed(area), new MeshBasicMaterial())
    const colors = mesh.geometry.getAttribute("color")
    for (let z = 8; z < 8.7; z += 0.02) {
      for (const y of [0.42, 0.47, 0.52]) {
        const from = new Vector3(area.x + 4, y, z)
        const ray = new Raycaster(from, new Vector3(-1, 0, 0))
        const [{ face }] = ray.intersectObject(mesh)
        // Not white, as the sheet is
        expect(colors.getX(face!.a), `${z} at ${y}`).toBeLessThan(0.9)
      }
    }
  })

  it("has a quilt that slides to the floor when it is unmade", () => {
    const lowest = (bed: typeof makeBed) =>
      Math.min(
        ...cornersOf(bed(area))
          .filter(({ pattern }) => pattern === "sprigs")
          .map(({ y }) => y),
      )
    expect(lowest(makeBed)).toBeGreaterThan(0.15)
    expect(lowest(unmakeBed)).toBeLessThan(0.08)
  })

  it("has that quilt hang outside the rail, which never pokes through", () => {
    const corners = cornersOf(unmakeBed(area))
    const east = area.x + area.width
    const side = boxOf(
      corners.filter(
        ({ pattern, x, y }) =>
          pattern === "wood" && x > east - 0.12 && y > 0.2 && y < 0.21,
      ),
    ).max.x
    const past = corners.filter(
      ({ pattern, x, y }) =>
        pattern !== "wood" && x > east - 0.12 && y > 0.14 && y < 0.44,
    )
    expect(past.length).toBeGreaterThan(20)
    for (const { x } of past) expect(x).toBeGreaterThan(side)
  })
})

describe("the manager's own bed", () => {
  const area = { x: 1, z: 4, width: 1, depth: 2 }
  const quiltIn = (corners: readonly Seen[]) =>
    corners.filter(({ pattern }) => pattern === "sprigs")

  const quilt = () => ownQuilt(area, smoothOn(area))

  it("is made, with a smooth blanket over it", () => {
    const onTop = quiltIn(cornersOf(quilt())).filter(
      ({ x, z }) => x > 1.25 && x < 1.75 && z > 5 && z < 5.7,
    )
    const heights = onTop.map(({ y }) => y)
    expect(heights.length).toBeGreaterThan(0)
    expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(0.03)
  })

  it("has none of the colours of a guest's bed, made or not", () => {
    const colorsOf = (shape: BufferGeometry) =>
      new Set(
        quiltIn(cornersOf(shape)).map(({ r, g, b }) =>
          [r, g, b].map((each) => each.toFixed(3)).join(),
        ),
      )
    const guests = [makeBed, unmakeBed].flatMap((bed) => [
      ...colorsOf(bed({ ...area, width: 2 })),
    ])
    const own = [...colorsOf(quilt())]
    expect(own.length).toBeGreaterThan(1)
    for (const color of own) expect(guests).not.toContain(color)
  })
})

it("throws up drops of water that are longer than they are wide, and small", () => {
  const { min, max } = boxOf(cornersOf(drop()))
  expect(max.y - min.y).toBeGreaterThan(max.x - min.x)
  expect(max.y - min.y).toBeLessThan(0.4)
})

describe("mud", () => {
  const { width, height } = CONFIG.mudPatch
  const tile = CONFIG.unitsPerTile
  const corners = cornersOf(mudPatch(CONFIG.mudPatch, tile))

  it("keeps to its patch, on top of any rug", () => {
    const box = boxOf(corners)
    expect(box.min.x).toBeGreaterThanOrEqual(-width / tile / 2)
    expect(box.max.x).toBeLessThanOrEqual(width / tile / 2)
    expect(box.min.z).toBeGreaterThanOrEqual(-height / tile / 2)
    expect(box.max.z).toBeLessThanOrEqual(height / tile / 2)
    expect(box.max.x - box.min.x).toBeGreaterThan((0.85 * width) / tile)
    expect(box.min.y).toBeGreaterThan(RUG_HEIGHT)
    expect(box.max.y).toBeLessThan(0.06)
  })

  it("has no even edge", () => {
    const outAt = new Map<number, number>()
    for (const { x, z } of corners) {
      const [right, down] = [(x * tile) / width, (z * tile) / height]
      const way = Math.round(Math.atan2(down, right) * 4)
      const out = 2 * Math.hypot(right, down)
      outAt.set(way, Math.max(outAt.get(way) ?? 0, out))
    }
    const outs = [...outAt.values()]
    expect(outs.length).toBeGreaterThan(20)
    expect(Math.max(...outs) - Math.min(...outs)).toBeGreaterThan(0.12)
  })

  it("is wet, brown, and the marks of two shoes", () => {
    for (const { r, g, b } of corners) {
      expect(r).toBeGreaterThan(g)
      expect(g).toBeGreaterThan(b)
    }
    expect(Math.max(...corners.map(({ gloss }) => gloss))).toBeGreaterThan(1)
    // The prints are darkest, with a gap between one and the other.
    const darkest = Math.min(...corners.map(({ r }) => r))
    const prints = corners.filter(({ r }) => r < darkest + 0.001)
    const sides = prints.map(({ z }) => z).sort((a, b) => a - b)
    const gaps = sides.slice(1).map((z, i) => z - sides[i])
    expect(Math.max(...gaps)).toBeGreaterThan(0.02)
  })
})

describe("a puddle", () => {
  it("is clear, wet and blue, and spreads further than mud", () => {
    const { width, height } = CONFIG.mudPatch
    const tile = CONFIG.unitsPerTile
    const corners = cornersOf(puddle(CONFIG.mudPatch, tile))
    for (const { r, g, b } of corners) {
      expect(b).toBeGreaterThan(r)
      expect(b).toBeGreaterThanOrEqual(g)
    }
    expect(Math.max(...corners.map(({ gloss }) => gloss))).toBeGreaterThan(1)
    const box = boxOf(corners)
    expect(box.max.x - box.min.x).toBeGreaterThan((1.3 * width) / tile)
    expect(box.max.z - box.min.z).toBeGreaterThan((1.3 * height) / tile)
    // Within the tile and a half that one stands on to mop it
    expect(
      Math.max(...[box.max.x, box.max.z, -box.min.x, -box.min.z]),
    ).toBeLessThan(0.75)
    expect(box.min.y).toBeGreaterThan(RUG_HEIGHT)
  })
})

describe("keys", () => {
  it("are of brass, with a matt tag", () => {
    const glosses = coversOf(keyShape(0xff0000, "1")).map(({ gloss }) => gloss)
    expect(Math.min(...glosses)).toBe(0)
    expect(Math.max(...glosses)).toBeGreaterThan(1)
  })

  it("have their room's number on them, and over their hook", () => {
    const hook = { x: 1, y: 1.35, z: 6, color: 0xff0000 }
    const places = (shape: BufferGeometry) =>
      cornersOf(shape).map(({ x, y, z }) => [x, y, z].join())
    for (const make of [
      (label: string) => keyShape(0xff0000, label),
      (label: string) => keyRack([{ ...hook, label }]),
    ]) {
      expect(places(make("1"))).toEqual(places(make("1")))
      expect(places(make("1"))).not.toEqual(places(make("2")))
    }
  })

  it("have the number of every guest room on them, each its own", () => {
    const labels = Object.values(innWorld.guestRooms).map(
      ({ keySlot }) => keySlot.label,
    )
    const countOf = (label: string) =>
      cornersOf(keyShape(0xff0000, label)).length
    const shapes = new Set<string>()
    for (const label of labels) {
      expect(countOf(label), label).toBeGreaterThan(countOf(""))
      const places = cornersOf(keyShape(0xff0000, label))
      shapes.add(places.map(({ x, y, z }) => [x, y, z].join()).join(" "))
    }
    expect(shapes.size).toBe(labels.length)
  })

  it("have a colour of their own for every guest room, far from the others", () => {
    const rooms = Object.keys(innWorld.guestRooms)
    expect(KEY_COLORS.length).toBeGreaterThanOrEqual(rooms.length)
    const rgb = (color: number) =>
      [16, 8, 0].map((shift) => ((color >> shift) & 0xff) / 255)
    const used = KEY_COLORS.slice(0, rooms.length).map(rgb)
    used.forEach((one, i) => {
      for (const other of used.slice(i + 1)) {
        const apart = Math.hypot(...one.map((value, k) => value - other[k]))
        expect(apart, `key ${i + 1}`).toBeGreaterThan(0.3)
      }
    })
  })

  it("hang over a sign of what their room is called, if it has a name", () => {
    const hook = { x: 3, y: 1.35, z: 6, color: 0xff0000, label: "2" }
    const boundsOf = (name?: string) =>
      boxOf(cornersOf(keyRack([{ ...hook, name }])))
    const [without, named] = [boundsOf(), boundsOf("Master bedroom")]
    // Off the board, as its letters are too big to go on it
    expect(named.min.y).toBeLessThan(without.min.y - 0.4)
    expect(named.min.y).toBeGreaterThan(0.05)
    expect(named.max.y).toBe(without.max.y)
    expect(named.min.x + named.max.x).toBeCloseTo(2 * hook.x)
  })

  it("hang on hooks of brass on varnished wood", () => {
    const hook = { x: 1, y: 1.35, z: 6, color: 0xff0000, label: "1" }
    const covers = coversOf(keyRack([hook]))
    expect(covers.some(({ pattern }) => pattern === "wood")).toBe(true)
    expect(Math.max(...covers.map(({ gloss }) => gloss))).toBeGreaterThan(1)
  })
})

it("has the pillow of the daybed lie on its seat, and not in it", () => {
  const parts = daybed({ x: 0, z: 0, width: 1, depth: 2 }).map(
    (shape) => new Mesh(shape, new MeshBasicMaterial()),
  )
  const isMustard = ({ geometry }: (typeof parts)[number]) =>
    cornersOf(geometry).every(({ r, b }) => r > 0.72 && b < 0.2)
  const [pillow, ...others] = parts.filter(isMustard)
  expect(others).toEqual([])
  const { min, max } = new Box3().setFromObject(pillow)
  let seen = 0
  const under: string[] = []
  for (let x = min.x; x < max.x; x += 0.02) {
    for (let z = min.z; z < max.z; z += 0.02) {
      const down = new Raycaster(new Vector3(x, 3, z), new Vector3(0, -1, 0))
      const hits = down.intersectObjects(parts)
      if (!hits.some(({ object }) => object === pillow)) continue
      seen += 1
      if (hits[0].object !== pillow) under.push(`${x}, ${z}`)
    }
  }
  expect(seen).toBeGreaterThan(200)
  expect(under).toEqual([])
})
