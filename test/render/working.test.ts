import { afterAll, describe, expect, it } from "vitest"
import {
  Box3,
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
import { BODY } from "@/src/render/stance"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { roomAt } from "@/src/sim/world"
import { guestIn, morning, NEVER, untilSo } from "../sim/downstairs"
import { HOUR } from "../sim/saturday"
import { shownIn } from "./looking"

/*
 * Guests who work in the lobby on a laptop, as they are drawn.
 */

const inn = createInnScene(world)
afterAll(() => inn.dispose())
const LOBBY = world.rooms[roomAt(world, world.desk)]
const from = 9 * HOUR
const start = morning({
  ...{ players: { ann: world.desk }, minutes: from },
  change: {
    ...{ purpose: "work", worksHere: true, leavesMess: true },
    shift: { from, until: 17 * HOUR },
  },
})
const { id } = guestIn(start)
const [open, shut] = [`${id}: laptop, open`, `${id}: laptop, shut`]

const figure = () => inn.scene.getObjectByName(id) as SkinnedMesh
const handAt = (side: "left" | "right") =>
  figure()
    .skeleton.bones[JOINTS.indexOf(`${side}Forearm`)].localToWorld(
      new Vector3(0, -BODY.arm.lower, 0),
    )
    .clone()
const boxOf = (name: string) =>
  new Box3().setFromObject(inn.scene.getObjectByName(name)!, true)
const show = (previous: GameState, current: GameState, alpha = 0) => {
  inn.show({ previous, current, alpha }, "ann")
  inn.scene.updateMatrixWorld(true)
}
const forget = () => {
  const state = { ...start, guests: [] }
  show(state, state)
}
const planIs = (plan: string) => (state: GameState) =>
  guestIn(state).plan === plan

const forWork = world.seats.filter(({ kind }) => kind !== "games")
describe.each(forWork.map((seat) => [seat.id, seat] as const))(
  "someone who works in %s",
  (_, seat) => {
    const only = { ...world, seats: [seat] }
    const until = (state: GameState, plan: string) =>
      untilSo(state, planIs(plan), NEVER, ...([HOUR * 6, only] as const))
    const down = until(start, "sit")
    const sits = until(down.at(-1)!, "goUp")
    const up = until(sits.at(-1)!, "stay")
    const sat = sits.slice(3 * 20, 9 * 20)
    const ahead = seat.facing === "south" ? "z" : "x"

    /** Shows these, and says how each is. */
    const play = (states: readonly GameState[]) =>
      states.slice(1).map((state, i) => {
        show(states[i], state)
        return {
          state,
          names: shownIn(inn.scene).filter((n) => n.startsWith(id)),
        }
      })

    it("has it open on their knees, before them, with both hands at it", () => {
      forget()
      play(sat)
      const machine = boxOf(open)
      const hips = figure().skeleton.bones[0].getWorldPosition(new Vector3())
      const inTheMiddle = ahead === "z" ? "x" : "z"
      const middle = machine.getCenter(new Vector3())
      expect(Math.abs(middle[inTheMiddle] - hips[inTheMiddle])).toBeLessThan(
        0.03,
      )
      expect(machine.min.y).toBeGreaterThan(hips.y - 0.08)
      expect(machine.min.y).toBeLessThan(hips.y + 0.08)
      for (const side of ["left", "right"] as const)
        expect(machine.distanceToPoint(handAt(side))).toBeLessThan(0.1)
    })

    it("has it neither in their body nor in the seat's arms", () => {
      forget()
      play(sat)
      const machine = boxOf(open)
      const hips = figure().skeleton.bones[0].getWorldPosition(new Vector3())
      expect(machine.min[ahead]).toBeGreaterThan(hips[ahead] + 0.12)
      const piece = LOBBY.furniture.find(
        ({ kind, x, y, width, height }) =>
          kind === seat.kind &&
          Math.abs(x + width / 2 - seat.down.x) <= width / 2 &&
          Math.abs(y + height / 2 - seat.down.y) <= height / 2,
      )!
      const [near, far] = [
        toSpace(piece),
        toSpace({ x: piece.x + piece.width, y: piece.y + piece.height }),
      ]
      const area = { ...near, width: far.x - near.x, depth: far.z - near.z }
      const meshes = FURNITURE[piece.kind](area).map((shape) => new Mesh(shape))
      for (const mesh of meshes) mesh.updateMatrixWorld(true)
      for (const x of [machine.min.x, machine.max.x])
        for (const z of [machine.min.z, machine.max.z]) {
          const above = new Raycaster(
            new Vector3(x, 3, z),
            new Vector3(0, -1, 0),
          ).intersectObjects(meshes)[0]
          expect(above?.point.y ?? 0).toBeLessThan(machine.min.y)
        }
    })

    it("types there, and neither takes up their phone nor puts it down", () => {
      forget()
      const seen = play(sat).slice(20)
      const hands = seen.map(({ state }, i) => {
        show(seen[Math.max(0, i - 1)].state, state)
        return handAt("left").y
      })
      expect(Math.max(...hands) - Math.min(...hands)).toBeGreaterThan(0.005)
      for (const { names } of seen) {
        expect(names).toContain(open)
        expect(names).not.toContain(shut)
        expect(names).not.toContain(`${id}: phone`)
      }
    })

    it("has it shut under an arm on the way down and up, and never leaves it", () => {
      forget()
      // Where Ann sees them
      const all = play([...down, ...sits.slice(1), ...up.slice(1)]).filter(
        ({ names }) => names.includes(id),
      )
      const machines = ({ names }: (typeof all)[number]) =>
        names.filter((name) => name.includes("laptop"))
      for (const each of all) {
        const { plan } = guestIn(each.state)
        expect(machines(each)).toHaveLength(plan === "stay" ? 0 : 1)
        if (plan === "goSit") expect(machines(each)).toEqual([shut])
      }
      const walking = all.filter(
        ({ state }) => guestIn(state).seat === undefined,
      )
      expect(walking.some((each) => machines(each)[0] === shut)).toBe(true)
      // Close to them, off the floor, and held
      forget()
      const [way] = [down.filter(planIs("goSit")).slice(-60)]
      play(way)
      const box = boxOf(shut)
      expect(box.min.y).toBeGreaterThan(0.3)
      const held = (["left", "right"] as const).map((side) =>
        box.distanceToPoint(handAt(side)),
      )
      expect(Math.min(...held)).toBeLessThan(0.08)
      expect(
        box.distanceToPoint(figure().position.clone().setY(0.6)),
      ).toBeLessThan(0.25)
    })
  },
)

it("needs no shape that wasn't there as the inn was built", () => {
  const fresh = createInnScene(world)
  const shapes = () => {
    const found = new Set<BufferGeometry>()
    fresh.scene.traverse((object) => {
      if (object instanceof Mesh) found.add(object.geometry as BufferGeometry)
    })
    return found
  }
  const before = shapes()
  const seat = forWork[0]
  for (const change of [
    { plan: "goSit", doing: undefined, place: seat.beside },
    { plan: "sit", doing: "sitting", place: seat.down },
  ] as const) {
    const guests = start.guests.map((guest) => ({
      ...{ ...guest, seat: seat.id },
      ...change,
    }))
    const state = { ...start, guests }
    fresh.show({ previous: state, current: state, alpha: 0 }, "ann")
  }
  expect([...shapes()].filter((shape) => !before.has(shape))).toHaveLength(0)
  fresh.dispose()
})
