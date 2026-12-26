import { describe, expect, it } from "vitest"
import {
  Box3,
  BufferGeometry,
  Mesh,
  type ShaderMaterial,
  SkinnedMesh,
  Vector3,
  type Scene,
} from "three"
import { JOINTS } from "@/src/shared/render/figures"
import { toSpace } from "@/src/shared/render/space"
import { LOW_WALL_HEIGHT } from "@/src/render/walls"
import { bigBagIdOf } from "@/src/sim/litter"
import { minutesAt } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { quietInn as innWorld } from "../quietInn"
import type { GameState, Guest } from "@/src/sim/state"
import type { Place } from "@/src/sim/world"
import {
  createSight,
  isInSight,
  seenAt,
  shownIn,
} from "../shared/render/looking"
import { towelsOf } from "../sim/towelsOf"
import {
  at,
  cornerOf,
  type Places,
  game,
  guestAt,
  mudAt,
  hall,
  lobby,
  room3,
  room1,
  later,
  builtInn,
  sceneOf,
  find,
  spotOf,
} from "./shownInn"
import { still } from "./still"

describe("the fire in the stove of the lobby", () => {
  const stove = innWorld.rooms.lobby.furniture.find(
    ({ kind }) => kind === "stove",
  )!
  const fireOf = (scene: Scene) => find(scene, "fire") as Mesh

  it("burns behind the bars of its door, at any hour", () => {
    for (const step of [0, 5000, 12000]) {
      const { scene } = sceneOf(game({ ann: lobby }, { step }))
      const box = new Box3().setFromObject(fireOf(scene))
      const middle = box.getCenter(new Vector3())
      expect(middle.x).toBeCloseTo(
        (stove.x + stove.width / 2) / CONFIG.unitsPerTile,
      )
      expect(seenAt(scene, middle)).toBe("fire")
    }
    const { scene } = sceneOf(game({ ann: hall }))
    expect(shownIn(scene)).not.toContain("fire")
  })

  it("moves with the time, but not with reduced motion", () => {
    const inn = builtInn()
    const { uniforms } = fireOf(inn.scene).material as ShaderMaterial
    const secondsAt = (step: number, isCalm: boolean) => {
      inn.show(still(game({ ann: lobby }, { step })), "ann", isCalm)
      return uniforms.uSeconds.value
    }
    expect(secondsAt(100, false)).toBe(5)
    expect(secondsAt(130, false)).toBe(6.5)
    expect(secondsAt(100, true)).toBe(secondsAt(130, true))
  })
})

describe("the clock in the lobby", () => {
  /** Which way a hand points at this step: to the right, and up. */
  const pointsTo = (
    name: string,
    step: number,
    {
      alpha = 0,
      playFrom = 0,
    }: { alpha?: number; playFrom?: number | null } = {},
  ) => {
    const { scene, show } = builtInn()
    const state = game({ ann: lobby }, { step, playFrom })
    show({ ...still(state), alpha }, "ann")
    scene.updateMatrixWorld()
    const hand = find(scene, name) as Mesh
    const middle = hand.getWorldPosition(new Vector3())
    const places = hand.geometry.getAttribute("position")
    const corners = Array.from({ length: places.count }, (_, i) =>
      new Vector3()
        .fromBufferAttribute(places as never, i)
        .applyMatrix4(hand.matrixWorld)
        .sub(middle),
    )
    const far = Math.max(...corners.map((corner) => corner.length()))
    // Its end has corners to both sides of where it points.
    const tip = corners
      .filter((corner) => corner.length() > far - 0.01)
      .reduce((sum, corner) => sum.add(corner), new Vector3())
    return Math.atan2(tip.x, tip.y) / (2 * Math.PI)
  }
  const stepAt = (hour: number, minute: number) =>
    ((hour * 60 + minute - CONFIG.startMinute) * CONFIG.stepsPerDay) / 1440

  it("shows the time of the game", () => {
    // In parts of the way round, clockwise from the top
    expect(pointsTo("minute hand", stepAt(9, 15))).toBeCloseTo(0.25, 1)
    expect(pointsTo("hour hand", stepAt(9, 15))).toBeCloseTo(9.25 / 12 - 1, 1)
    expect(pointsTo("minute hand", stepAt(12, 45))).toBeCloseTo(-0.25, 1)
    expect(pointsTo("hour hand", stepAt(15, 0))).toBeCloseTo(0.25, 1)
  })

  it("goes on smoothly from one step to the next", () => {
    const step = stepAt(9, 15)
    const [from, half, to] = [
      pointsTo("minute hand", step),
      pointsTo("minute hand", step, { alpha: 0.5 }),
      pointsTo("minute hand", step + 1),
    ]
    expect(to).toBeGreaterThan(from)
    expect(half).toBeCloseTo((from + to) / 2, 6)
  })

  it("stands still in the opening scene, and starts as play does", () => {
    const atStart = pointsTo("minute hand", 0)
    const scene = { playFrom: null, alpha: 0.5 }
    for (const step of [0, 100, 250]) {
      expect(pointsTo("minute hand", step, scene)).toBeCloseTo(atStart, 6)
    }
    const started = pointsTo("minute hand", 300, { playFrom: 300 })
    expect(started).toBeCloseTo(atStart, 6)
  })

  it("is there for all to see, with a shorter hand for the hours", () => {
    const { scene } = sceneOf(game({ ann: lobby }, { step: stepAt(9, 15) }))
    const longest = ["minute hand", "hour hand"].map((name) => {
      const box = new Box3().setFromObject(find(scene, name))
      const size = box.getSize(new Vector3())
      expect(seenAt(scene, box.getCenter(new Vector3()))).toMatch(/hand$/)
      return Math.hypot(size.x, size.y)
    })
    expect(longest[0]).toBeGreaterThan(1.3 * longest[1])
    expect(shownIn(sceneOf(game({ ann: hall })).scene)).not.toContain(
      "hour hand",
    )
  })
})

