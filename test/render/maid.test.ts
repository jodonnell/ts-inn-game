import { afterAll, describe, expect, it } from "vitest"
import { Vector3 } from "three"
import { deedOf } from "@/src/render/doing"
import { createInnScene } from "@/src/render/innScene"
import { toSpace } from "@/src/render/space"
import { CONFIG } from "@/src/sim/config"
import { SALLY } from "@/src/sim/housework"
import { carriedBy } from "@/src/sim/litter"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { middleOf, roomAt } from "@/src/sim/world"
import { DAY, HOUR } from "../sim/saturday"
import { dayWith, emptyInn, playUntil } from "../sim/sallysDay"
import { shownIn } from "./looking"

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

describe("Sally in the picture", () => {
  const inn = createInnScene(world)
  afterAll(() => inn.dispose())
  /** As seen by a player who is in the same room. */
  const show = (state: GameState) => {
    const place = state.maid.here?.place ?? world.wayOut!
    const beside = { ...state, players: [{ ...state.players[0], place }] }
    inn.show({ previous: beside, current: beside, alpha: 0 }, "ann")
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

  it("makes nothing new while the game goes on", () => {
    const named = new Set<string>()
    inn.scene.traverse(({ uuid }) => named.add(uuid))
    show(find(() => true))
    inn.scene.traverse(({ uuid }) => expect(named).toContain(uuid))
  })
})
