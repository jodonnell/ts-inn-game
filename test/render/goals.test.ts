import { afterAll, describe, expect, it, vi } from "vitest"
import { Box3, Mesh, Vector3, type ShaderMaterial, type Texture } from "three"
import { flatten } from "@/src/render/camera"
import type { Frame } from "@/src/render/frame"
import { createInnScene, type InnScene } from "@/src/render/innScene"
import { toSpace } from "@/src/render/space"
import { bedOf } from "@/src/sim/beds"
import { CONFIG } from "@/src/sim/config"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import { middleOf, roomAt, type Place, type Rect } from "@/src/sim/world"
import { quietInn as world } from "../quietInn"
import { towelsOf } from "../sim/towelsOf"
import { shownIn } from "./looking"

const begun = createGame(world, { seed: 1, players: [] })
const inMiddleOf = (room: string) => middleOf(world.rooms[room].floors[0])
const things = Object.entries(world.rooms).flatMap(([room, { litter }]) =>
  litter.map(({ id, kind }) => ({ id, kind, room })),
)
const pillow = things.find(({ kind }) => kind === "pillow")!
const towels = things.find(({ kind }) => kind === "towels")!
const bottle = things.find(({ kind }) => kind === "bottle")!
const [shoe, book] = ["shoe", "book"].map((each) =>
  things.find(({ kind }) => kind === each)!,
)
const { room } = pillow
const bed = bedOf(world, room)!
const bathroom = world.guestRooms[towels.room].bathroom!
const [wardrobe, desk] = ["wardrobe", "writing-desk"].map((each) =>
  world.rooms[room].furniture.find(({ kind }) => kind === each)!,
)
const lobby = roomAt(world, world.desk)
const [street, { dumpster }] = Object.entries(world.rooms).find(
  ([, each]) => each.dumpster,
)!
const closet = "supply-closet"
const shelves = world.rooms[closet].furniture.find(
  ({ kind }) => kind === "towels",
)!

const gameOf = (
  places: Readonly<Record<string, Place>>,
  change: Partial<GameState> = {},
): GameState => ({
  ...{ ...begun, guests: [], mud: [], ...change },
  players: Object.entries(places).map(([id, place]) => ({ id, place })),
})
const holding = (id: string, by = "ann"): Partial<GameState> => ({
  litter: { ...begun.litter, [id]: { kind: "carried", by } },
})
const BAG: Partial<GameState> = {
  bags: { "bag-1": { kind: "carried", by: "ann" } },
}
const TOWEL: Partial<GameState> = { towels: towelsOf("ann") }
const wanting: Guest = {
  ...begun.guests[0],
  ...{ id: "gus", room, plan: "stay", place: inMiddleOf(room) },
  wants: { what: "towel", since: 0 },
}

let inn: InnScene | undefined
afterAll(() => inn?.dispose())
const show = (state: GameState, change: Partial<Frame> = {}, calm = false) => {
  inn ??= createInnScene(world)
  inn.show(
    { previous: state, current: state, alpha: 0, ...change },
    "ann",
    calm,
  )
  inn.scene.updateMatrixWorld()
  return inn.scene
}
/** The marks that are shown, by what they are on. */
const marksIn = (state: GameState) =>
  shownIn(show(state)).filter((name) => name.startsWith("goes in "))
const partsOf = (name: string) => {
  const parts: Mesh[] = []
  inn!.scene.traverse((each) => {
    if (each instanceof Mesh && each.name === name) parts.push(each)
  })
  return parts
}
/** How strong a mark is, before what hides some of it. */
const strengthOf = (name: string) =>
  Math.max(
    ...partsOf(name).map(({ material }) => {
      const { uShare, uPulse } = (material as ShaderMaterial).uniforms
      return Number(uShare.value) * Number(uPulse.value)
    }),
  )