describe("what players judge a room by", () => {
  const withFixture = (id: string, done: boolean) => {
    const state = game({ ann: room1 })
    return {
      ...state,
      fixtures: { ...state.fixtures, [id]: { done, work: 0 } },
    }
  }

  it("is whether the bed is made", () => {
    const { scene, show } = sceneOf(withFixture("bed-1", true))
    expect(shownIn(scene)).toContain("bed-1: made")
    expect(shownIn(scene)).not.toContain("bed-1: unmade")
    show(still(withFixture("bed-1", false)), "ann")
    expect(shownIn(scene)).not.toContain("bed-1: made")
    expect(shownIn(scene)).toContain("bed-1: unmade")
  })

  it("is whether the bed of who has left is stripped, with its pillows straight", () => {
    const withLinen = (linen: "used" | "none") => {
      const state = game({ ann: room1 })
      const bed = { done: false, work: 0, linen }
      const litter = {
        ...state.litter,
        "pillow-1": { kind: "putAway" } as const,
      }
      return { ...state, litter, fixtures: { ...state.fixtures, "bed-1": bed } }
    }
    const { scene, show } = sceneOf(withLinen("used"))
    const bedParts = () =>
      shownIn(scene)
        .filter((name) => name.startsWith("bed-1: "))
        .sort()
    expect(bedParts()).toEqual([...["bed-1: pillow, unmade", "bed-1: unmade"]])
    show(still(withLinen("none")), "ann")
    expect(bedParts()).toEqual(["bed-1: pillow, made", "bed-1: stripped"])
  })

  it("is how much coffee there is in the lobby", () => {
    const { id } = innWorld.rooms.lobby.fixtures.find(
      ({ type }) => type === "coffee",
    )!
    const start = game({ ann: innWorld.rooms.lobby.markers["hallway-door"] })
    const { scene, show } = sceneOf(start)
    expect(shownIn(scene)).toContain(`${id}: empty`)
    expect(shownIn(scene)).not.toContain(`${id}: full`)
    const { holds } = CONFIG.coffee
    const looks = Array.from({ length: holds }, (_, i) => {
      const machine = { done: true, work: 0, cups: i + 1 }
      show(
        still({ ...start, fixtures: { ...start.fixtures, [id]: machine } }),
        "ann",
      )
      const shown = shownIn(scene).filter((name) => name.startsWith(`${id}: `))
      expect(shown).toHaveLength(1)
      return shown[0]
    })
    expect(looks).not.toContain(`${id}: empty`)
    expect(looks.at(-1)).toBe(`${id}: full`)
    // Each cup less is to be seen.
    expect(new Set(looks).size).toBe(holds)
    // The same for a bigger one
    const { holds: more } = CONFIG.innShop.bigCoffeeMachine
    const looksWith = (cups: number) => {
      const machine = { done: true, work: 0, cups }
      const fixtures = { ...start.fixtures, [id]: machine }
      show(still({ ...start, fixtures, innOwns: ["bigCoffeeMachine"] }), "ann")
      return shownIn(scene).filter((name) => name.startsWith(`${id}: `))
    }
    expect(looksWith(more)).toEqual([`${id}: full`])
    expect(looksWith(holds)).not.toEqual([`${id}: full`])
    expect(looksWith(1)).not.toEqual([`${id}: empty`])
  })

  it("is how many cups are left on the board of the coffee machine", () => {
    const { id } = innWorld.rooms.lobby.fixtures.find(
      ({ type }) => type === "coffee",
    )!
    const start = game({ ann: innWorld.rooms.lobby.markers["hallway-door"] })
    const { scene, show } = sceneOf(start)
    const boardWith = (cups: number, innOwns: GameState["innOwns"] = []) => {
      const machine = { done: cups > 0, work: 0, cups }
      const fixtures = { ...start.fixtures, [id]: machine }
      show(still({ ...start, fixtures, innOwns }), "ann")
      return shownIn(scene).filter((name) => name.startsWith("cups left: "))
    }
    const { holds } = CONFIG.coffee
    const { holds: more } = CONFIG.innShop.bigCoffeeMachine
    // The sign of an empty one is in its place.
    expect(boardWith(0)).toEqual([])
    for (let cups = 1; cups <= holds; cups += 1)
      expect(boardWith(cups)).toEqual([`cups left: ${cups} of ${holds}`])
    for (let cups = 1; cups <= more; cups += 1)
      expect(boardWith(cups, ["bigCoffeeMachine"])).toEqual([
        `cups left: ${cups} of ${more}`,
      ])
    // All of it is clear of the low wall before it, down to its corners.
    for (const [cups, innOwns] of [
      [holds, []],
      [more, ["bigCoffeeMachine"]],
    ] as const) {
      const [name] = boardWith(cups, innOwns)
      scene.updateMatrixWorld()
      const { min, max } = new Box3().setFromObject(find(scene, name))
      for (const x of [min.x + 0.02, max.x - 0.02])
        for (const y of [min.y + 0.02, max.y - 0.02])
          expect(seenAt(scene, { x, y, z: max.z - 0.03 })).toBe(name)
    }
  })

  it("is what lies on its floor, until it is picked up", () => {
    const state = game({ ann: room1, bob: room3 })
    const litter = innWorld.rooms["room-1"].litter.filter(
      ({ id }) => state.litter[id].kind === "floor",
    )
    const { scene, show } = sceneOf(state)
    const ids = litter.map(({ id }) => id)
    const isLying = (id: string) => shownIn(scene).includes(id)
    expect(ids.filter(isLying)).toEqual(ids)
    for (const { id, x, y, width, height } of litter) {
      scene.updateMatrixWorld()
      const box = new Box3().setFromObject(find(scene, id))
      const middle = toSpace({ x: x + width / 2, y: y + height / 2 })
      const { x: east, z: south } = box.getCenter(new Vector3())
      expect(Math.hypot(east - middle.x, south - middle.z)).toBeLessThan(0.1)
    }
    const [first, ...others] = ids
    const without = {
      ...state,
      litter: { ...state.litter, [first]: { kind: "putAway" } },
    } as const
    show(still(without), "ann")
    expect(ids.filter(isLying)).toEqual(others)
    show(still(state), "bob")
    expect(ids.filter(isLying)).toEqual([])
  })

  /** The pillow on the floor of room 1, as it lay at first. */
  const pillow = innWorld.rooms["room-1"].litter.find(
    ({ kind }) => kind === "pillow",
  )!
  const withPillow = (
    places: Places,
    at: GameState["litter"][string],
    changes: Partial<GameState> = {},
  ) => {
    const state = game(places, changes)
    return { ...state, litter: { ...state.litter, [pillow.id]: at } }
  }

  it("is what lies on a floor where it lies now, in whichever room", () => {
    const { x, y } = at("hallway", 12, 9)
    const lying = { kind: "floor", x, y } as const
    const { scene, show } = sceneOf(withPillow({ ann: hall }, lying))
    expect(shownIn(scene)).toContain(pillow.id)
    scene.updateMatrixWorld()
    const box = new Box3().setFromObject(find(scene, pillow.id))
    const middle = toSpace({
      x: x + pillow.width / 2,
      y: y + pillow.height / 2,
    })
    const { x: east, z: south } = box.getCenter(new Vector3())
    expect(Math.hypot(east - middle.x, south - middle.z)).toBeLessThan(0.1)
    // From room 1, with its door closed, the hallway can't be seen.
    show(still(withPillow({ ann: room1 }, lying)), "ann")
    expect(shownIn(scene)).not.toContain(pillow.id)
  })

  it("is the pillow in the hand of who carries it, in sight", () => {
    const carried = { kind: "carried", by: "bob" } as const
    const places = { ann: room3, bob: room3 }
    const { scene, show } = sceneOf(withPillow(places, carried))
    show(later(still(withPillow(places, carried))), "ann")
    expect(shownIn(scene)).toContain(pillow.id)
    const held = spotOf(scene, pillow.id).sub(spotOf(scene, "bob"))
    // Up in a hand, beside them
    expect(held.y).toBeGreaterThan(0.5)
    expect(Math.hypot(held.x, held.z)).toBeLessThan(0.7)
    const box = new Box3().setFromObject(find(scene, pillow.id))
    expect(isInSight(find(scene, "bob"), box.getCenter(new Vector3()))).toBe(
      true,
    )
    // Nobody can see it in a room they aren't in.
    show(still(withPillow({ ...places, bob: room1 }, carried)), "ann")
    expect(shownIn(scene)).not.toContain(pillow.id)
  })

  it("is lit and shadowed as a key is while carried, and by its room on a floor", () => {
    const meshOf = (scene: Scene, name: string) => find(scene, name) as Mesh
    const lying = { kind: "floor", x: pillow.x, y: pillow.y } as const
    const carried = { kind: "carried", by: "bob" } as const
    const { scene, show } = sceneOf(withPillow({ ann: room1 }, lying))
    const onFloor = meshOf(scene, pillow.id).material
    expect(meshOf(scene, pillow.id).castShadow).toBe(true)
    show(still(withPillow({ ann: room3, bob: room3 }, carried)), "ann")
    const key = meshOf(scene, "key of room-3")
    expect(meshOf(scene, pillow.id).material).toBe(key.material)
    expect(meshOf(scene, pillow.id).material).not.toBe(onFloor)
    expect(meshOf(scene, pillow.id).castShadow).toBe(false)
    // Lying in a room in view that they aren't in, it casts none.
    const open = { ...game({}).doors, "hallway/room-1": true }
    show(still(withPillow({ ann: hall }, lying, { doors: open })), "ann")
    expect(shownIn(scene)).toContain(pillow.id)
    expect(meshOf(scene, pillow.id).castShadow).toBe(false)
  })

  it("is each bag where it is: on a floor in view, in a hand, or gone", () => {
    const { x, y } = at("room-1", 12, 11)
    const lying = { kind: "floor", x, y } as const
    const carried = { kind: "carried", by: "bob" } as const
    const places = { ann: room1, bob: room1 }
    const withBags = (bags: GameState["bags"]) => game(places, { bags })
    const { scene, show } = sceneOf(withBags({ "bag-a": lying }))
    expect(shownIn(scene)).toContain("bag-a")
    scene.updateMatrixWorld()
    const box = new Box3().setFromObject(find(scene, "bag-a"))
    const { width, height } = CONFIG.bagSize
    const middle = toSpace({ x: x + width / 2, y: y + height / 2 })
    const { x: east, z: south } = box.getCenter(new Vector3())
    expect(Math.hypot(east - middle.x, south - middle.z)).toBeLessThan(0.1)
    expect((find(scene, "bag-a") as Mesh).castShadow).toBe(true)

    const both = { "bag-a": lying, "bag-b": carried }
    show(later(still(withBags(both))), "ann")
    expect(shownIn(scene)).toEqual(expect.arrayContaining(["bag-a", "bag-b"]))
    const held = spotOf(scene, "bag-b").sub(spotOf(scene, "bob"))
    expect(held.y).toBeGreaterThan(0.5)
    expect(Math.hypot(held.x, held.z)).toBeLessThan(0.7)
    expect((find(scene, "bag-b") as Mesh).castShadow).toBe(false)

    show(still(withBags({ "bag-b": carried })), "ann")
    expect(shownIn(scene)).not.toContain("bag-a")
    // Nobody sees it in a room they aren't in.
    show(still(game({ ann: room3, bob: room1 }, { bags: both })), "ann")
    expect(shownIn(scene)).not.toContain("bag-a")
    expect(shownIn(scene)).not.toContain("bag-b")
  })

  it("is a towel from the closet in the hand of each who has one, or on a floor in view", () => {
    const places = { ann: room1, bob: room1 }
    const withTowels = (towels: GameState["towels"], where = places) =>
      game(where, { towels })
    const { scene, show } = sceneOf(withTowels({}))
    const shapes = new Set<BufferGeometry>()
    scene.traverse((object) => {
      if (object instanceof Mesh) shapes.add(object.geometry)
    })
    const [one, two] = Object.keys(towelsOf("ann", "bob"))
    const meshOf = (id: string) => find(scene, id) as Mesh
    show(later(still(withTowels(towelsOf("bob")))), "ann")
    expect(shownIn(scene)).toContain(one)
    const held = spotOf(scene, one).sub(spotOf(scene, "bob"))
    expect(held.y).toBeGreaterThan(0.5)
    expect(Math.hypot(held.x, held.z)).toBeLessThan(0.7)
    expect(meshOf(one).castShadow).toBe(false)
    // Its shape was made with the inn, for the graphics card to have.
    expect(shapes).toContain(meshOf(one).geometry)

    const { x, y } = at("room-1", 12, 11)
    const lying = { kind: "floor", x, y, is: "clean", count: 1 } as const
    const both = { ...towelsOf("ann", "bob"), [one]: lying }
    show(still(withTowels(both)), "ann")
    expect(shownIn(scene)).toEqual(expect.arrayContaining([one, two]))
    scene.updateMatrixWorld()
    const box = new Box3().setFromObject(meshOf(one))
    const { width, height } = CONFIG.towel.size
    const middle = toSpace({ x: x + width / 2, y: y + height / 2 })
    const { x: east, z: south } = box.getCenter(new Vector3())
    expect(Math.hypot(east - middle.x, south - middle.z)).toBeLessThan(0.1)
    expect(meshOf(one).castShadow).toBe(true)
    // On top of any rug, as all that lies there
    expect(box.min.y).toBeGreaterThan(0)
    // Unlike the used ones of a room
    expect(meshOf(one).geometry).not.toBe(meshOf("towels-1").geometry)

    // Out of sight in another room
    show(still(withTowels(both, { ann: room3, bob: room1 })), "ann")
    expect(shownIn(scene)).not.toContain(one)
    expect(shownIn(scene)).not.toContain(two)
    show(still(withTowels({})), "ann")
    expect(shownIn(scene)).not.toContain(one)
  })

  it("is the linen of a bed in a hand or on a floor in view, unlike each other", () => {
    const { x, y } = at("room-1", 12, 11)
    const linen = {
      "linen-1": { kind: "floor", x, y, is: "used" },
      "linen-2": { kind: "carried", by: "bob", is: "clean" },
    } as const
    const { scene, show } = sceneOf(game({ ann: room1, bob: room1 }))
    const [lies, held] = ["linen-1", "linen-2"] as const
    const shapeOf = (id: string) => (find(scene, id) as Mesh).geometry
    show(later(still(game({ ann: room1, bob: room1 }, { linen }))), "ann")
    expect(shownIn(scene)).toEqual(expect.arrayContaining([lies, held]))
    const cleanShape = shapeOf(held)
    expect(shapeOf(lies)).not.toBe(cleanShape)
    // Once it is swapped it looks like the other.
    const clean = { [lies]: { ...linen[lies], is: "clean" } } as const
    show(still(game({ ann: room1, bob: room1 }, { linen: clean })), "ann")
    expect(shapeOf(lies)).toBe(cleanShape)
    expect(shownIn(scene)).toContain(lies)
    expect(shownIn(scene)).not.toContain(held)
    show(still(game({ ann: room1, bob: room1 })), "ann")
    expect(shownIn(scene)).not.toContain(lies)
  })

  it("is sheets and towels in one hand, the towels on top, each as they are", () => {
    const { scene, show } = sceneOf(game({ ann: room1, bob: room1 }))
    const shapes = (["used", "wet", "clean"] as const).map((is) => {
      const by = { kind: "carried", by: "bob", is } as const
      const held = {
        linen: { "linen-1": by },
        towels: { "towel-1": { ...by, count: 1 } },
      }
      show(later(still(game({ ann: room1, bob: room1 }, held))), "ann")
      expect(spotOf(scene, "towel-1").y).toBeGreaterThan(
        spotOf(scene, "linen-1").y,
      )
      return ["linen-1", "towel-1"].map(
        (id) => (find(scene, id) as Mesh).geometry,
      )
    })
    expect(new Set(shapes.flat()).size).toBe(6)
  })

  describe("in the supply closet", () => {
    const closet = at("supply-closet", 5, 3)
    const withLaundry = (
      laundry: Partial<GameState["laundry"]>,
      place: Place = closet,
    ) => {
      const state = game({ ann: place })
      return { ...state, laundry: { ...state.laundry, ...laundry } }
    }
    const { scene, show } = sceneOf(withLaundry({}))
    const namesWith = (part: string) =>
      shownIn(scene).filter((name) => name.includes(part))

    it("is every sheet and towel on the shelves, one by one, in a place of its own", () => {
      const { spares } = CONFIG.innShop.spareLinen
      expect(spares).toBeGreaterThan(CONFIG.linen.spares)
      const all = Object.keys(innWorld.guestRooms).length + spares
      const counts = Array.from({ length: all + 1 }, (_, i) => i)
      for (const count of counts) {
        show(still(withLaundry({ sheets: count, towels: all - count })), "ann")
        expect(namesWith("sheets on the shelf")).toHaveLength(count)
        expect(namesWith("towels on the shelf")).toHaveLength(all - count)
      }
      show(still(withLaundry({ sheets: all, towels: all })), "ann")
      scene.updateMatrixWorld()
      const boxes = namesWith("on the shelf").map((name) =>
        new Box3().setFromObject(find(scene, name)).expandByScalar(-0.005),
      )
      for (const [i, box] of boxes.entries())
        for (const other of boxes.slice(i + 1))
          expect(box.intersectsBox(other)).toBe(false)
      // Each on its own piece of furniture
      for (const [kind, part] of [
        ["linens", "sheets on the shelf"],
        ["towels", "towels on the shelf"],
      ] as const) {
        const { x, width } = innWorld.rooms["supply-closet"].furniture.find(
          (piece) => piece.kind === kind,
        )!
        const [from, to] = [x, x + width].map(
          (edge) => toSpace({ x: edge, y: 0 }).x,
        )
        for (const name of namesWith(part)) {
          const box = new Box3().setFromObject(find(scene, name))
          expect(box.min.x).toBeGreaterThan(from)
          expect(box.max.x).toBeLessThan(to)
        }
      }
    })

    it("is how far each machine is, with one more light on for each third, and all once it is done", () => {
      const load = { sheets: 1, towels: 1 }
      for (const machine of ["washer", "dryer"] as const) {
        const takes = CONFIG.linen[machine === "washer" ? "washes" : "dries"]
        const now = minutesAt(withLaundry({}).step, CONFIG)
        /** What is seen of it once it has done this share of a load. */
        const shown = (share: number | null) => {
          const until = Math.ceil(now + (1 - (share ?? 0)) * takes)
          const each = share === null ? null : { ...load, until }
          show(still(withLaundry({ [machine]: each })), "ann")
          return namesWith(`${machine}: `)
        }
        const withLights = (...colors: string[]) =>
          ["laundry", ...colors].map((each) => `${machine}: ${each}`).sort()
        expect(shown(null)).toEqual([])
        expect(shown(0)).toEqual(withLights("red"))
        expect(shown(0.25)).toEqual(withLights("red"))
        expect(shown(0.5)).toEqual(withLights("red", "orange"))
        expect(shown(0.9)).toEqual(withLights("red", "orange", "yellow"))
        expect(shown(1.1)).toEqual(
          withLights("red", "orange", "yellow", "green"),
        )
      }
    })

    it("is the laundry going round while a machine runs, but not with reduced motion", () => {
      const load = { sheets: 1, towels: 1 }
      const turnAt = (until: number, steps: number, isCalm = false) => {
        const state = withLaundry({ washer: { ...load, until } })
        show(still({ ...state, step: state.step + steps }), "ann", isCalm)
        return find(scene, "washer: laundry").rotation.z
      }
      expect(turnAt(10 ** 6, 5)).not.toBe(turnAt(10 ** 6, 0))
      expect(turnAt(10 ** 6, 5, true)).toBe(turnAt(10 ** 6, 0, true))
      expect(turnAt(0, 5)).toBe(turnAt(0, 0))
    })
  })

  it("is the pillow back on its bed, made or not, once it is put back", () => {
    const back = { kind: "putAway" } as const
    const onBed = (done: boolean, at: GameState["litter"][string]) => {
      const state = withPillow({ ann: room1 }, at)
      const fixtures = { ...state.fixtures, "bed-1": { done, work: 0 } }
      const { scene } = sceneOf({ ...state, fixtures })
      return ["bed-1: pillow, made", "bed-1: pillow, unmade", pillow.id].filter(
        (name) => shownIn(scene).includes(name),
      )
    }
    expect(onBed(true, back)).toEqual(["bed-1: pillow, made"])
    expect(onBed(false, back)).toEqual(["bed-1: pillow, unmade"])
    const lying = { kind: "floor", x: pillow.x, y: pillow.y } as const
    expect(onBed(true, lying)).toEqual([pillow.id])
  })

  it("is the pillow back on a bed that somebody lies in, as on a made one", () => {
    const { x, y, height } = innWorld.rooms["room-1"].fixtures[0]
    const sleeper: Guest = {
      ...guestAt({ x: x + 1600, y: y + height / 2 }),
      ...{ room: "room-1", plan: "stay", doing: "sleeping" },
    }
    const shownWith = (done: boolean, at: GameState["litter"][string]) => {
      const guests = [sleeper]
      const state = withPillow({ ann: room1 }, at, { guests })
      const fixtures = { ...state.fixtures, "bed-1": { done, work: 0 } }
      const { scene } = sceneOf({ ...state, fixtures })
      return shownIn(scene).filter((name) => /^bed-1: /.test(name))
    }
    const lying = { kind: "floor", x: pillow.x, y: pillow.y } as const
    const sleptIn = ["bed-1: slept in", "bed-1: with sleepers"]
    for (const done of [true, false]) {
      expect(shownWith(done, { kind: "putAway" })).toEqual(
        ["bed-1: pillow, made", ...sleptIn].sort(),
      )
      expect(shownWith(done, lying)).toEqual(sleptIn)
    }
  })

  it("is the towels on their rail once hung back, whatever lies in other rooms", () => {
    const towels = innWorld.rooms["room-1"].litter.find(
      ({ kind }) => kind === "towels",
    )!
    const onRails = (at: GameState["litter"][string], place: Place) => {
      const state = game({ ann: place })
      const litter = { ...state.litter, [towels.id]: at }
      const { scene } = sceneOf({ ...state, litter })
      return shownIn(scene).filter((name) =>
        name.includes(": towels on the rail"),
      )
    }
    const inRoom1 = at("room-1-bathroom", 3, 10)
    const back = { kind: "putAway" } as const
    expect(onRails(back, inRoom1)).toEqual([
      "room-1-bathroom: towels on the rail",
    ])
    const lying = { kind: "floor", x: towels.x, y: towels.y } as const
    expect(onRails(lying, inRoom1)).toEqual([])
    expect(onRails({ kind: "carried", by: "ann" }, inRoom1)).toEqual([])
    // Those of who has left can be told from clean ones, until they are taken.
    expect(onRails({ kind: "used" }, inRoom1)).toEqual([
      "room-1-bathroom: towels on the rail, used",
    ])
    expect(onRails({ kind: "inWash" }, inRoom1)).toEqual([])
    expect(onRails(lying, at("room-3-bathroom", 3, 10))).toEqual([
      "room-3-bathroom: towels on the rail",
    ])
  })

  it("is each bin as full as it is", () => {
    const inBin = (bins: GameState["bins"]) => {
      const { scene } = sceneOf(game({ ann: room1 }, { bins }))
      return shownIn(scene).filter((name) => name.includes("in the bin"))
    }
    const full = CONFIG.binHolds
    expect(inBin({ "room-3": 0, "room-1": 0 })).toEqual([])
    expect(inBin({ "room-3": 0, "room-1": 1 })).toEqual([
      "room-1: 1 in the bin",
    ])
    expect(inBin({ "room-3": full, "room-1": full })).toEqual([
      `room-1: ${full} in the bin`,
    ])
    // Room 3's is drawn too, where it can be seen.
    const { scene } = sceneOf(
      game({ ann: room3 }, { bins: { "room-3": full, "room-1": 0 } }),
    )
    expect(shownIn(scene)).toContain(`room-3: ${full} in the bin`)
  })

  it("is a bigger bin as full as it is, of all that it holds", () => {
    const { scene, show } = builtInn()
    const { binHolds, innShop } = CONFIG
    const { holds } = innShop.biggerBins
    const inBin = (count: number, innOwns: GameState["innOwns"]) => {
      const bins = { "room-3": 0, "room-1": count }
      show(still(game({ ann: room1 }, { bins, innOwns })), "ann")
      const shown = shownIn(scene).filter((name) =>
        / in the (bigger )?bin$/.test(name),
      )
      expect(shown).toHaveLength(1)
      return new Box3().setFromObject(find(scene, shown[0])).max.y
    }
    const full = inBin(binHolds, [])
    // What fills a small one doesn't fill it, and what fills it heaps up as high.
    expect(inBin(binHolds, ["biggerBins"])).toBeLessThan(full - 0.05)
    expect(inBin(holds, ["biggerBins"])).toBeCloseTo(full, 2)
    const heights = Array.from({ length: holds }, (_, i) =>
      inBin(i + 1, ["biggerBins"]),
    )
    expect(heights).toEqual(heights.toSorted((one, other) => one - other))
    expect(new Set(heights).size).toBe(holds)
  })

  it("is the big can as full as it is", () => {
    const [closet, { can, markers }] = Object.entries(innWorld.rooms).find(
      ([, room]) => room.can,
    )!
    const { scene, show } = builtInn()
    const { x, y, width, height } = can!
    const middle = toSpace({ x: x + width / 2, y: y + height / 2 })
    for (let count = 0; count <= CONFIG.canHolds; count += 1) {
      const cans = { [closet]: count }
      show(still(game({ ann: markers.entrance }, { cans })), "ann")
      const shown = shownIn(scene).filter((name) => name.includes("in the can"))
      expect(shown).toEqual(
        count === 0 ? [] : [`${closet}: ${count} in the can`],
      )
      // One sees them from where the camera is, from the first on.
      if (count === 0) continue
      const top = new Box3().setFromObject(find(scene, shown[0])).max.y
      const spot = { x: middle.x, y: top - 0.02, z: middle.z }
      expect(isInSight(scene, spot), `${count}`).toBe(true)
    }
  })

  it("is the big bin in the street as full as it is", () => {
    const { dumpster, markers } = innWorld.rooms.street
    const { scene, show } = builtInn()
    const { x, y, width, height } = dumpster!
    const middle = toSpace({ x: x + width / 2, y: y + height / 2 })
    for (let count = 0; count <= CONFIG.garbage.binHolds; count += 1) {
      const dumpsters = { street: count }
      show(still(game({ ann: markers["front-door"] }, { dumpsters })), "ann")
      const shown = shownIn(scene).filter((name) =>
        name.includes("in the dumpster"),
      )
      expect(shown).toEqual(
        count === 0 ? [] : [`street: ${count} in the dumpster`],
      )
      if (count === 0) continue
      const top = new Box3().setFromObject(find(scene, shown[0])).max.y
      const spot = { x: middle.x, y: top - 0.02, z: middle.z }
      expect(isInSight(scene, spot), `${count}`).toBe(true)
    }
  })

  it("is a big bag larger than a bag, on the floor and in hand, where it hides no eyes", () => {
    const { x, y } = at("room-1", 12, 11)
    const lying = { kind: "floor", x, y } as const
    const carried = { kind: "carried", by: "bob" } as const
    const { scene, show } = builtInn()
    const big = bigBagIdOf("supply-closet", 0)
    const boxOf = (id: string, bag: GameState["bags"][string]) => {
      const places = { ann: room1, bob: room1 }
      const state = game(places, { bags: { [id]: bag } })
      show(still(state), "ann")
      show(later(still(state)), "ann")
      scene.updateMatrixWorld()
      return new Box3().setFromObject(find(scene, id))
    }
    for (const each of [lying, carried]) {
      const [large, small] = [big, "bag-a"].map((id) =>
        boxOf(id, each).getSize(new Vector3()),
      )
      expect(large.x).toBeGreaterThan(1.25 * small.x)
      expect(large.y).toBeGreaterThan(1.25 * small.y)
    }
    const middle = boxOf(big, lying).getCenter(new Vector3())
    const { width, height } = CONFIG.bigBagSize
    const there = toSpace({ x: x + width / 2, y: y + height / 2 })
    expect(Math.hypot(middle.x - there.x, middle.z - there.z)).toBeLessThan(0.1)
    const held = boxOf(big, carried)
    // It hangs clear of the low walls in front, and hides neither eye.
    expect(held.min.y).toBeGreaterThanOrEqual(LOW_WALL_HEIGHT)
    const { bones } = (find(scene, "bob") as SkinnedMesh).skeleton
    for (const eye of ["leftEye", "rightEye"] as const) {
      const spot = bones[JOINTS.indexOf(eye)].getWorldPosition(new Vector3())
      expect(isInSight(find(scene, big), spot), eye).toBe(true)
    }
  })

  it.each(Object.keys(innWorld.guestRooms))(
    "has nothing in front of what lies on the floor of %s, wherever it lands",
    (map) => {
      const { litter } = innWorld.rooms[map]
      const ann = innWorld.guestRooms[map].guestDestination
      const state = game({ ann })
      const { scene, show } = builtInn()
      show(still(state), "ann")
      const corners = litter.flatMap(
        ({ id, width, height, landsAt = [], ...at }) => {
          const { geometry } = find(scene, id) as Mesh
          const places = geometry.getAttribute("position")
          return [{ x: at.x, y: at.y }, ...landsAt].flatMap(({ x, y }) => {
            const middle = toSpace({ x: x + width / 2, y: y + height / 2 })
            return Array.from({ length: places.count / 3 }, (_, i) => ({
              ...{ id, x: middle.x + places.getX(3 * i) },
              y: places.getY(3 * i),
              z: middle.z + places.getZ(3 * i),
            }))
          })
        },
      )
      const gone = Object.fromEntries(
        Object.keys(state.litter).map((id) => [
          id,
          { kind: "putAway" } as const,
        ]),
      )
      for (const done of [true, false]) {
        const fixtures = Object.fromEntries(
          Object.keys(state.fixtures).map((id) => [id, { done, work: 0 }]),
        )
        show(still({ ...state, fixtures, litter: gone }), "ann")
        const isSeen = createSight(scene)
        for (const { id, ...point } of corners) {
          expect(isSeen(point), `${id}: ${JSON.stringify(point)}`).toBe(true)
        }
      }
    },
  )

  it("is things of a kind all of one shape", () => {
    const { scene } = builtInn()
    for (const kind of ["towels", "pillow", "bottle", "sock", "book"]) {
      const shapes = Object.values(innWorld.rooms)
        .flatMap(({ litter }) => litter)
        .filter((thing) => thing.kind === kind)
        .map(({ id }) => (find(scene, id) as Mesh).geometry)
      expect(shapes.length).toBeGreaterThan(1)
      expect(new Set(shapes).size, kind).toBe(1)
    }
  })

  it("has rain fall through the opening scene too", () => {
    const { scene, show } = builtInn()
    const rainedAt = (step: number) => {
      const state = game({ ann: room1 }, { step, playFrom: null })
      show(still(state), "ann")
      const rained = new Set<unknown>()
      scene.traverse((object) => {
        if (!(object instanceof Mesh)) return
        const { uniforms } = object.material as Partial<ShaderMaterial>
        if (uniforms?.uSeconds) rained.add(uniforms.uSeconds.value)
      })
      return [...rained]
    }
    expect([100, 106].map(rainedAt)).toEqual([[5], [5.3]])
  })

  it("is the mud in their own room, until it is cleaned", () => {
    const mud = [
      mudAt("a", at("hallway", 4, 8)),
      mudAt("b", at("hallway", 6, 9)),
      mudAt("c", at("room-3", 8, 10)),
    ]
    const { scene, show } = sceneOf(game({ ann: hall }, { mud }))
    const mudShown = () => {
      const spots: string[] = []
      scene.traverseVisible(({ name, position }) => {
        if (name === "mud") spots.push(`${position.x}, ${position.z}`)
      })
      return spots
    }
    // Mud's place is its corner, and it is drawn around its middle.
    const { width, height } = CONFIG.mudPatch
    expect([width, height]).toEqual([2400, 1200])
    /** Where it is drawn, from the corner of its room. */
    const inRoomAt = (room: string, x: number, z: number) => {
      const corner = cornerOf(room)
      return `${corner.x + x}, ${corner.z + z}`
    }
    expect(mudShown()).toEqual([
      inRoomAt("hallway", 4.375, 8.1875),
      inRoomAt("hallway", 6.375, 9.1875),
    ])
    show(still(game({ ann: hall }, { mud: mud.slice(1) })), "ann")
    expect(mudShown()).toEqual([inRoomAt("hallway", 6.375, 9.1875)])
    show(still(game({ ann: room3 }, { mud })), "ann")
    expect(mudShown()).toEqual([inRoomAt("room-3", 8.375, 10.1875)])
  })
})
