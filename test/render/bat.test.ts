import { afterAll, describe, expect, it } from "vitest"
import { Box3, Mesh, PointLight, Vector3, type ShaderMaterial } from "three"
import { createInnScene } from "@/src/render/innScene"
import { toSpace } from "@/src/shared/render/space"
import { bringBat } from "@/src/sim/bat"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { roomAt, type Place } from "@/src/sim/world"
import { shownIn } from "../shared/render/looking"

const inn = createInnScene(innWorld)
afterAll(() => inn.dispose())
const game = createGame(innWorld, { seed: 1, players: ["ann"] })
const { hallwayEntrance: IN_HALLWAY, guestDestination: IN_ROOM } =
  innWorld.guestRooms["room-1"]
const HALLWAY = roomAt(innWorld, IN_HALLWAY)

const withBat = (
  place: Place,
  { step = 100, dark = [] as readonly string[], ann = IN_HALLWAY } = {},
): GameState => {
  const { bat, ...state } = bringBat(innWorld, game, CONFIG)
  return {
    ...{ ...state, step, guests: [] },
    players: [{ id: "ann", place: ann }],
    bat: { ...bat!, dark, flies: { ...bat!.flies, place } },
  }
}
const show = (
  current: GameState,
  { previous = current, alpha = 0, isCalm = false } = {},
) => {
  inn.show({ previous, current, alpha }, "ann", isCalm)
  inn.scene.updateMatrixWorld(true)
  return shownIn(inn.scene)
}
const bat = () => inn.scene.getObjectByName("bat")!
/** How high its left wing reaches. */
const wingTop = () =>
  new Box3().setFromObject(inn.scene.getObjectByName("bat: left wing")!).max.y

describe("a bat", () => {
  it("is there only while it is about, in rooms that can be seen into", () => {
    expect(show(withBat(IN_HALLWAY))).toContain("bat: body")
    // The door is shut.
    expect(show(withBat(IN_ROOM))).not.toContain("bat: body")
    expect(show({ ...withBat(IN_HALLWAY), bat: null })).not.toContain(
      "bat: body",
    )
  })

  it("flies over people's heads, from where it was to where it is", () => {
    const to = { x: IN_HALLWAY.x + CONFIG.unitsPerTile / 4, y: IN_HALLWAY.y }
    const previous = withBat(IN_HALLWAY)
    show(withBat(to, { step: 101 }), { previous, alpha: 0.5 })
    const { x, y, z } = bat().position
    const middle = toSpace({ x: (IN_HALLWAY.x + to.x) / 2, y: to.y })
    expect(x).toBeCloseTo(middle.x)
    expect(z).toBeCloseTo(middle.z)
    expect(y).toBeGreaterThan(1)
    expect(y).toBeLessThan(2)
    for (let i = 1; i < 40; i += 1)
      show(withBat(to, { step: 101 + i }), { previous, alpha: 0.5 })
    const ahead = new Vector3(0, 0, 1).applyQuaternion(bat().quaternion)
    expect(ahead.x).toBeGreaterThan(0.9)
  })

  it("flaps its wings, but glides with reduced motion", () => {
    const flapsWhen = (isCalm: boolean) => {
      const tops = Array.from({ length: 12 }, (_, i) => {
        show(withBat(IN_HALLWAY, { step: 100 + i }), { isCalm })
        return wingTop()
      })
      return Math.max(...tops) - Math.min(...tops)
    }
    expect(flapsWhen(false)).toBeGreaterThan(0.1)
    expect(flapsWhen(true)).toBeCloseTo(0)
  })
})

describe("lamps that are put out for it", () => {
  const strongest = () => {
    let most = 0
    inn.scene.traverse((object) => {
      if (object instanceof PointLight) most = Math.max(most, object.intensity)
    })
    return most
  }
  /** How bright the bulbs in the hallway are. */
  const bulbs = () => {
    let most = 0
    inn.scene.traverseVisible((object) => {
      if (!(object instanceof Mesh) || object.name !== "shades") return
      const { uLight } = (object.material as ShaderMaterial).uniforms
      most = Math.max(most, (uLight.value as { r: number }).r)
    })
    return most
  }

  it("are off, bulbs too, until they are lit again or it is gone", () => {
    const dark = withBat(IN_HALLWAY, { dark: [HALLWAY] })
    show(withBat(IN_HALLWAY))
    const [lamps, glow] = [strongest(), bulbs()]
    expect(lamps).toBeGreaterThan(0)
    expect(glow).toBeGreaterThan(0)
    show(dark)
    expect(strongest()).toBe(0)
    expect(bulbs()).toBe(0)
    show({ ...dark, bat: null })
    expect([strongest(), bulbs()]).toEqual([lamps, glow])
  })
})