describe("the marks on where what one holds goes", () => {
  type Case = readonly [string, Place, Partial<GameState>, string, Rect]
  const CASES: readonly Case[] = [
    ["a pillow", inMiddleOf(room), holding(pillow.id), `bed ${bed.id}`, bed],
    [
      ...(["towels", inMiddleOf(bathroom), holding(towels.id)] as const),
      ...([`rail ${bathroom}`, world.rooms[bathroom].rail!] as const),
    ],
    [
      ...(["rubbish", inMiddleOf(room), holding(bottle.id)] as const),
      ...([`bin ${room}`, world.rooms[room].bin!] as const),
    ],
    [
      ...(["a shoe", inMiddleOf(room), holding(shoe.id)] as const),
      ...([`wardrobe ${room}`, wardrobe] as const),
    ],
    [
      ...(["a book", inMiddleOf(room), holding(book.id)] as const),
      ...([`writing-desk ${room}`, desk] as const),
    ],
    ["a bag", inMiddleOf(street), BAG, `dumpster ${street}`, dumpster!],
    [
      ...(["a bag in the closet", inMiddleOf(closet), BAG] as const),
      ...([`can ${closet}`, world.rooms[closet].can!] as const),
    ],
    ["a towel", inMiddleOf(closet), TOWEL, `towels ${closet}`, shelves],
    ...(
      [
        ["used", "washer"],
        ["wet", "dryer"],
      ] as const
    ).map(([is, machine]): Case => [
      ...([`${is} linen`, inMiddleOf(closet)] as const),
      {
        linen: { "linen-1": { kind: "carried", by: "ann", is } },
      },
      `${machine} ${closet}`,
      world.rooms[closet].furniture.find(({ kind }) => kind === machine)!,
    ]),
  ]

  it.each(CASES)(
    "are round it, right there, for %s, and gone with empty hands",
    (_, place, held, name, area) => {
      expect(marksIn(gameOf({ ann: place }, held))).toContain(`goes in ${name}`)
      const [part] = partsOf(`goes in ${name}`)
      const box = new Box3().setFromObject(part)
      const middle = flatten(box.getCenter(new Vector3()))
      const there = flatten(toSpace(middleOf(area), 0.5))
      const off = Math.hypot(middle.x - there.x, middle.y - there.y)
      expect(off).toBeLessThan(0.6)
      expect(marksIn(gameOf({ ann: place }))).toEqual([])
    },
  )

  it("are in one's own window only, for one's own hands", () => {
    const places = { ann: inMiddleOf(room), bob: inMiddleOf(room) }
    expect(marksIn(gameOf(places, holding(pillow.id, "bob")))).toEqual([])
  })

  it("are round the guest who is up for a towel that they want, wherever they walk, and not on the bed", () => {
    const guests = [wanting]
    const state = gameOf({ ann: inMiddleOf(room) }, { ...TOWEL, guests })
    expect(new Set(marksIn(state))).toEqual(new Set(["goes in guest"]))
    const placeOf = () =>
      partsOf("goes in guest")[0].getWorldPosition(new Vector3())
    const before = placeOf()
    const { x, y } = wanting.place
    const moved = { ...wanting, place: { x: x + CONFIG.unitsPerTile, y } }
    const current = { ...state, guests: [moved] }
    show(current, { previous: state, alpha: 0.5 })
    expect(placeOf().x - before.x).toBeCloseTo(0.5)
  })

  it("are fainter on a door that only leads there", () => {
    const door = world.rooms[lobby].doors.find(({ to }) => to.room === street)!
    const name = `goes in door ${door.id}`
    expect(marksIn(gameOf({ ann: inMiddleOf(lobby) }, BAG))).toContain(name)
    const onDoor = strengthOf(name)
    marksIn(gameOf({ ann: inMiddleOf(street) }, BAG))
    expect(onDoor).toBeLessThan(0.7 * strengthOf(`goes in dumpster ${street}`))
  })

  it("lead to the fuse box while the power is out", () => {
    const box = world.fuseBox!
    const hallway = roomAt(world, { x: box.x, y: box.y + box.height })
    const out = {
      step: 20 * CONFIG.stepsPerSecond,
      power: { out: 0, work: 0 },
    }
    const name = `goes in fuses ${hallway}`
    expect(marksIn(gameOf({ ann: inMiddleOf(hallway) }, out))).toContain(name)
    const [part] = partsOf(name)
    const middle = new Box3().setFromObject(part).getCenter(new Vector3())
    const there = toSpace({ x: middleOf(box).x, y: box.y + box.height }, 1.4)
    const [seen, wanted] = [flatten(middle), flatten(there)]
    expect(Math.hypot(seen.x - wanted.x, seen.y - wanted.y)).toBeLessThan(0.6)
    const doors = marksIn(gameOf({ ann: inMiddleOf(lobby) }, out))
    expect(new Set(doors).size).toBe(1)
    expect(doors[0]).toMatch(/^goes in door/)
  })

  it("come and go slowly and gently, but are still with reduced motion", () => {
    const state = gameOf({ ann: inMiddleOf(room) }, holding(pillow.id))
    const name = `goes in bed ${bed.id}`
    const over = (calm: boolean) =>
      Array.from({ length: 8 * CONFIG.stepsPerSecond }, (_, step) => {
        show({ ...state, step }, {}, calm)
        return strengthOf(name)
      })
    const moving = over(false)
    expect(Math.max(...moving) - Math.min(...moving)).toBeGreaterThan(0.1)
    expect(Math.min(...moving)).toBeGreaterThan(0.5)
    moving.slice(1).forEach((each, i) => {
      expect(Math.abs(each - moving[i])).toBeLessThan(0.05)
    })
    expect(new Set(over(true)).size).toBe(1)
  })

  it("are gone again once the graphics card has taken all in, with the game paused", () => {
    const state = gameOf({ ann: inMiddleOf(room) })
    expect(marksIn(state)).toEqual([])
    inn!.showEverything()
    expect(shownIn(inn!.scene)).toContain(`goes in bed ${bed.id}`)
    expect(marksIn(state)).toEqual([])
  })

  it("are all made before play: picking something up adds nothing", () => {
    const place = inMiddleOf(room)
    const shapesIn = (state: GameState) => {
      const found = new Set<unknown>()
      show(state).traverse((each) => {
        if (each instanceof Mesh) found.add(each.geometry).add(each.material)
      })
      return found
    }
    const before = shapesIn(gameOf({ ann: place }))
    for (const held of [holding(pillow.id), holding(bottle.id)])
      for (const each of shapesIn(gameOf({ ann: place }, held)))
        expect(before.has(each)).toBe(true)
  })

  it("are freed with the scene, their outlines too", () => {
    const own = createInnScene(world)
    const parts = new Set<ShaderMaterial | Texture>()
    own.scene.traverse((each) => {
      if (!(each instanceof Mesh) || !each.name.startsWith("goes in ")) return
      const material = each.material as ShaderMaterial
      parts.add(material).add(material.uniforms.tOutline.value as Texture)
    })
    expect(parts.size).toBeGreaterThan(2)
    const freed = [...parts].map((part) => vi.spyOn(part, "dispose"))
    own.dispose()
    for (const spy of freed) expect(spy).toHaveBeenCalledOnce()
  })
})
