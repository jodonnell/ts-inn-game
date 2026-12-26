import { afterAll, describe, expect, it } from "vitest"
import { Box3, Vector3, type SkinnedMesh } from "three"
import { createInnScene } from "@/src/render/innScene"
import { toSpace } from "@/src/shared/render/space"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import {
  createGame,
  type GameState,
  type MouseState,
  type Player,
} from "@/src/sim/state"
import { roomAt, type Place, distance } from "@/src/sim/world"
import { shownIn } from "../shared/render/looking"

const inn = createInnScene(innWorld)
afterAll(() => inn.dispose())
const [ROOM, { guestDestination, hallwayEntrance }] = Object.entries(
  innWorld.guestRooms,
).find(([, room]) => room.mouse)!
const MOUSE = `${ROOM}: mouse`
const game = createGame(innWorld, { seed: 1, players: ["ann"] })
const STEP = CONFIG.unitsPerTile / 4

const withMouse = (
  mouse: MouseState,
  change: Partial<GameState> = {},
): GameState => ({
  ...game,
  players: [{ id: "ann", place: guestDestination }],
  mice: { [ROOM]: mouse },
  ...change,
})
const mouseAt = (place: Place) =>
  withMouse({ place, random: 1, sits: 1 }, { step: 100 })
const show = (current: GameState, previous = current, alpha = 0) => {
  inn.show({ previous, current, alpha }, "ann")
  inn.scene.updateMatrixWorld(true)
  return shownIn(inn.scene)
}
const mouse = () => inn.scene.getObjectByName(MOUSE)!

describe("a mouse", () => {
  it("is there only while it is loose", () => {
    expect(show(mouseAt(guestDestination))).toContain(MOUSE)
    for (const state of ["notYet", "gone"] as const)
      expect(show(withMouse(state))).not.toContain(MOUSE)
  })

  it("is drawn too if it came for the rubbish in any other room", () => {
    const other = Object.entries(innWorld.guestRooms).find(
      ([room]) => room !== ROOM,
    )!
    const [room, { guestDestination: place }] = other
    const mice = {
      [room]: { place, random: 1, sits: 1, nested: true },
    } as const
    const players = [{ id: "ann", place }]
    const shown = show({ ...withMouse("gone"), mice, players })
    expect(shown).toContain(`${room}: mouse`)
    expect(shown).not.toContain(MOUSE)
  })

  it("is only in rooms that can be seen into", () => {
    // The door to the hallway is shut.
    expect(show(mouseAt(hallwayEntrance))).not.toContain(MOUSE)
  })

  it("goes smoothly from where it was to where it is, facing that way", () => {
    const from = { ...guestDestination }
    const to = { x: from.x + STEP, y: from.y }
    show(mouseAt(to), mouseAt(from), 0.5)
    const { x, z } = mouse().position
    const middle = toSpace({ x: from.x + STEP / 2, y: from.y })
    expect(x).toBeCloseTo(middle.x)
    expect(z).toBeCloseTo(middle.z)
    for (let i = 1; i < 40; i += 1)
      show({ ...mouseAt(to), step: 100 + i }, mouseAt(from), 0.5)
    const ahead = new Vector3(0, 0, 1).applyQuaternion(mouse().quaternion)
    expect(ahead.x).toBeCloseTo(1, 1)
  })

  /** How it holds itself in a few pictures, one after another. */
  const heldIn = (states: readonly GameState[]) =>
    states.map((state, i) => {
      show(state, states[Math.max(0, i - 1)], 1)
      const { bones } = (mouse() as SkinnedMesh).skeleton
      return bones.map((bone) => bone.matrix.elements.map((n) => +n.toFixed(4)))
    })

  it("runs on its paws, and only sits up once it has sat down", () => {
    const running = Array.from({ length: 5 }, (_, i) => ({
      ...withMouse(
        {
          place: {
            x: guestDestination.x + i * STEP,
            y: guestDestination.y,
          },
          ...{ random: 1, sits: 0, way: [guestDestination] },
        },
        { step: 200 + i },
      ),
    }))
    const strides = heldIn(running).map((each) => JSON.stringify(each))
    expect(new Set(strides).size).toBe(running.length)
    const headOf = (state: GameState) => {
      const later = Array.from({ length: 40 }, (_, i) => ({
        ...state,
        step: 300 + i,
      }))
      heldIn(later)
      const box = new Box3().setFromObject(mouse(), true)
      return box.max.y
    }
    const calm = mouseAt(guestDestination)
    const scared = withMouse({
      ...{ place: guestDestination, random: 1, sits: 9, flees: true },
    })
    expect(headOf(calm)).toBeGreaterThan(headOf(scared))
  })
})

