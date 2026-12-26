import { BOB } from "@/src/sim/bob"
import { afterAll, describe, expect, it } from "vitest"
import { BoxGeometry, Mesh, MeshBasicMaterial, ShaderMaterial } from "three"
import { createCigarette } from "@/src/render/cigarette"
import { createFigurePool } from "@/src/render/figurePool"
import { createSmokeView } from "@/src/render/smoke"
import { CONFIG } from "@/src/sim/config"
import type { GameState, Guest } from "@/src/sim/state"
import { roomAt } from "@/src/sim/world"
import { quietInn as inn } from "../quietInn"
import { gameWith } from "../ui/inn"
import { still } from "./still"

const LOBBY = roomAt(inn, inn.desk)
const { most, drivesOut } = CONFIG.smoke

describe("the smoke in the lobby", () => {
  const view = createSmokeView({ world: inn }, CONFIG)
  afterAll(view.dispose)
  const smoky = (thick: number): GameState => ({
    ...gameWith({}),
    smoke: { since: 0, thick, work: 0 },
  })
  /** How thick it is drawn, or nothing if it isn't. */
  const drawn = (state: GameState, shown = [LOBBY], isCalm = false) => {
    view.show(still(state), shown, isCalm)
    if (!view.group.visible) return null
    const [mesh] = view.group.children as Mesh[]
    return (mesh.material as ShaderMaterial).uniforms
  }

  it("is only there with some, and in view of the lobby", () => {
    expect(drawn(gameWith({}))).toBeNull()
    expect(drawn(smoky(most), ["hallway"])).toBeNull()
    expect(drawn(smoky(most))).not.toBeNull()
  })

  it("is drawn thicker the more there is, but never hides all", () => {
    const levels = [100, drivesOut, most].map(
      (thick) => drawn(smoky(thick))!.uThick.value as number,
    )
    expect(levels).toEqual(levels.toSorted((a, b) => a - b))
    expect(new Set(levels).size).toBe(3)
    expect(levels.at(-1)).toBeLessThanOrEqual(1)
  })

  it("stands still with reduced motion", () => {
    const later = { ...smoky(most), step: 500 }
    const secondsOf = (state: GameState, isCalm: boolean) =>
      drawn(state, [LOBBY], isCalm)!.uDrifts.value as number
    expect(secondsOf(later, true)).toBe(secondsOf(smoky(most), true))
    expect(secondsOf(later, false)).not.toBe(secondsOf(smoky(most), false))
  })
})

describe("what those have on whom it drives out", () => {
  const part = () => new Mesh(new BoxGeometry(), new MeshBasicMaterial())
  const tool = () => ({ foot: part(), handle: part() })
  const pool = createFigurePool({
    material: () => new MeshBasicMaterial(),
    tools: () => ({
      parts: {
        ...{ mop: tool(), plunger: tool(), duster: tool() },
        ...{
          hammer: tool(),
          sledge: tool(),
          log: tool(),
          poker: tool(),
          knife: tool(),
        },
      },
      drops: [],
    }),
    phone: part,
    laptop: () => ({ open: part(), shut: part() }),
    notebook: part,
    cup: part,
    towel: part,
    cigarette: () => createCigarette(part(), [part()]),
  })
  afterAll(pool.dispose)
  const clothesOf = (guest: Partial<Guest>) =>
    pool.clothesOf({ ...gameWith({}).guests[0], wet: false, ...guest })

  it.each([0, 1])("is their pajamas, if they were in bed: look %i", (look) => {
    const inBed = clothesOf({ look, plan: "stay", doing: "sleeping" })
    const dressed = clothesOf({ look, plan: "stay", doing: undefined })
    expect(inBed).not.toBe(dressed)
    for (const plan of ["getOut", "outside", "goIn"] as const) {
      const out = { look, plan, doing: undefined }
      expect(clothesOf({ ...out, smokedOut: "inPajamas" })).toBe(inBed)
      expect(clothesOf({ ...out, smokedOut: "dressed" })).toBe(dressed)
    }
    // And later in the day they are dressed again.
    const later = { look, plan: "goOut", smokedOut: "inPajamas" } as const
    expect(clothesOf({ ...later, doing: undefined })).toBe(dressed)
  })

  it("is his suit, for who lies on the floor in it", () => {
    const [suit] = CONFIG.bob.looks
    const lies = { look: suit, plan: "leave", doing: "sleeping" } as const
    const dressed = clothesOf({ ...lies, doing: undefined })
    expect(clothesOf({ ...lies, id: BOB })).toBe(dressed)
    expect(clothesOf(lies)).not.toBe(dressed)
  })
})
