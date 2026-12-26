import { beforeAll, describe, expect, it } from "vitest"
import {
  BoxGeometry,
  Mesh,
  MeshBasicMaterial,
  Vector3,
  type SkinnedMesh,
} from "three"
import { createCigarette } from "@/src/render/cigarette"
import { createCrowd, type Crowd } from "@/src/render/crowd"
import { deedOf } from "@/src/render/doing"
import { JOINTS } from "@/src/shared/render/figures"
import { toSpace } from "@/src/shared/render/space"
import { BODY } from "@/src/shared/render/stance"
import { isUpset, wayToBed, wayToDesk } from "@/src/sim/beds"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT } from "@/src/shared/sim/input"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import type { Place } from "@/src/sim/world"
import { at, HOUR } from "../sim/saturday"
import { awakeSince, outOfBed } from "../sim/tired"

const ROOM = "room-3"
const ID = "pat"
const { hallwayEntrance, interiorEntrance, guestDestination } =
  world.guestRooms[ROOM]
const game = createGame(world, { seed: 1, players: ["ann"] })
const BED = wayToBed(world, game.doors, ROOM, guestDestination, CONFIG)!
const DESK = wayToDesk(world, ROOM)!
const SECOND = CONFIG.stepsPerSecond
const PICTURES = 3

const guestIn = ({ guests }: GameState) => guests.find(({ id }) => id === ID)!
/** Ann there, however she came. */
const withAnn = (state: GameState, place: Place) => ({
  ...state,
  players: [{ id: "ann", place }],
})

/** A second alone, a while with Ann there, and until they are calm again. */
const walkedInOn = (change: Partial<Guest>) => {
  const { doing: _, ...sleeper } = game.guests.find(
    ({ room }) => room === ROOM,
  )!
  void _
  const guest: Guest = {
    ...{ ...outOfBed(sleeper), id: ID, plan: "stay", busyUntil: 15 * HOUR },
    ...{ checksOut: 2, ...awakeSince(12 * HOUR) },
    ...change,
  }
  const start: GameState = {
    ...at(withAnn(game, hallwayEntrance), 12 * HOUR),
    ...{ guests: [guest], mud: [], mice: { [ROOM]: "gone" } },
    doors: Object.fromEntries(Object.keys(game.doors).map((id) => [id, true])),
  }
  const states = [start]
  const go = (steps: number) => {
    for (let i = 0; i < steps; i += 1)
      states.push(tick(world, states.at(-1)!, {}))
  }
  go(SECOND)
  const moveY = Math.sign(interiorEntrance.y - hallwayEntrance.y) as -1 | 1
  while (!isUpset(guestIn(states.at(-1)!).doing)) {
    expect(states.length).toBeLessThan(5 * SECOND)
    const input = { ...NO_INPUT, moveY }
    states.push(tick(world, states.at(-1)!, { ann: input }))
  }
  const from = states.length - 1
  go(5 * SECOND)
  states.push(withAnn(states.at(-1)!, hallwayEntrance))
  const gone = states.length
  go(stepsIn(CONFIG.backToSleepMinutes, CONFIG) + 2 * SECOND)
  return { states, from, gone }
}

