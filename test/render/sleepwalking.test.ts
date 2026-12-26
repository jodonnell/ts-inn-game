import { afterAll, describe, expect, it } from "vitest"
import { Vector3, type SkinnedMesh } from "three"
import { deedOf } from "@/src/render/doing"
import { JOINTS } from "@/src/shared/render/figures"
import { createInnScene } from "@/src/render/innScene"
import { BODY } from "@/src/shared/render/stance"
import { CONFIG } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { roomAt } from "@/src/sim/world"
import { beforeWalk, LONGEST, walkerOf } from "../sim/sleepwalkNight"

const inn = createInnScene(world)
afterAll(() => inn.dispose())

const HALL = world.guestRooms["room-3"].hallwayEntrance
const playUntil = (start: GameState, isSo: (state: GameState) => boolean) => {
  const states = [start]
  while (!isSo(states.at(-1)!)) {
    expect(states.length).toBeLessThan(LONGEST)
    states.push(tick(world, states.at(-1)!, {}))
  }
  return states
}
/** Nobody is up to be followed: ann looks on from her bed's side. */
const start = beforeWalk(world.playerStarts[0])
const states = playUntil(start, ({ guests }) =>
  guests.some(({ foundInBed }) => foundInBed),
)
const { id, room } = walkerOf(states.find((state) => walkerOf(state))!)!
const inHall = states.findIndex((state) => {
  const walker = walkerOf(state)
  return (
    walker &&
    !walker.through &&
    walker.place.x !== HALL.x &&
    roomAt(world, walker.place) === roomAt(world, HALL)
  )
})

/** A few pictures up to a state, with every door open for ann in the hallway to see. */
const look = (until: number) => {
  const from = Math.max(0, until - 30)
  for (const state of states.slice(from, until + 1)) {
    const doors = Object.fromEntries(
      Object.keys(state.doors).map((door) => [door, true]),
    )
    const current = {
      ...{ ...state, doors },
      players: state.players.map((each) => ({ ...each, place: HALL })),
    }
    inn.show({ previous: current, current, alpha: 0 }, "ann")
  }
  inn.scene.updateMatrixWorld(true)
  const figure = inn.scene.getObjectByName(id) as SkinnedMesh
  const jointOf = (joint: (typeof JOINTS)[number]) =>
    figure.skeleton.bones[JOINTS.indexOf(joint)]
  const heightOf = (joint: (typeof JOINTS)[number]) =>
    jointOf(joint).getWorldPosition(new Vector3()).y
  const handAt = (side: "left" | "right") =>
    figure.worldToLocal(
      jointOf(`${side}Forearm`).localToWorld(
        new Vector3(0, -BODY.arm.lower, 0),
      ),
    )
  return {
    clothes: figure.geometry,
    /** How much higher their head is than their hips. */
    head: heightOf("head") - heightOf("body"),
    hands: [handAt("left"), handAt("right")],
  }
}

describe("a sleepwalker as they are seen", () => {
  const asleep = look(0)

  it("walks in pyjamas, with both arms held out ahead", () => {
    const { clothes, head, hands } = look(inHall + 40)
    expect(clothes === asleep.clothes).toBe(true)
    expect(head).toBeGreaterThan(asleep.head + 0.2)
    for (const { y, z } of hands) {
      expect(z).toBeGreaterThan(0.25)
      expect(y).toBeGreaterThan(0.6)
    }
  })

  it("lies in the bed they have got into, asleep", () => {
    const lying = look(states.length - 2)
    expect(walkerOf(states.at(-2)!)!.doing.sleepwalks).toBe("lies")
    expect(lying.clothes === asleep.clothes).toBe(true)
    expect(lying.head).toBeCloseTo(asleep.head, 1)
  })

  it("is startled as they wake", () => {
    const woken = states.at(-1)!
    expect(walkerOf(woken)!.room).toBe(room)
    const deed = deedOf(world, woken, { kind: "guest", id }, CONFIG)
    expect(deed.pose).toBe("jolt")
  })
})
