import { afterAll, describe, expect, it } from "vitest"
import {
  Box3,
  Mesh,
  Vector3,
  type BufferGeometry,
  type ShaderMaterial,
  type SkinnedMesh,
} from "three"
import { JOINTS } from "@/src/render/figures"
import { TOPS } from "@/src/render/furniture"
import { createInnScene } from "@/src/render/innScene"
import { toSpace } from "@/src/render/space"
import { BODY } from "@/src/render/stance"
import { isOffFeet, isRising } from "@/src/sim/beds"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import type { Sleeper } from "@/src/sim/world"
import { calmPlan } from "../calmInn"
import { shownIn } from "./looking"
import { asleepSince, asleepUntil } from "../sim/tired"
import { buildWorld } from "@/src/sim/buildWorld"

const someone: Sleeper = { personality: "ordinary", cameOn: -1, checksOut: 1 }
/** One room is as its plan is, and two share the other, which is built otherwise. */
const [ALONE, SHARED] = ["room-3", "room-2"]
const world = buildWorld({
  ...calmPlan,
  guestRooms: Object.fromEntries(
    Object.entries(calmPlan.guestRooms).map(([name, room]) => [
      name,
      { ...room, sleepers: name === SHARED ? [someone, someone] : [someone] },
    ]),
  ),
})
const inn = createInnScene(world)
afterAll(() => inn.dispose())

const WAKES = 8 * 60
const guestIn = ({ guests }: GameState, room: string) =>
  guests.find((guest) => guest.room === room)!
const withoutCraving = ({ craving: _, ...guest }: Guest): Guest => {
  void _
  return guest
}
const startIn = (room: string): GameState => {
  const game = createGame(world, { seed: 1, players: ["ann"] })
  const { guestDestination } = world.guestRooms[room]
  const { id } = guestIn(game, room)
  return {
    ...game,
    step: game.playFrom! + stepsIn(WAKES - CONFIG.startMinute, CONFIG),
    players: [{ id: "ann", place: guestDestination }],
    // Whoever shares the bed sleeps on. Who came that day doesn't go out, and
    // nobody goes down for a coffee.
    guests: game.guests.map(withoutCraving).map((guest): Guest => ({
      ...{ ...guest, cameOn: 0 },
      ...(guest.id === id ? asleepUntil(WAKES) : asleepSince(WAKES)),
    })),
  }
}
/** The states from this one until some steps after the first of which this is so. */
const statesUntil = (
  start: GameState,
  isSo: (state: GameState) => boolean,
  more = 0,
) => {
  const states = [start]
  while (!isSo(states.at(-1)!)) {
    expect(states.length).toBeLessThan(stepsIn(5 * 60, CONFIG))
    states.push(tick(world, states.at(-1)!, {}))
  }
  for (let i = 0; i < more; i += 1) states.push(tick(world, states.at(-1)!, {}))
  return states
}
/** From just before they get up until a little after they are there. */
const lately = (states: readonly GameState[], room: string) => {
  const up = states.findIndex((state) => isRising(guestIn(state, room).doing))
  return states.slice(up - 3)
}

const PICTURES = 3
const SETTLE = 3 * CONFIG.stepsPerSecond

