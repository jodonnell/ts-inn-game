import { afterAll, describe, expect, it } from "vitest"
import { Mesh, Vector3 } from "three"
import { createInnScene } from "@/src/render/innScene"
import { createLeaves, gustsOf, type Gust } from "@/src/render/leaves"
import { toSpace } from "@/src/shared/render/space"
import { CONFIG } from "@/src/sim/config"
import type { GameState, Wind } from "@/src/sim/state"
import { frontDoorOf } from "@/src/sim/visitor"
import { gustSince } from "@/src/sim/wind"
import { findRoom, middleOf, roomAt, type Place } from "@/src/sim/world"
import { quietInn as inn } from "../quietInn"
import { gameWith, IN_LOBBY, IN_ROOM_1 } from "../ui/inn"
import { shownIn } from "../shared/render/looking"
import { still } from "./still"

const { unitsPerTile, stepsPerSecond } = CONFIG
const AT = 1000
const after = (seconds: number) => AT + seconds * stepsPerSecond
const lobby = roomAt(inn, inn.desk)
const door = toSpace(middleOf(frontDoorOf(inn)!))

describe("where the leaves are that the wind blows in", () => {
  const leavesAt = createLeaves(inn, CONFIG)
  const [first] = gustsOf({ step: AT, wind: { blows: AT } }, CONFIG)
  const at = (seconds: number, gusts: readonly Gust[] = [first]) =>
    leavesAt(gusts, after(seconds), false)
  const fromDoor = ({ x, z }: { x: number; z: number }) =>
    Math.hypot(x - door.x, z - door.z)
  const placeOf = ({ x, z }: { x: number; z: number }): Place => ({
    x: x * unitsPerTile,
    y: z * unitsPerTile,
  })

  it("is nowhere before it blows, and then at the door", () => {
    expect(at(-0.1)).toEqual([])
    const early = at(0.1)
    expect(early.length).toBeGreaterThan(0)
    for (const leaf of early) expect(fromDoor(leaf)).toBeLessThan(2.5)
  })

  it("is all over the lobby soon after, on the floor and clear of furniture", () => {
    const lying = at(6)
    expect(lying).toHaveLength(first.leaves)
    expect(at(7)).toEqual(lying)
    expect(Math.max(...lying.map(fromDoor))).toBeGreaterThan(5)
    const { furniture } = inn.rooms[lobby]
    for (const leaf of lying) {
      const { x, y } = placeOf(leaf)
      expect(leaf.y).toBeLessThan(0.1)
      expect(findRoom(inn, { x, y })).toBe(lobby)
      const isInIt = furniture.some(
        (each) =>
          x > each.x &&
          x < each.x + each.width &&
          y > each.y &&
          y < each.y + each.height,
      )
      expect(isInIt).toBe(false)
    }
  })

  it("goes smoothly from one frame to the next", () => {
    const frame = 1 / 60
    for (let seconds = 0; seconds < 5; seconds += frame) {
      const now = at(seconds + frame)
      const start = at(seconds)
      // Those that are in stay in the same order.
      if (now.length !== start.length) continue
      now.forEach(({ x, y, z }, i) => {
        const was = start[i]
        const far = Math.hypot(x - was.x, y - was.y, z - was.z)
        expect(far).toBeLessThan(0.6)
      })
    }
  })

  it("is nowhere again after a while", () => {
    expect(at(120)).toEqual([])
  })

  it("is all over it with more of them for each gust that follows", () => {
    const next = { at: after(4), leaves: 20 }
    const last = { at: after(8), leaves: 20 }
    expect(at(7, [first, next])).toHaveLength(first.leaves + 20)
    expect(at(12, [first, next, last])).toHaveLength(first.leaves + 40)
    // Those that lie there already stay as they are.
    expect(at(12, [first, next])).toEqual(at(9, [first, next]))
  })

  it("is where they come to lie at once with reduced motion", () => {
    const lying = leavesAt([first], after(2), true)
    expect(lying).toEqual(leavesAt([first], after(6), true))
    expect(lying.map(({ x, z }) => [x, z])).toEqual(
      at(6).map(({ x, z }) => [x, z]),
    )
  })
})

