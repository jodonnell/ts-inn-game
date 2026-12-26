import { afterAll, describe, expect, it } from "vitest"
import { Vector3, type SkinnedMesh } from "three"
import { deedOf } from "@/src/render/doing"
import { createInnScene } from "@/src/render/innScene"
import { toSpace } from "@/src/shared/render/space"
import { CONFIG } from "@/src/sim/config"
import { SALLY } from "@/src/sim/housework"
import { carriedBy } from "@/src/sim/litter"
import { NO_EXTRAS } from "@/src/sim/extras"
import { createMoving } from "@/src/render/moving"
import { JOINTS } from "@/src/shared/render/figures"
import { isWithin } from "@/src/sim/reach"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { middleOf, roomAt } from "@/src/sim/world"
import { DAY, HOUR } from "../sim/saturday"
import { MACHINE, withCups } from "../sim/coffeeTime"
import { dayWith, emptyInn, playUntil, withMess } from "../sim/sallysDay"
import { shownIn } from "../shared/render/looking"
import { still } from "./still"

const ROOM = "room-1"
const day = dayWith([ROOM])
const deed = (state: GameState) =>
  deedOf(world, state, { kind: "maid", id: SALLY }, CONFIG)
const hereIn = ({ maid }: GameState) => maid.here!
const find = (isSo: (state: GameState) => boolean) =>
  day.find((state) => state.maid.here !== undefined && isSo(state))!
const isBusyWith = (id: string) => (state: GameState) =>
  hereIn(state).busy?.id === id

const isSmoking = (state: GameState) => typeof hereIn(state).smokes === "number"

describe("what Sally is seen doing", () => {
  const [bed] = world.rooms[ROOM].fixtures

  it("is making a bed, by the bed", () => {
    const makes = find(
      (state) =>
        isBusyWith(bed.id)(state) && state.fixtures[bed.id].linen === "none",
    )
    expect(deed(makes)).toMatchObject({ pose: "makeBed", job: middleOf(bed) })
  })

  it("is mopping up mud", () => {
    const { x, y } = middleOf(world.rooms.lobby.floors[0])
    const mud = { ...CONFIG.mudPatch, id: "mud", x, y, work: 0 }
    const start = { ...emptyInn(1, 9 * HOUR), mud: [mud] }
    const mops = playUntil(start, DAY + 13 * HOUR).find(
      ({ maid }) => maid.here?.busy,
    )!
    expect(deed(mops)).toMatchObject({ pose: "scrub", job: middleOf(mud) })
  })

  it("is stooping for what lies on the floor", () => {
    const lying = Object.keys(day[0].litter).filter(
      (id) => day[0].litter[id].kind === "floor",
    )
    const stoops = find(
      (state) =>
        lying.some((id) => isBusyWith(id)(state)) &&
        carriedBy(state, SALLY) === undefined,
    )
    expect(deed(stoops).pose).toBe("stoop")
  })

  it("is carrying what she has in hand", () => {
    const carries = find((state) => Object.keys(state.linen).length > 0)
    expect(deed(carries).holds).toBe("usedLinen")
  })

  it("is smoking", () => {
    expect(deed(find(isSmoking)).pose).toBe("smoke")
  })
})

/** A day on which she may have coffee, with so many cups in the machine as it begins. */
const coffeeDay = (cups: number) => {
  const day = CONFIG.maid.firstDay + 1
  const start: GameState = {
    ...withCups(withMess(emptyInn(day, 9 * HOUR), [ROOM]), cups),
    extras: { ...NO_EXTRAS, coffeeBreaks: [day] },
  }
  return playUntil(start, day * DAY + 13 * HOUR)
}
const withCup = coffeeDay(1)
const without = coffeeDay(0)
const atMachine = (states: readonly GameState[]) =>
  states.filter(isBusyAtMachine)
const isBusyAtMachine = ({ maid }: GameState) => maid.here?.busy?.id === MACHINE

describe("what Sally is seen doing at the coffee machine", () => {
  const machine = world.rooms[roomAt(world, world.desk)].fixtures.find(
    ({ id }) => id === MACHINE,
  )!

  it("is filling a cup, and then drinking it", () => {
    const deeds = atMachine(withCup).map(deed)
    expect(deeds[0]).toMatchObject({ pose: "fillCup", cup: "fills" })
    expect(deeds.at(-1)).toMatchObject({ pose: "stand", cup: "sips" })
    const since = deeds.findIndex(({ cup }) => cup === "sips")
    expect(deeds.slice(since).every(({ cup }) => cup === "sips")).toBe(true)
  })

  it("is being cross with it if it is empty, with no cup", () => {
    const deeds = atMachine(without).map(deed)
    expect(deeds.length).toBeGreaterThan(20)
    for (const { pose, cup, towards } of deeds) {
      expect(pose).toBe("cross")
      expect(cup).toBeUndefined()
      expect(isWithin(towards!, machine)).toBe(true)
    }
  })
})

