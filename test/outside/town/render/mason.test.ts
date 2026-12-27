import { describe, expect, it } from "vitest"
import { createMason } from "@/src/outside/town/render/mason"

const heights = (shape: ReturnType<ReturnType<typeof createMason>["finish"]>) =>
  Array.from({ length: shape!.getAttribute("position").count }, (_, i) =>
    shape!.getAttribute("position").getY(i),
  )

describe("what the town is built of", () => {
  it("stands where it is put, turned as it is told", () => {
    const mason = createMason()
    mason.at({ x: 10, z: 20, turn: 1 }, () =>
      mason.box([0, 0, 0], [2, 1, 1], 0xffffff),
    )
    const shape = mason.finish()!
    shape.computeBoundingBox()
    const { min, max } = shape.boundingBox!
    expect(max.y).toBeCloseTo(1)
    // A quarter turned, it goes along the other way.
    expect(max.x - min.x).toBeCloseTo(1, 1)
    expect(max.z - min.z).toBeCloseTo(2, 1)
    expect((min.x + max.x) / 2).toBeCloseTo(10, 1)
    expect((min.z + max.z) / 2).toBeCloseTo(20, 1)
  })

  it("has the outside of a rod outside, whichever way it goes", () => {
    for (const to of [
      [1, 0, 0],
      [-1, 0, 0],
      [0, 0, 1],
      [0, 1, 0],
      [0.5, 0.3, -0.8],
    ] as const) {
      const mason = createMason({ isWhole: true })
      mason.rod([[0, 0, 0], to], 0.1, 0xffffff, 8)
      const shape = mason.finish()!
      const [places, normals] = [
        shape.getAttribute("position"),
        shape.getAttribute("normal"),
      ]
      const index = shape.index!
      for (let i = 0; i < index.count; i += 3) {
        const own = [0, 1, 2].map((by) => index.getX(i + by))
        const [a, b, c] = own.map((at) => [
          places.getX(at),
          places.getY(at),
          places.getZ(at),
        ])
        const [u, v] = [b, c].map((each) => each.map((n, by) => n - a[by]))
        const flat = [
          u[1] * v[2] - u[2] * v[1],
          u[2] * v[0] - u[0] * v[2],
          u[0] * v[1] - u[1] * v[0],
        ]
        expect(
          flat[0] * normals.getX(own[0]) +
            flat[1] * normals.getY(own[0]) +
            flat[2] * normals.getZ(own[0]),
        ).toBeGreaterThan(0)
      }
    }
  })

  it("has no sides that neither the camera nor the moon sees", () => {
    const mason = createMason()
    mason.box([0, 0, 0], [1, 1, 1], 0xffffff, { soft: 0 })
    const normals = mason.finish()!.getAttribute("normal")
    for (let i = 0; i < normals.count; i += 1) {
      expect(normals.getY(i)).toBeGreaterThan(-0.5)
      expect(normals.getZ(i)).toBeGreaterThan(-0.9)
    }
  })

  it("has the sides of a box meet its top where its edges are too fine to be made soft", () => {
    const mason = createMason({ isWhole: true })
    mason.box([0, 0, 0], [1, 1, 1], 0xffffff, { soft: 0.01 })
    const high = heights(mason.finish())
    // No slit in between, that shows what is behind the box
    expect(new Set(high.map((y) => y.toFixed(4))).size).toBe(2)
  })

  it("has no holes in a box with soft edges, but for its foot", () => {
    const mason = createMason({ isWhole: true })
    mason.box([0, 0, 0], [1, 1, 1], 0xffffff, { soft: 0.1 })
    const shape = mason.finish()!
    const [places, index] = [shape.getAttribute("position"), shape.index!]
    const cornerOf = (i: number) => {
      const at = index.getX(i)
      return [places.getX(at), places.getY(at), places.getZ(at)].map((n) =>
        n.toFixed(3),
      )
    }
    const edges = new Set<string>()
    for (let i = 0; i < index.count; i += 3) {
      const three = [cornerOf(i), cornerOf(i + 1), cornerOf(i + 2)]
      three.forEach((from, j) =>
        edges.add(`${from.join()} ${three[(j + 1) % 3].join()}`),
      )
    }
    // Along every edge but those on the ground lies another side, the other way round.
    const open = [...edges].filter((edge) => {
      const [from, to] = edge.split(" ")
      const isOnGround = [from, to].every(
        (each) => Number(each.split(",")[1]) === 0,
      )
      return from !== to && !isOnGround && !edges.has(`${to} ${from}`)
    })
    expect(open).toEqual([])
  })

  it("is nothing where nothing was built", () => {
    expect(createMason().finish()).toBeNull()
  })

  it("goes over from one colour to the next where each corner has its own", () => {
    const mason = createMason()
    const colors = [0x100000, 0x200000, 0x300000, 0x400000] as const
    mason.patch(
      [
        [0, 0, 1],
        [1, 0, 1],
        [1, 0, 0],
        [0, 0, 0],
      ],
      colors,
    )
    const tint = mason.finish()!.getAttribute("tint")
    colors.forEach((color, i) =>
      expect(Math.round(tint.getX(i) * 255)).toBe(color >> 16),
    )
  })

  it("keeps what a thing glows with, and which house it is of", () => {
    const mason = createMason()
    mason.box([0, 0, 0], [1, 1, 1], 0xff0000)
    mason.with({ glow: 2, house: 3 }, () =>
      mason.box([0, 5, 0], [1, 1, 1], 0xff0000),
    )
    const shape = mason.finish()!
    const [tint, kind] = [
      shape.getAttribute("tint"),
      shape.getAttribute("kind"),
    ]
    heights(shape).forEach((y, i) => {
      expect(tint.getW(i) > 0).toBe(y >= 5)
      expect(kind.getZ(i) > 0).toBe(y >= 5)
    })
  })
})