describe.each<[string, Partial<Guest>]>([
  ["in bed", { doing: "reading", place: BED.down }],
  ["at their desk", { doing: "working", place: DESK.down }],
])("a guest whom somebody walks in on %s", (_, change) => {
  const { states, from, gone } = walkedInOn(change)
  let crowd: Crowd
  beforeAll(() => {
    const part = () => new Mesh(new BoxGeometry(), new MeshBasicMaterial())
    crowd = createCrowd(
      { world },
      {
        material: () => new MeshBasicMaterial(),
        tools: () => ({
          parts: {
            mop: { foot: part(), handle: part() },
            plunger: { foot: part(), handle: part() },
            duster: { foot: part(), handle: part() },
            hammer: { foot: part(), handle: part() },
            sledge: { foot: part(), handle: part() },
            log: { foot: part(), handle: part() },
            poker: { foot: part(), handle: part() },
            knife: { foot: part(), handle: part() },
          },
          drops: [],
        }),
        phone: part,
        laptop: () => ({ open: part(), shut: part() }),
        notebook: part,
        cup: part,
        towel: part,
        cigarette: () => createCigarette(part(), [part()]),
      },
      CONFIG,
    )
  })
  const jointOf = (joint: (typeof JOINTS)[number]) => {
    const { skeleton } = crowd.group.getObjectByName(ID) as SkinnedMesh
    return skeleton.bones[JOINTS.indexOf(joint)]
  }
  const play = (isCalm = false) =>
    states.slice(1).flatMap((current, i) =>
      Array.from({ length: PICTURES }, (_, picture) => {
        const alpha = picture / PICTURES
        const frame = { previous: states[i], current, alpha }
        crowd.show(frame, "ann", [ROOM, "hallway"], isCalm)
        crowd.group.updateMatrixWorld(true)
        const at = (joint: (typeof JOINTS)[number]) =>
          jointOf(joint).getWorldPosition(new Vector3())
        const hand = (side: "left" | "right") =>
          jointOf(`${side}Forearm`).localToWorld(
            new Vector3(0, -BODY.arm.lower, 0),
          )
        return {
          /** How many seconds ago they were walked in on. */
          since: (current.step + alpha - states[from].step) / SECOND,
          step: current.step,
          ...{ hips: at("body"), head: at("head") },
          hands: [hand("left"), hand("right")],
          eyes: jointOf("leftEye").scale.x,
          looks: jointOf("head").getWorldDirection(new Vector3()),
        }
      }),
    )
  let shown: ReturnType<typeof play>
  beforeAll(() => {
    shown = play()
  })
  const during = (after: number, until: number) =>
    shown.filter(({ since }) => since >= after && since <= until)
  const highest = (picture: (typeof shown)[number]) =>
    Math.min(...picture.hands.map(({ y }) => y))

  it("gets a start: both hands go up, and the eyes open wide", () => {
    const before = during(-0.5, -0.1)
    const start = during(0, 0.7)
    const up = Math.max(...start.map(highest))
    expect(up).toBeGreaterThan(Math.max(...before.map(highest)) + 0.2)
    const wide = Math.max(...start.map(({ eyes }) => eyes))
    expect(wide).toBeGreaterThan(Math.max(...before.map(({ eyes }) => eyes)))
    // It is over soon.
    expect(Math.max(...during(2.5, 4.5).map(highest))).toBeLessThan(up - 0.2)
  })

  it("doesn't with reduced motion", () => {
    const still = play(true)
    const start = still.filter(({ since }) => since >= 0 && since <= 0.7)
    const up = Math.max(...start.map(highest))
    expect(up).toBeLessThan(Math.max(...during(0, 0.7).map(highest)) - 0.1)
    shown = play()
  })

  it("looks at who is there, from where they are", () => {
    const { x, z } = toSpace(states[gone - 2].players[0].place)
    const [before] = during(-0.2, 0)
    for (const { head, looks, hips } of during(1.5, 4.5)) {
      const to = new Vector3(x - head.x, 0, z - head.z).normalize()
      const towards = (way: Vector3) =>
        new Vector3(way.x, 0, way.z).normalize().dot(to)
      expect(towards(looks)).toBeGreaterThan(towards(before.looks))
      expect(towards(looks)).toBeGreaterThan(0.4)
      expect(hips.distanceTo(before.hips)).toBeLessThan(0.05)
    }
  })

  it("is as before once they are calm, and never jumps", () => {
    for (const part of ["hips", "head"] as const) {
      const jumps = shown
        .slice(1)
        .map((one, i) => one[part].distanceTo(shown[i][part]))
      expect(Math.max(...jumps)).toBeLessThan(0.15)
    }
    const turns = shown
      .slice(1)
      .map((one, i) => one.looks.angleTo(shown[i].looks))
    expect(Math.max(...turns)).toBeLessThan(0.4)
    const [before] = during(-0.2, 0)
    const end = shown.at(-1)!
    expect(isUpset(guestIn(states.at(-1)!).doing)).toBe(false)
    expect(end.looks.angleTo(before.looks)).toBeLessThan(0.15)
    expect(end.head.distanceTo(before.head)).toBeLessThan(0.05)
  })
})

it("has one on their feet start, scold and stay cross, turned to who is there", () => {
  const change = { doing: "toDesk", place: BED.beside } as const
  const { states, from, gone } = walkedInOn({
    doing: "reading",
    place: BED.down,
  })
  const deedAt = (step: number) => {
    const state = states[from + step]
    const guests = state.guests.map((guest) => ({
      ...{ ...guest, place: change.place },
      doing: { upset: 0, then: change.doing },
    }))
    const deed = deedOf(
      ...([world, { ...state, guests }, { kind: "guest", id: ID }] as const),
      CONFIG,
    )
    expect(deed.towards).toEqual(state.players[0].place)
    return deed.pose
  }
  expect(deedAt(0)).toBe("jolt")
  expect(deedAt(SECOND)).toBe("scold")
  expect(deedAt(4 * SECOND)).toBe("cross")
  // Nobody there is nobody to turn to.
  const alone = deedOf(world, states[gone], { kind: "guest", id: ID }, CONFIG)
  expect(alone.towards).toBeNull()
})