describe.each([ALONE, SHARED])("someone who gets up in %s", (room) => {
  const { id } = guestIn(startIn(room), room)
  const others = startIn(room).guests.filter(
    (guest) => guest.room === room && guest.id !== id,
  )
  const working = (state: GameState) => guestIn(state, room).doing === "working"
  const reading = (state: GameState) => guestIn(state, room).doing === "reading"
  const all = statesUntil(startIn(room), working, SETTLE)
  const toDesk = lately(all, room)
  const toBed = lately(statesUntil(all.at(-1)!, reading, SETTLE), room)
  const laptop = `${room}: laptop`
  const bed = world.rooms[room].fixtures.find(({ type }) => type === "bed")!
  const pieceOf = (kind: string) => {
    const piece = world.rooms[room].furniture.find((one) => one.kind === kind)!
    const { x, y, width, height } = piece
    const [from, to] = [
      toSpace(piece),
      toSpace({ x: x + width, y: y + height }),
    ]
    return new Box3(new Vector3(from.x, 0, from.z), new Vector3(to.x, 9, to.z))
  }

  const figure = () => inn.scene.getObjectByName(id) as SkinnedMesh
  const jointOf = (joint: (typeof JOINTS)[number]) =>
    figure().skeleton.bones[JOINTS.indexOf(joint)]
  const at = (joint: (typeof JOINTS)[number]) =>
    jointOf(joint).getWorldPosition(new Vector3())
  const handAt = (side: "left" | "right") =>
    jointOf(`${side}Forearm`).localToWorld(new Vector3(0, -BODY.arm.lower, 0))
  /** Shows every picture of these states, and says how each is. */
  const play = (states: readonly GameState[], isCalm = false) =>
    states.slice(1).flatMap((current, i) =>
      Array.from({ length: PICTURES }, (_, picture) => {
        const alpha = picture / PICTURES
        const frame = { previous: states[i], current, alpha }
        inn.show(frame, "ann", isCalm)
        inn.scene.updateMatrixWorld(true)
        return {
          state: current,
          ...{ hips: at("body"), head: at("head"), look: figure().geometry },
          ...{ hands: [handAt("left"), handAt("right")] },
          names: shownIn(inn.scene),
        }
      }),
    )
  const forget = () => {
    const state = { ...toDesk[0], guests: [] }
    inn.show({ previous: state, current: state, alpha: 0 }, "ann")
  }
  const pictures = () => {
    forget()
    return { up: play(toDesk), back: play(toBed) }
  }
  const { up, back } = pictures()

  it("gets there and back without a jump", () => {
    for (const shown of [up, back]) {
      for (const part of ["hips", "head"] as const) {
        const jumps = shown
          .slice(1)
          .map((one, i) => one[part].distanceTo(shown[i][part]))
        expect(Math.max(...jumps)).toBeLessThan(0.2)
      }
    }
  })

  it("goes round the bed and the chair, and not through them", () => {
    const { hip } = BODY
    const low = toSpace(bed)
    const high = toSpace({ x: bed.x + bed.width, y: bed.y + bed.height })
    const inBed = new Box3(
      new Vector3(low.x, 0, low.z),
      new Vector3(high.x, 9, high.z),
    )
    const chair = pieceOf("desk-chair")
    // Its back, which is to the east of who sits there
    chair.min.x += 0.5
    chair.min.z += 0.3
    chair.max.set(chair.max.x - 0.4, 9, chair.max.z - 0.3)
    for (const { hips } of [...up, ...back]) {
      const isUpright = Math.abs(hips.y - hip.y) < 0.08
      expect(isUpright && inBed.containsPoint(hips)).toBe(false)
      expect(chair.containsPoint(hips)).toBe(false)
    }
  })

  it("sits on the chair, turned to the desk, with both hands at a laptop", () => {
    const { hips, head, hands, names } = up.at(-1)!
    const [chair, desk] = [pieceOf("desk-chair"), pieceOf("writing-desk")]
    expect(chair.containsPoint(hips)).toBe(true)
    expect(hips.y).toBeGreaterThan(BODY.hip.y + 0.1)
    expect(head.y).toBeGreaterThan(hips.y + 0.4)
    expect(names).toContain(laptop)
    const machine = new Box3().setFromObject(inn.scene.getObjectByName(laptop)!)
    expect(desk.containsBox(machine)).toBe(true)
    expect(machine.min.y).toBeCloseTo(TOPS["writing-desk"], 1)
    for (const hand of hands) {
      expect(machine.distanceToPoint(hand)).toBeLessThan(0.1)
      expect(hand.y).toBeGreaterThan(TOPS["writing-desk"])
    }
  })

  it("has the laptop there only while they sit at it, with a lit screen", () => {
    const there = up.map(({ names }) => names.includes(laptop))
    expect(there[0]).toBe(false)
    expect(there.at(-1)).toBe(true)
    // It comes once and stays.
    expect(there.lastIndexOf(false) + 1).toBe(there.indexOf(true))
    for (const { names, state } of up)
      if (names.includes(laptop)) expect(working(state)).toBe(true)
    expect(back.at(-1)!.names).not.toContain(laptop)
    const others = up.at(-1)!.names.filter((name) => name.endsWith(": laptop"))
    expect(others).toEqual([laptop])
    const screen = inn.scene
      .getObjectByName(laptop)!
      .getObjectByName("laptop screen") as Mesh
    const { uLight } = (screen.material as ShaderMaterial).uniforms
    expect((uLight.value as { b: number }).b).toBeGreaterThan(0.1)
  })

  it("is dressed while they are up, and in pyjamas in bed", () => {
    const { look: pyjamas } = up[0]
    const { look: clothes } = up.at(-1)!
    expect(clothes === pyjamas).toBe(false)
    for (const { state, look } of [...up, ...back]) {
      const { doing } = guestIn(state, room)
      if (!isOffFeet({ doing }) || doing === "working")
        expect(look === clothes).toBe(true)
      if (doing === "reading") expect(look === pyjamas).toBe(true)
    }
  })

  it("leaves their phone, and a bed that looks as ever if nobody is in it", () => {
    const { names } = up.at(-1)!
    expect(up[0].names).toContain(`${id}: phone`)
    expect(names).not.toContain(`${id}: phone`)
    expect(back.at(-1)!.names).toContain(`${id}: phone`)
    const isShared = others.length > 0
    expect(names.includes(`${bed.id}: slept in`)).toBe(isShared)
    expect(names.includes(`${bed.id}: made`)).toBe(!isShared)
  })

  it("types, but not with reduced motion", () => {
    const last = toDesk.slice(-2 * CONFIG.stepsPerSecond)
    const movedIn = (isCalm: boolean) => {
      forget()
      const [[first], ...rest] = play(last, isCalm).map(({ hands }) => hands)
      return Math.max(...rest.map(([hand]) => hand.distanceTo(first)))
    }
    expect(movedIn(false)).toBeGreaterThan(0.005)
    expect(movedIn(false)).toBeLessThan(0.1)
    expect(movedIn(true)).toBeLessThan(0.001)
  })

  it("is at once where they get to with reduced motion, and for who sees them later", () => {
    forget()
    const firstThere = play(toDesk, true).find(({ state }) => working(state))!
    forget()
    const [later] = play(toDesk.slice(-2))
    expect(firstThere.hips.distanceTo(later.hips)).toBeLessThan(0.02)
    expect(later.names).toContain(laptop)
  })

  it("has the lamps on, even while somebody else sleeps there", () => {
    /** The shades of lamps in the room, which are dark once all sleep. */
    const shadesOf = (state: GameState) => {
      inn.show({ previous: state, current: state, alpha: 0 }, "ann")
      const corner = toSpace(world.rooms[room].floors[0])
      const found: unknown[] = []
      inn.scene.traverseVisible((object) => {
        if (!(object instanceof Mesh) || object.name !== "shades") return
        const { min } = new Box3().setFromObject(object)
        const isHere =
          Math.abs(min.z - corner.z) < 2 &&
          min.x > corner.x - 1 &&
          min.x < corner.x + 11
        if (isHere) found.push(object.material)
      })
      expect(found.length).toBeGreaterThan(0)
      return found
    }
    const [asleep] = all
    const dark = shadesOf(asleep)
    const walking = all.find(
      (state) => guestIn(state, room).doing === "toDesk",
    )!
    for (const state of [walking, all.at(-1)!])
      expect(shadesOf(state)).not.toEqual(dark)
  })
})

it("needs no shape for any of it that wasn't there as the inn was built", () => {
  const fresh = createInnScene(world)
  const shapes = () => {
    const found = new Set<BufferGeometry>()
    fresh.scene.traverse((object) => {
      if (object instanceof Mesh) found.add(object.geometry as BufferGeometry)
    })
    return found
  }
  const start = startIn(ALONE)
  const show = (doing: Guest["doing"]) => {
    const guests = start.guests
      .filter(({ wasHere }) => wasHere)
      .map((guest) => ({ ...guest, doing }))
    const state = { ...start, guests }
    fresh.show({ previous: state, current: state, alpha: 0 }, "ann")
  }
  // Whoever is there has a figure of their own.
  show("sleeping")
  const before = shapes()
  for (const doing of ["toDesk", "working", "toBed"] as const) show(doing)
  expect([...shapes()].filter((shape) => !before.has(shape))).toHaveLength(0)
  fresh.dispose()
})
