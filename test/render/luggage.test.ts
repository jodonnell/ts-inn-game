import { afterAll, describe, expect, it } from "vitest"
import { Box3, Color, Vector3, type BufferGeometry, type Mesh } from "three"
import { createInnScene } from "@/src/render/innScene"
import { KEY_COLORS } from "@/src/render/keys"
import { CLOTHES } from "@/src/render/luggage"
import { toSpace } from "@/src/shared/render/space"
import { CONFIG } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import { tidySpotsIn } from "@/src/sim/unpacking"
import type { GameState, Guest } from "@/src/sim/state"
import { middleOf, type Place } from "@/src/sim/world"
import {
  afternoon,
  HOLDALL,
  lyingAt,
  OWNER,
  staying,
  SUITCASE,
  withPlayerAt,
} from "../sim/withLuggage"
import { shownIn } from "../shared/render/looking"
import { newShapesIn, still } from "./still"

/*
 * The luggage of guests, as it is drawn: on a floor and in hand, with a tag in the color
 * of the key of its room.
 */

const inn = createInnScene(world)
afterAll(() => inn.dispose())
const PILE = middleOf(world.luggage!.area)
const PIECES = [SUITCASE, HOLDALL]

const show = (state: GameState) => {
  inn.show(still(state), "ann")
  inn.scene.updateMatrixWorld(true)
}
const meshOf = (id: string) => inn.scene.getObjectByName(id) as Mesh
const boxOf = (id: string) => new Box3().setFromObject(meshOf(id), true)
const shapeOf = (id: string) => meshOf(id).geometry as BufferGeometry

const inLobby = (guest: Partial<Guest> = {}, place: Place = PILE) =>
  withPlayerAt(
    afternoon(
      Object.fromEntries(PIECES.map((id) => [id, lyingAt(id, place)])),
      {
        guests: [{ ...staying(), ...guest }],
      },
    ),
    PILE,
  )
/** Whether any part of it has this color. */
const hasColor = (id: string, color: number) => {
  const { r, g, b } = new Color(color)
  const colors = shapeOf(id).getAttribute("color")
  for (let i = 0; i < colors.count; i += 1) {
    const [x, y, z] = [colors.getX(i), colors.getY(i), colors.getZ(i)]
    const off = Math.abs(x - r) + Math.abs(y - g) + Math.abs(z - b)
    if (off < 0.01) return true
  }
  return false
}

describe("luggage on a floor", () => {
  it.each(PIECES)("stands there, about as wide and deep as it is: %s", (id) => {
    show(inLobby())
    expect(shownIn(inn.scene)).toContain(id)
    const box = boxOf(id)
    const middle = box.getCenter(new Vector3())
    const { x, z } = toSpace(PILE, 0, CONFIG)
    expect(Math.hypot(middle.x - x, middle.z - z)).toBeLessThan(0.1)
    const size = box.getSize(new Vector3())
    const { sizes } = CONFIG.luggage
    const { width, height } = id === SUITCASE ? sizes.suitcase : sizes.holdall
    expect(size.x).toBeLessThanOrEqual(width / CONFIG.unitsPerTile + 0.02)
    expect(size.z).toBeLessThanOrEqual(height / CONFIG.unitsPerTile + 0.02)
    expect(box.min.y).toBeGreaterThanOrEqual(0)
  })

  it("is larger if it is a suitcase", () => {
    show(inLobby())
    const [big, small] = PIECES.map((id) => {
      const { x, y, z } = boxOf(id).getSize(new Vector3())
      return x * y * z
    })
    expect(big).toBeGreaterThan(1.3 * small)
  })
})