describe("the gusts that bring leaves", () => {
  const { gustSteps, gustEvery } = CONFIG.firstDay
  const gustsAt = (step: number, wind: Partial<Wind> = {}) =>
    gustsOf({ step, wind: { blows: AT, ...wind } }, CONFIG)
  const LATER = AT + 3 * gustEvery + gustSteps

  it("are none before the door flies open", () => {
    expect(gustsOf({ step: AT, wind: null }, CONFIG)).toEqual([])
    expect(gustsAt(AT - 1)).toEqual([])
  })

  it("are a burst as it does, and then smaller ones while it is open", () => {
    const [burst, ...others] = gustsAt(LATER)
    expect(burst.at).toBe(AT)
    expect(others).toHaveLength(3)
    for (const { at, leaves } of others) {
      expect(leaves).toBeLessThan(burst.leaves)
      // As the wind that rose is at its loudest
      const { step, wind } = { step: at - 1, wind: { blows: AT } }
      expect(gustSince({ step, wind }, CONFIG)).toBe(at - gustSteps)
    }
  })

  it("stop as the door is shut, burst in once more, and are over at last", () => {
    const shut = AT + gustEvery
    const again = shut + gustSteps
    expect(gustsAt(again - 1, { again })).toEqual(gustsAt(AT))
    const bursts = gustsAt(again, { again })
    expect(bursts.map(({ at }) => at)).toEqual([AT, again])
    expect(bursts[1].leaves).toBe(bursts[0].leaves)
    const over = again + gustEvery
    expect(gustsAt(LATER, { again, over })).toEqual(bursts)
  })
})

describe("the leaves in the inn", () => {
  const scene = createInnScene(inn)
  afterAll(() => scene.dispose())
  const game = (place: Place, seconds: number): GameState =>
    gameWith(
      { ann: { place } },
      { step: after(seconds), guests: [], wind: { blows: AT } },
    )
  const show = (state: GameState, isCalm = false) => {
    scene.show(still(state), "ann", isCalm)
    return shownIn(scene.scene)
  }
  const leaves = () => scene.scene.getObjectByName("leaves") as Mesh

  it("are seen from the lobby once the wind has blown, and not before it", () => {
    expect(show(game(IN_LOBBY, -0.5))).not.toContain("leaves")
    expect(show(game(IN_LOBBY, 1))).toContain("leaves")
    expect(show(game(IN_LOBBY, 1), true)).toContain("leaves")
    expect(show(game(IN_ROOM_1, 1))).not.toContain("leaves")
    const over = { blows: AT, over: after(5) }
    expect(show({ ...game(IN_LOBBY, 10), wind: over })).toContain("leaves")
    expect(show({ ...game(IN_LOBBY, 120), wind: over })).not.toContain("leaves")
  })

  it("are drawn where they are", () => {
    const state = game(IN_LOBBY, 6)
    show(state)
    const { geometry } = leaves()
    const lying = createLeaves(inn, CONFIG)(
      gustsOf(state, CONFIG),
      state.step,
      false,
    )
    const { count } = geometry.drawRange
    const corners = count / lying.length
    expect(Number.isInteger(corners)).toBe(true)
    const places = geometry.getAttribute("position")
    lying.forEach(({ x, z }, i) => {
      const corner = new Vector3().fromBufferAttribute(places, i * corners)
      expect(Math.hypot(corner.x - x, corner.z - z)).toBeLessThan(0.5)
    })
  })

  it("are drawn as what is there already is, so that no shader is made for them", () => {
    show(
      gameWith(
        { ann: { place: IN_LOBBY } },
        {
          mud: [
            {
              ...{ ...CONFIG.mudPatch, ...IN_LOBBY, id: "mud-1", work: 0 },
            },
          ],
        },
      ),
    )
    const mud = scene.scene.getObjectByName("mud") as Mesh
    expect(leaves().material).toBe(mud.material)
    expect(Object.keys(leaves().geometry.attributes).toSorted()).toEqual(
      Object.keys(mud.geometry.attributes).toSorted(),
    )
  })
})
