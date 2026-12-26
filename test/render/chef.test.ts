import { afterAll, describe, expect, it } from "vitest"
import type { Mesh } from "three"
import { deedOf } from "@/src/render/doing"
import { createInnScene } from "@/src/render/innScene"
import { createMoving } from "@/src/render/moving"
import { CONFIG } from "@/src/sim/config"
import { CHEF } from "@/src/sim/hiring"
import { isOnPass, kitchenPiece } from "@/src/sim/pass"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { isInside } from "@/src/sim/ways"
import { KITCHEN } from "../sim/breakfastTime"
import { idleChef, ordered, play } from "../sim/chefsMorning"
import { shownIn } from "../shared/render/looking"
import { newShapesIn, still } from "./still"

/* The chef, as he is drawn: see sim/chef.ts. */

const who = { kind: "chef", id: CHEF } as const
const deed = (state: GameState) => deedOf(world, state, who, CONFIG)
const { states } = play(ordered([["both", 7]]), 7)
/** The first state in which he is at this. */
const at = (id: string) =>
  states.find(
    ({ chef }) =>
      (chef?.here?.busy?.steps ?? 0) > 2 && chef!.here!.busy!.id.startsWith(id),
  )!
const seenIn = (state: GameState): GameState => ({
  ...state,
  players: [{ id: "ann", place: world.rooms[KITCHEN].markers.entrance }],
})

describe("what the chef is seen doing", () => {
  it("is chopping with a knife while he waits, on his board", () => {
    const { pose, job } = deed(at("chop"))
    expect(pose).toBe("chop")
    expect(isInside(job!, kitchenPiece(world, "board")!)).toBe(true)
  })

  it("is cooking, and carrying a tray in both hands", () => {
    expect(deed(at("cook")).pose).toBe("fry")
    expect(deed(at("ready")).holds).toBe("breakfastTray")
  })

  it("is sitting on his stool, with a cup only once he is done", () => {
    const over = idleChef()
    expect(over.chef!.here!.coffee).toBeGreaterThan(0)
    expect(deed(over)).toMatchObject({ pose: "onStool", cup: "holds" })
    // He looks at the cooker, and not away from who looks at him.
    const { x: from } = over.chef!.here!.place
    expect(deed(over).towards!.x).toBeGreaterThan(from)
    const waits = states.find(({ chef }) => chef?.here?.sits)!
    const { x, y } = over.chef!.here!.place
    const sitting = {
      ...waits,
      chef: { ...waits.chef!, here: { ...waits.chef!.here!, place: { x, y } } },
    }
    expect(deed(sitting).pose).toBe("onStool")
    expect(deed(sitting).cup).toBeUndefined()
  })

  it("is drawn as fast as he walks by the rules", () => {
    const { speedOf } = createMoving({ world }, CONFIG)
    const person = { id: CHEF, place: at("chop").chef!.here!.place }
    expect(speedOf(who, person, CONFIG.chef.speed - 2)).toBe(CONFIG.chef.speed)
  })
})

describe("the picture", () => {
  const inn = createInnScene(world)
  afterAll(() => inn.dispose())
  const chopping = seenIn(at("chop"))

  it("has him where he is, and nowhere before he comes, with nothing made anew", () => {
    inn.show(still({ ...chopping, chef: undefined }), "ann")
    expect(shownIn(inn.scene)).not.toContain(CHEF)
    const made = newShapesIn(inn.scene)
    inn.show(still(chopping), "ann")
    expect(shownIn(inn.scene)).toContain(CHEF)
    expect(made()).toEqual([])
  })

  it("has a cup in his hand over his coffee, and none at work", () => {
    const cupIn = (state: GameState) => {
      inn.show(still(seenIn(state)), "ann")
      const him = inn.scene.getObjectByName(CHEF)!
      return him.children.some(
        ({ name, visible }) => name.endsWith("cup") && visible,
      )
    }
    expect(cupIn(idleChef())).toBe(true)
    expect(cupIn(chopping)).toBe(false)
  })

  it("has a card on a tray that is ready, with the number of the room", () => {
    const ready = seenIn(
      states.find(({ trays }) =>
        Object.values(trays).some(
          (tray) => tray.for !== undefined && isOnPass(world, tray, CONFIG),
        ),
      )!,
    )
    const [[id, tray]] = Object.entries(ready.trays)
    const cardIn = (state: GameState) => {
      inn.show(still(state), "ann")
      const card = inn.scene.getObjectByName(`card of ${id}`) as
        Mesh | undefined
      return card?.visible ? card : undefined
    }
    const card = cardIn(ready)
    const shape = card?.geometry
    expect(card).toBeDefined()
    expect(card!.position.y).toBeGreaterThan(0)
    // Another room has another number.
    const guests = ready.guests.map((guest) =>
      guest.id === tray.for
        ? { ...guest, room: Object.keys(world.guestRooms).at(-1)! }
        : guest,
    )
    expect(cardIn({ ...ready, guests })!.geometry).not.toBe(shape)
    const { for: _, ...nobodys } = tray
    void _
    expect(cardIn({ ...ready, trays: { [id]: nobodys } })).toBeUndefined()
  })
})