describe("luggage that its guest has put away", () => {
  const { room } = staying()
  const { guestDestination } = world.guestRooms[room!]
  /** One piece where a guest puts it, or so far beside that. */
  const inRoom = (id: string, off = 0) => {
    const kind = id === SUITCASE ? "suitcase" : "holdall"
    const [{ x, y }] = tidySpotsIn(world, room!, kind, CONFIG)
    const lying = { kind: "floor" as const, x: x - off, y }
    return withPlayerAt(afternoon({ [id]: lying }), guestDestination)
  }

  it.each(PIECES)("is open, with clothes in it, and no larger: %s", (id) => {
    show(inRoom(id, 100))
    const shut = shapeOf(id)
    show(inRoom(id))
    expect(shapeOf(id)).not.toBe(shut)
    for (const color of CLOTHES) expect(hasColor(id, color)).toBe(true)
    const size = boxOf(id).getSize(new Vector3())
    const { sizes } = CONFIG.luggage
    const { width, height } = id === SUITCASE ? sizes.suitcase : sizes.holdall
    expect(size.x).toBeLessThanOrEqual(width / CONFIG.unitsPerTile + 0.02)
    expect(size.z).toBeLessThanOrEqual(height / CONFIG.unitsPerTile + 0.02)
    expect(boxOf(id).min.y).toBeGreaterThanOrEqual(0)
  })

  it.each(PIECES)(
    "still has its tag, and is ready from the start: %s",
    (id) => {
      const fresh = createInnScene(world)
      const added = newShapesIn(fresh.scene)
      fresh.show(still(inRoom(id)), "ann")
      const mesh = fresh.scene.getObjectByName(id) as Mesh
      expect(added()).not.toContain(mesh.geometry)
      fresh.dispose()
      show(inRoom(id))
      const rooms = Object.keys(world.guestRooms)
      expect(hasColor(id, KEY_COLORS[rooms.indexOf(room!)])).toBe(true)
    },
  )
})

describe("the tag of luggage", () => {
  const rooms = Object.keys(world.guestRooms)

  it.each(PIECES)("has the color of the key of its room: %s", (id) => {
    for (const [i, room] of rooms.entries()) {
      show(inLobby({ room, place: world.guestRooms[room].guestDestination }))
      for (const [other, color] of KEY_COLORS.entries())
        expect(hasColor(id, color)).toBe(other === i)
    }
  })

  it("isn't there before its guest has a room", () => {
    show(inLobby({ plan: "wait", room: null, place: world.desk }))
    for (const id of PIECES)
      for (const color of KEY_COLORS) expect(hasColor(id, color)).toBe(false)
  })
})

describe("luggage in hand", () => {
  it.each(PIECES)(
    "is by the hand of who carries it, off the floor: %s",
    (id) => {
      const state = afternoon({ [id]: { kind: "carried", by: "ann" } })
      show(withPlayerAt(state, PILE))
      const { x, z } = toSpace(PILE, 0, CONFIG)
      const box = boxOf(id)
      const middle = box.getCenter(new Vector3())
      expect(Math.hypot(middle.x - x, middle.z - z)).toBeLessThan(0.9)
      expect(box.min.y).toBeGreaterThan(0)
      expect(box.max.y).toBeLessThan(1)
    },
  )

  it("is seen with a guest who comes in or leaves with it, each piece apart", () => {
    const held = { kind: "carried", by: OWNER } as const
    const { doing: _, ...up } = staying()
    void _
    const state = afternoon(
      { [SUITCASE]: held, [HOLDALL]: held },
      { guests: [{ ...up, plan: "leave", place: world.desk }] },
    )
    show(withPlayerAt(state, PILE))
    for (const id of PIECES) expect(shownIn(inn.scene)).toContain(id)
    const [one, other] = PIECES.map((id) => boxOf(id).getCenter(new Vector3()))
    expect(one.distanceTo(other)).toBeGreaterThan(0.2)
    const { x, z } = toSpace(world.desk, 0, CONFIG)
    expect(Math.hypot(one.x - x, one.z - z)).toBeLessThan(1)
  })
})

