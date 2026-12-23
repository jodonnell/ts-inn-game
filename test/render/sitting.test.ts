import { afterAll, describe, expect, it } from "vitest"
import {
  Mesh,
  Raycaster,
  Vector3,
  type BufferGeometry,
  type SkinnedMesh,
} from "three"
import { JOINTS } from "@/src/render/figures"
import { FURNITURE } from "@/src/render/furniture"
import { createInnScene } from "@/src/render/innScene"
import { toSpace } from "@/src/render/space"
import { BODY, HEAD } from "@/src/render/stance"
import { isRising } from "@/src/sim/beds"
import { CONFIG } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import type { Seat } from "@/src/sim/seats"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { roomAt } from "@/src/sim/world"
import { EAGER, guestIn, morning, untilSo } from "../sim/downstairs"
import { shownIn } from "./looking"

/*
 * Guests who come down to sit in the lobby, as they are drawn.
 */

const inn = createInnScene(world)
afterAll(() => inn.dispose())
const LOBBY = world.rooms[roomAt(world, world.desk)]
const start = morning({ players: { ann: world.desk } })
const { id } = guestIn(start)
const SECOND = CONFIG.stepsPerSecond

/** From just before somebody sits down in this seat until they have gone off. */
const visitTo = (seat: Seat) => {
  const only = { ...world, seats: [seat] }
  const planIs = (plan: string) => (state: GameState) =>
    guestIn(state).plan === plan
  const walk = untilSo(start, planIs("sit"), EAGER, 360, only)
  const sit = untilSo(walk.at(-1)!, planIs("goUp"), EAGER, 360, only)
  const off = untilSo(
    sit.at(-1)!,
    (state) => !isRising(guestIn(state).doing),
    ...([EAGER, 360, only] as const),
  )
  for (let i = 0; i < SECOND; i += 1) off.push(tick(only, off.at(-1)!, {}))
  return { down: walk.slice(-SECOND), sit: sit.slice(1), off: off.slice(1) }
}

const figure = () => inn.scene.getObjectByName(id) as SkinnedMesh
const at = (joint: (typeof JOINTS)[number]) =>
  figure().skeleton.bones[JOINTS.indexOf(joint)].getWorldPosition(new Vector3())
const PICTURES = 3
/** Shows every picture of these states, and says how each is. */
const play = (states: readonly GameState[], isCalm = false) =>
  states.slice(1).flatMap((current, i) =>
    Array.from({ length: PICTURES }, (_, picture) => {
      const alpha = picture / PICTURES
      inn.show({ previous: states[i], current, alpha }, "ann", isCalm)
      inn.scene.updateMatrixWorld(true)
      return {
        state: current,
        ...{ hips: at("body"), head: at("head") },
        feet: [at("leftFoot"), at("rightFoot")],
        look: figure().geometry,
        hasPhone: shownIn(inn.scene).includes(`${id}: phone`),
      }
    }),
  )
const forget = () => {
  const state = { ...start, guests: [] }
  inn.show({ previous: state, current: state, alpha: 0 }, "ann")
}
const WAYS = {
  south: new Vector3(0, 0, 1),
  east: new Vector3(1, 0, 0),
  north: new Vector3(0, 0, -1),
}

