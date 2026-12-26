import { Box3, Mesh, Vector3 } from "three"
import { describe, expect, it } from "vitest"
import { areaOf } from "@/src/render/areas"
import { depthOf, toStanding } from "@/src/render/stairs"
import { CONFIG } from "@/src/sim/config"
import { hitsBetween } from "@/src/sim/junk"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { isStuckIn } from "@/src/sim/walking"
import { type Junk, type Place } from "@/src/sim/world"
import { at as clockTo, DAY, HOUR } from "../sim/saturday"
import { createSight, seenPastDoorsAt, shownIn } from "../shared/render/looking"
import { builtOnce, game } from "./shownInn"

/*
 * How the junk in the cellar looks as it stands there, as it is broken up, and as it falls
 * apart: see src/render/junk.ts.
 */

const room = world.rooms[world.cellar!]
const { entrance } = room.markers
const all = room.junk!
const inn = builtOnce(undefined, world)
const { stepsPerSecond, unitsPerTile } = CONFIG

const cellarWith = (junk: GameState["junk"], place: Place = entrance) =>
  clockTo(game({ ann: place }, { playFrom: 0, junk }), DAY + 12 * HOUR)
const after = (state: GameState, steps: number, junk = state.junk) => ({
  ...state,
  step: state.step + steps,
  junk,
})
const goneBut = (left: readonly Junk[] = []): GameState["junk"] =>
  Object.fromEntries(
    all
      .filter((piece) => !left.includes(piece))
      .map(({ id }) => [id, "gone" as const]),
  )

/** The pictures of these states, one after the other, and something seen in each. */
const film = <T>(
  states: readonly GameState[],
  look: (scene: ReturnType<typeof sceneAt>, state: GameState) => T,
  isCalm = false,
) => {
  // Only once, as it would forget what it has shown.
  const own = inn()
  return states.map((state) => look(sceneAt(state, isCalm, own), state))
}
const sceneAt = (state: GameState, isCalm = false, { scene, show } = inn()) => {
  show({ previous: state, current: state, alpha: 0 }, "ann", isCalm)
  return scene
}

/** How much lower its floor is than its door */
const deep = depthOf(room)
/** So high over the floor in the middle of a piece */
const spotIn = (piece: Junk, y: number) => {
  const { x, z, width, depth } = areaOf(piece, CONFIG)
  return { x: x + width / 2, y: y - deep, z: z + depth / 2 }
}
/** All corners of the pieces that stand there, or of the one that is hit. */
const cornersOf = (scene: ReturnType<typeof sceneAt>, name: string) => {
  const { geometry } = scene.getObjectByName(name) as Mesh
  return [...geometry.getAttribute("position").array].join()
}
const one = (kind: Junk["kind"]) => all.find((piece) => piece.kind === kind)!
const KINDS = ["chair", "wardrobe", "bedframe"] as const

describe("junk", () => {
  it("is seen where it is in the way, and no more once it is gone", () => {
    const empty = sceneAt(cellarWith(goneBut()), true)
    /** From its feet to the seat of a chair */
    const seenIn = (scene: typeof empty, piece: Junk) =>
      [0.1, 0.25, 0.4].map((up) => seenPastDoorsAt(scene, spotIn(piece, up)))
    const bare = all.flatMap((piece) => seenIn(empty, piece))
    expect(bare).not.toContain("junk")
    for (const piece of all) {
      const scene = sceneAt(cellarWith(goneBut([piece])), true)
      expect(seenIn(scene, piece), piece.id).toContain("junk")
    }
  })

  it("hides nobody's head, however much of it is left", () => {
    const wholeAndLess = [[], all.slice(0, 9), all.filter((_, i) => i % 3 > 0)]
    for (const gone of wholeAndLess) {
      const left = all.filter((piece) => !gone.includes(piece))
      const state = cellarWith(goneBut(left))
      const isSeen = createSight(sceneAt(state))
      const { x, y, width, height } = room.floors[0]
      for (let east = x; east < x + width; east += unitsPerTile / 2)
        for (let south = y; south < y + height; south += unitsPerTile / 2) {
          const place = { x: east, y: south }
          const isBody =
            Math.hypot(east - entrance.x, south - entrance.y) < 2 * unitsPerTile
          if (isBody || isStuckIn(world, {}, place, CONFIG, state.junk))
            continue
          const head = toStanding(world, place, 0.85)
          expect(isSeen(head), JSON.stringify(head)).toBe(true)
        }
    }
  })

  it.each(KINDS)("shows how far a %s is, in stages", (kind) => {
    const { id } = one(kind)
    const { workSteps } = CONFIG.cellar.junk[kind]
    const looks = [0, 0.5, 0.9].map((share) => {
      const work = Math.round(share * workSteps)
      const junk = work > 0 ? { [id]: { work } } : {}
      return cornersOf(sceneAt(cellarWith(junk)), "junk")
    })
    expect(new Set(looks).size).toBe(3)
  })
})