describe("a mouse that sits still", () => {
  const { place } = game.players[0]
  const doors = Object.fromEntries(
    Object.keys(game.doors).map((id) => [id, false]),
  )
  /** How it holds itself after a while, with only bob anywhere near. */
  const heldBeside = (bob: Partial<Player> & Readonly<{ place: Place }>) => {
    const players = [
      { id: "ann", place },
      { id: "bob", ...bob },
    ]
    // From the same picture each time
    show(withMouse("gone", { step: 50 }))
    for (let step = 100; step < 160; step += 1)
      show({ ...mouseAt(guestDestination), step, players, doors })
    const { bones } = (mouse() as SkinnedMesh).skeleton
    // As it may be out of view, where nothing is worked out for the picture
    for (const bone of bones) bone.updateMatrix()
    return bones.map((bone) => bone.matrix.elements.map((n) => +n.toFixed(4)))
  }
  const beside = { x: guestDestination.x + 4 * STEP, y: guestDestination.y }
  const alone = heldBeside({ place })

  it("looks at a player beside it", () => {
    expect(heldBeside({ place: beside })).not.toEqual(alone)
  })

  it("looks at nobody whose window is gone", () => {
    expect(heldBeside({ place: beside, away: true })).toEqual(alone)
  })

  it("looks at nobody behind a shut door", () => {
    const [nearest] = Object.values(innWorld.rooms)
      .flatMap(({ markers }) => Object.values(markers))
      .filter(
        (at) => roomAt(innWorld, at) !== roomAt(innWorld, guestDestination),
      )
      .toSorted(
        (one, other) =>
          distance(one, guestDestination) - distance(other, guestDestination),
      )
    expect(heldBeside({ place: nearest })).toEqual(alone)
  })
})

it("hangs no sign not to disturb on the door while its guest is up for it", () => {
  const { id } = innWorld.rooms.hallway.doors.find(
    ({ to }) => to.room === ROOM,
  )!
  const isSigned = (change: object) => {
    const guests = game.guests.map((guest) =>
      guest.room === ROOM ? { ...guest, ...change } : guest,
    )
    show({
      ...mouseAt(guestDestination),
      guests,
      players: [{ id: "ann", place: hallwayEntrance }],
    })
    let isThere = false
    inn.scene.traverse((object) => {
      if (object.name !== `door ${id}`) return
      const card = object.getObjectByName("do not disturb")
      isThere ||= card?.visible ?? false
    })
    return isThere
  }
  expect(isSigned({})).toBe(true)
  expect(isSigned({ doing: "panics", place: hallwayEntrance })).toBe(false)
  expect(isSigned({ doing: "trembles", place: hallwayEntrance })).toBe(false)
})

describe("Trevor, the magician's mouse", () => {
  const TREVOR = "Trevor"
  const him = { place: guestDestination, random: 1, sits: 1 }

  it("is there only while he is out", () => {
    const out = withMouse("gone", { trevor: him, step: 100 })
    expect(show(out)).toContain(TREVOR)
    expect(shownIn(inn.scene)).not.toContain(MOUSE)
    for (const trevor of [undefined, "home", "gone"] as const)
      expect(show(withMouse("gone", trevor && { trevor }))).not.toContain(
        TREVOR,
      )
  })

  it("looks like any mouse, but for the bow tie", () => {
    const colors = (name: string) => {
      const { geometry } = inn.scene.getObjectByName(name) as SkinnedMesh
      const color = geometry.getAttribute("color")
      return new Set(
        Array.from({ length: color.count }, (_, i) =>
          [color.getX(i), color.getY(i), color.getZ(i)]
            .map((n) => n.toFixed(3))
            .join(),
        ),
      )
    }
    const [his, others] = [colors(TREVOR), colors(MOUSE)]
    expect([...others].every((color) => his.has(color))).toBe(true)
    expect(his.size).toBeGreaterThan(others.size)
  })
})
