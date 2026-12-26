import { describe, expect, it } from "vitest"
import { deedOf } from "@/src/render/doing"
import { CERTIFICATE } from "@/src/render/certificate"
import { CONFIG } from "@/src/sim/config"
import { INSPECTOR, NEW_INSPECTOR } from "@/src/sim/inspector"
import { shownIn } from "../shared/render/looking"
import { builtInn, game } from "./shownInn"
import { still } from "./still"
import { quietInn as world } from "../quietInn"

const lobby = world.coffee!.beside
const player = world.desk
const inspector = { ...NEW_INSPECTOR, place: lobby }
const passed = { day: 0, at: 0, found: {}, fine: 0 }

describe("the health inspector in the inn", () => {
  it("is there while they are, and has the certificate hang once it is passed", () => {
    const { scene, show } = builtInn()
    show(still(game({ ann: player })), "ann")
    expect(shownIn(scene)).not.toContain(INSPECTOR)
    expect(shownIn(scene)).not.toContain(CERTIFICATE)
    show(still(game({ ann: player }, { inspector })), "ann")
    expect(shownIn(scene)).toContain(INSPECTOR)
    show(still(game({ ann: player }, { inspections: [passed] })), "ann")
    expect(shownIn(scene)).not.toContain(INSPECTOR)
    expect(shownIn(scene)).toContain(CERTIFICATE)
    const failed = { ...passed, fine: 50 }
    show(still(game({ ann: player }, { inspections: [passed, failed] })), "ann")
    expect(shownIn(scene)).not.toContain(CERTIFICATE)
  })

  it("is seen to look round, to talk, and to drink", () => {
    const deed = (changes: object) =>
      deedOf(
        ...([
          world,
          game({ ann: player }, { inspector: { ...inspector, ...changes } }),
        ] as const),
        ...([{ kind: "inspector", id: INSPECTOR }, CONFIG] as const),
      )
    expect(deed({}).pose).toBe("stand")
    expect(deed({ writes: 5 }).pose).not.toBe("stand")
    expect(deed({ stalled: { by: "chat", left: 5 } }).pose).toBe("talk")
    expect(deed({ stalled: { by: "coffee", left: 5 } }).cup).toBe("sips")
  })
})