describe("a piece that somebody hits", () => {
  const piece = one("wardrobe")
  /** A picture of each step in which it gets this much more work. */
  const hitFor = (steps: number, perStep: number) => {
    const start = cellarWith({ [piece.id]: { work: 20 } })
    return Array.from({ length: steps }, (_, i) =>
      after(start, i, { [piece.id]: { work: 20 + perStep * i } }),
    )
  }
  const SECOND = stepsPerSecond
  const placesOf = (states: readonly GameState[], isCalm = false) =>
    film(
      states,
      (scene) => {
        const hit = scene.getObjectByName("junk hit")
        if (!hit?.visible) return "still"
        hit.updateMatrixWorld()
        return hit.matrixWorld.elements.map((each) => each.toFixed(4)).join()
      },
      isCalm,
    )

  it("shakes at each blow, and splinters fly", () => {
    const states = hitFor(2 * SECOND, 1)
    expect(new Set(placesOf(states)).size).toBeGreaterThan(5)
    const flying = film(states, (scene) => shownIn(scene).includes("splinters"))
    expect(flying).toContain(true)
    // It is one and the same for who only looks on, so the blows are told from the time.
    const [first, last] = [states[0], states.at(-1)!]
    expect(hitsBetween(first, last, CONFIG)).toBeGreaterThan(1)
  })

  it("stands still while nobody does, and with reduced motion", () => {
    expect(new Set(placesOf(hitFor(SECOND, 0)))).toEqual(new Set(["still"]))
    expect(new Set(placesOf(hitFor(SECOND, 1), true)).size).toBe(1)
  })
})

describe("a piece that breaks", () => {
  const falls = (kind: Junk["kind"], isCalm = false) => {
    const { id } = one(kind)
    const work = CONFIG.cellar.junk[kind].workSteps - 1
    const start = cellarWith({ [id]: { work } })
    const states = Array.from({ length: 3 * stepsPerSecond }, (_, i) =>
      after(start, i, i === 0 ? start.junk : { [id]: "gone" }),
    )
    return film(
      states,
      (scene) => {
        const names = shownIn(scene)
        const { x, z, width, depth } = areaOf(one(kind), CONFIG)
        const pieces = scene.getObjectByName("splinters") as Mesh
        const around = names.includes("splinters")
          ? new Box3().setFromObject(pieces, true)
          : new Box3()
        const place = new Box3(
          new Vector3(x, -deep, z),
          new Vector3(x + width, 1 - deep, z + depth),
        )
        const isBeside = around.intersectsBox(place)
        return { isBeside, isDusty: names.includes("junk dust") }
      },
      isCalm,
    )
  }

  it.each(KINDS)("falls apart in a cloud of dust: %s", (kind) => {
    const pictures = falls(kind)
    const seconds = (seen: (typeof pictures)[number][]) =>
      seen.length / stepsPerSecond
    expect(
      seconds(pictures.filter(({ isBeside }) => isBeside)),
    ).toBeGreaterThan(0.5)
    expect(seconds(pictures.filter(({ isDusty }) => isDusty))).toBeGreaterThan(
      0.5,
    )
    expect(pictures.at(-1)).toEqual({ isBeside: false, isDusty: false })
  })

  it("is simply gone with reduced motion, and for who comes later", () => {
    const nothing = { isBeside: false, isDusty: false }
    for (const picture of falls("chair", true).slice(1))
      expect(picture).toEqual(nothing)
    const names = shownIn(sceneAt(cellarWith(goneBut())))
    expect(names).not.toContain("splinters")
    expect(names).not.toContain("junk dust")
  })
})