describe("the luggage cart", () => {
  const cartIn = (state: GameState) => {
    show(state)
    const mesh = inn.scene.getObjectByName("cart")!
    const at = mesh.getWorldPosition(new Vector3())
    return { mesh, at }
  }
  const ON = {
    [SUITCASE]: { kind: "onCart" },
    [HOLDALL]: { kind: "onCart" },
  } as const
  const { size, ahead } = CONFIG.luggage.cart
  const standing = (place: Place, luggage: GameState["luggage"] = {}) => ({
    ...withPlayerAt(afternoon(luggage), PILE),
    cart: {
      kind: "floor" as const,
      ...{ x: place.x - size.width / 2, y: place.y - size.height / 2 },
    },
  })

  it("stands where it was left", () => {
    const places = [middleOf(world.cart!), { ...PILE, x: PILE.x - 6000 }]
    for (const place of places) {
      const { at } = cartIn(standing(place))
      const { x, z } = toSpace(place, 0, CONFIG)
      expect(shownIn(inn.scene)).toContain("cart")
      expect(Math.hypot(at.x - x, at.z - z)).toBeLessThan(0.01)
    }
    cartIn(standing(world.guestRooms["room-1"].guestDestination))
    expect(shownIn(inn.scene)).not.toContain("cart")
  })

  it("is before who pushes it, whichever way they go", () => {
    const tiles = ahead / CONFIG.unitsPerTile
    for (const [x, y] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const pushed = (step: number, i: number): GameState => {
        const place = { x: PILE.x + x * i * 480, y: PILE.y + y * i * 480 }
        return {
          ...withPlayerAt(afternoon({}), place),
          ...{ step, cart: { kind: "carried", by: "ann", ahead: { x, y } } },
        }
      }
      const { step } = afternoon({})
      for (let i = 1; i < 20; i += 1)
        inn.show(
          {
            ...{ previous: pushed(step + i - 1, i - 1), alpha: 1 },
            current: pushed(step + i, i),
          },
          "ann",
        )
      inn.scene.updateMatrixWorld(true)
      const cart = inn.scene.getObjectByName("cart")!
      const at = cart.getWorldPosition(new Vector3())
      const who = inn.scene
        .getObjectByName("ann")!
        .getWorldPosition(new Vector3())
      expect(at.x - who.x).toBeCloseTo(x * tiles, 1)
      expect(at.z - who.z).toBeCloseTo(y * tiles, 1)
    }
  })

  it("has its luggage on its deck, each piece apart, and in view as it is", () => {
    const { at } = cartIn(standing(PILE, ON))
    const middles = PIECES.map((id) => boxOf(id).getCenter(new Vector3()))
    for (const [i, id] of PIECES.entries()) {
      expect(shownIn(inn.scene)).toContain(id)
      expect(boxOf(id).min.y).toBeGreaterThan(0.15)
      expect(Math.hypot(middles[i].x - at.x, middles[i].z - at.z)).toBeLessThan(
        0.4,
      )
    }
    expect(middles[0].distanceTo(middles[1])).toBeGreaterThan(0.2)
    cartIn(standing(world.guestRooms["room-1"].guestDestination, ON))
    for (const id of PIECES) expect(shownIn(inn.scene)).not.toContain(id)
  })
})

it("is ready from the start, and gone from the picture with its guest", () => {
  const fresh = createInnScene(world)
  const added = newShapesIn(fresh.scene)
  for (const room of Object.keys(world.guestRooms)) {
    const place = world.guestRooms[room].guestDestination
    fresh.show(still(inLobby({ room, place })), "ann")
    const mesh = fresh.scene.getObjectByName(SUITCASE) as Mesh
    expect(added()).not.toContain(mesh.geometry)
  }
  fresh.show(still(withPlayerAt(afternoon({}), PILE)), "ann")
  expect(fresh.scene.getObjectByName(SUITCASE)).toBeUndefined()
  fresh.dispose()
})