describe("how fast Sally is drawn", () => {
  it("is as fast as she walks by the rules, with a coffee or without", () => {
    const { speedOf } = createMoving({ world }, CONFIG)
    const { speed, extras } = CONFIG.maid
    const quick = (speed * (100 + extras.coffeeBreaks.percentFaster)) / 100
    const who = { kind: "maid", id: SALLY } as const
    const her = { id: SALLY, place: world.desk }
    for (const each of [speed, quick]) {
      expect(speedOf(who, her, each)).toBe(each)
      // Straight lines are rounded, and round a corner she comes less far.
      expect(speedOf(who, her, each - 2)).toBe(each)
    }
  })
})

describe("Sally in the picture", () => {
  const inn = createInnScene(world)
  afterAll(() => inn.dispose())
  /** As seen by a player who is in the same room. */
  const show = (state: GameState) => {
    const place = state.maid.here?.place ?? world.wayOut!
    const beside = { ...state, players: [{ ...state.players[0], place }] }
    inn.show(still(beside), "ann")
    return inn.scene
  }

  it("is where she is, and nowhere once she has gone", () => {
    const here = find(() => true)
    const mesh = show(here).getObjectByName(SALLY)!
    const { x, z } = toSpace(hereIn(here).place, 0, CONFIG)
    const at = mesh.getWorldPosition(new Vector3())
    expect(at.x).toBeCloseTo(x, 1)
    expect(at.z).toBeCloseTo(z, 1)
    expect(shownIn(show(day.at(-1)!))).not.toContain(SALLY)
  })

  it("has what she carries in hand", () => {
    const carries = find((state) => carriedBy(state, SALLY) !== undefined)
    const id = carriedBy(carries, SALLY)!
    const scene = show(carries)
    expect(shownIn(scene)).toContain(id)
    const [thing, sally] = [id, SALLY].map((name) =>
      scene.getObjectByName(name)!.getWorldPosition(new Vector3()),
    )
    expect(thing.setY(0).distanceTo(sally.setY(0))).toBeLessThan(0.7)
  })

  it("has a cigarette only while she smokes", () => {
    const name = `${SALLY}: cigarette`
    expect(shownIn(show(find(isSmoking)))).toContain(name)
    const walks = find(
      (state) =>
        hereIn(state).smokes === undefined &&
        roomAt(world, hereIn(state).place) === "hallway",
    )
    expect(shownIn(show(walks))).not.toContain(name)
  })

  it("has a cup only while she drinks from it", () => {
    const cup = `${SALLY}: cup`
    const [first] = atMachine(withCup)
    const later = withCup.slice(withCup.indexOf(first))
    expect(shownIn(show(first))).toContain(cup)
    expect(shownIn(show(atMachine(withCup).at(-1)!))).toContain(cup)
    const goesOn = later.find((state) => !isBusyAtMachine(state))!
    expect(shownIn(show(goesOn))).not.toContain(cup)
    expect(shownIn(show(atMachine(without)[0]))).not.toContain(cup)
  })

  it("walks upright for as long as her coffee lasts, and else bent over", () => {
    /** How far her head is ahead of her feet, with reduced motion: so at once. */
    const leansIn = (state: GameState) => {
      const { place } = hereIn(state)
      const players = [{ ...state.players[0], place }]
      inn.show(still({ ...state, players }), "ann", true)
      const mesh = inn.scene.getObjectByName(SALLY) as SkinnedMesh
      mesh.updateWorldMatrix(true, true)
      const head = mesh.skeleton.bones[JOINTS.indexOf("head")]
      return mesh.worldToLocal(head.getWorldPosition(new Vector3())).z
    }
    const has = withCup.find((state) => {
      const { coffee, busy } = state.maid.here ?? {}
      return coffee?.had && !busy
    })!
    const { coffee: _, ...here } = hereIn(has)
    void _
    const hasNone = { ...has, maid: { ...has.maid, here } }
    expect(leansIn(has)).toBeLessThan(leansIn(hasNone) - 0.05)
  })

  it("makes nothing new while the game goes on", () => {
    const named = new Set<string>()
    inn.scene.traverse(({ uuid }) => named.add(uuid))
    show(find(() => true))
    inn.scene.traverse(({ uuid }) => expect(named).toContain(uuid))
  })
})