describe.each(world.seats.map((seat) => [seat.id, seat] as const))(
  "someone who sits in %s",
  (_, seat) => {
    const { down, sit, off } = visitTo(seat)
    forget()
    const shown = play([...down, ...sit, ...off])
    const seated = shown.filter(({ state }) => guestIn(state).plan === "sit")
    // Once they have sat down
    const there = seated.slice(3 * SECOND * PICTURES)
    const ahead = WAYS[seat.facing]
    const piece = LOBBY.furniture.find(
      ({ kind, x, y, width, height }) =>
        kind === seat.kind &&
        Math.abs(x + width / 2 - seat.down.x) <= width / 2 &&
        Math.abs(y + height / 2 - seat.down.y) <= height / 2,
    )!
    const from = toSpace(piece)
    const to = toSpace({ x: piece.x + piece.width, y: piece.y + piece.height })
    const area = { ...from, width: to.x - from.x, depth: to.z - from.z }
    const meshes = FURNITURE[piece.kind](area).map((shape) => new Mesh(shape))
    for (const mesh of meshes) mesh.updateMatrixWorld(true)
    /** How high the furniture is there. */
    const heightAt = ({ x, z }: Vector3) =>
      new Raycaster(
        new Vector3(x, 3, z),
        new Vector3(0, -1, 0),
      ).intersectObjects(meshes)[0]?.point.y ?? 0

    it("gets there and off again without a jump", () => {
      for (const part of ["hips", "head"] as const) {
        const jumps = shown
          .slice(1)
          .map((one, i) => one[part].distanceTo(shown[i][part]))
        expect(Math.max(...jumps)).toBeLessThan(0.2)
      }
    })

    it("neither sinks into it nor floats above it", () => {
      for (const { hips, head } of there) {
        const over = hips.y - heightAt(hips)
        expect(over).toBeGreaterThan(0.05)
        expect(over).toBeLessThan(0.13)
        expect(head.y).toBeGreaterThan(hips.y + 0.35)
      }
    })

    it("has both feet on the floor before it", () => {
      const ankle = BODY.hip.y - BODY.leg.upper - BODY.leg.lower
      for (const { feet, hips } of there)
        for (const foot of feet) {
          expect(Math.abs(foot.y - ankle)).toBeLessThan(0.03)
          expect(foot.clone().sub(hips).dot(ahead)).toBeGreaterThan(0.15)
          expect(heightAt(foot)).toBeLessThan(seat.kind === "games" ? 9 : 0.01)
        }
    })

    it("looks the way it faces, on the whole", () => {
      const [{ hips }] = there
      expect(hips.distanceTo(there.at(-1)!.hips)).toBeLessThan(0.1)
      // As they were drawn last, they have gone off: so once more.
      play(sit.slice(-3))
      const facing = figure().getWorldDirection(new Vector3())
      expect(facing.dot(ahead)).toBeGreaterThan(0.9)
    })

    it("reads their phone for some of the time, and looks round for the rest", () => {
      const read = there.filter(({ hasPhone }) => hasPhone).length
      expect(read).toBeGreaterThan(0.15 * there.length)
      expect(read).toBeLessThan(0.85 * there.length)
      for (const { hasPhone, state } of shown)
        if (hasPhone) expect(guestIn(state).plan).toBe("sit")
    })

    it("is dressed for it", () => {
      expect(new Set(shown.map(({ look }) => look)).size).toBe(1)
    })

    it("is there at once with reduced motion, and for who sees them later", () => {
      forget()
      const calm = play([...down, ...sit.slice(0, 3)], true)
      const first = calm.find(({ state }) => guestIn(state).plan === "sit")!
      forget()
      const [later] = play(sit.slice(-3))
      expect(first.hips.distanceTo(later.hips)).toBeLessThan(0.03)
    })
  },
)

it("shows two on the sofa side by side, neither in the other nor in its arms", () => {
  const { guests, ...rest } = morning({ rooms: ["room-1", "room-4"] })
  const sofa = world.seats.filter(({ kind }) => kind === "settee")
  const state: GameState = {
    ...rest,
    guests: guests.map((guest, i) => ({
      ...{ ...guest, plan: "sit", doing: "sitting" },
      ...{ seat: sofa[i].id, place: sofa[i].down },
    })),
  }
  forget()
  inn.show({ previous: state, current: state, alpha: 0 }, "ann")
  inn.scene.updateMatrixWorld(true)
  const [one, other] = guests.map((guest) =>
    inn.scene.getObjectByName(guest.id)!.getWorldPosition(new Vector3()),
  )
  // As wide as heads are, which are the widest there is of them
  expect(Math.abs(one.x - other.x)).toBeGreaterThan(2 * HEAD.radius)
  const piece = LOBBY.furniture.find(({ kind }) => kind === "settee")!
  const [left, right] = [
    toSpace(piece).x,
    toSpace({ x: piece.x + piece.width, y: piece.y }).x,
  ]
  for (const { x } of [one, other]) {
    expect(x - left).toBeGreaterThan(0.5)
    expect(right - x).toBeGreaterThan(0.5)
  }
})

it("needs no shape that wasn't there as the inn was built", () => {
  const fresh = createInnScene(world)
  const shapes = () => {
    const found = new Set<BufferGeometry>()
    fresh.scene.traverse((object) => {
      if (object instanceof Mesh) found.add(object.geometry as BufferGeometry)
    })
    return found
  }
  const [seat] = world.seats
  const show = (change: object) => {
    const guests = start.guests.map((guest) => ({ ...guest, ...change }))
    const state = { ...start, guests }
    fresh.show({ previous: state, current: state, alpha: 0 }, "ann")
  }
  show({})
  const before = shapes()
  const place = seat.down
  show({ plan: "goSit", doing: undefined, seat: seat.id, place: seat.beside })
  show({ plan: "sit", doing: "sitting", seat: seat.id, place })
  const doing = { rises: 9, from: "seat", then: "toBed" }
  show({ plan: "goUp", doing, seat: seat.id, place })
  expect([...shapes()].filter((shape) => !before.has(shape))).toHaveLength(0)
  fresh.dispose()
})
