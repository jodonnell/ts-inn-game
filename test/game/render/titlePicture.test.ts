import { PointLight } from "three"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { createOpeningLights, lookAtSign } from "@/src/game/render/titlePicture"
import { OPENING } from "@/src/game/sim/config"
import { atNight, isDarkIn, openingInTown } from "@/src/game/sim/opening"
import type { Opening, WholeState } from "@/src/game/sim/state"
import { createInnScene, type InnScene } from "@/src/render/innScene"
import { viewFrom } from "@/src/render/view"
import { flatten } from "@/src/shared/render/camera"
import { toSpace } from "@/src/shared/render/space"
import { CONFIG } from "@/src/sim/config"
import { middleOf } from "@/src/shared/sim/places"
import { roomsInView } from "@/src/sim/doors"
import { innWorld } from "@/src/sim/rooms"
import { placeOf, roomAt } from "@/src/sim/world"
import { withAt, withTown } from "../sim/days"

/* How the picture goes out to the sign as it lights up, and the lights on the way. */

const { sign, switch: button } = innWorld.vacancy!
const own = roomAt(innWorld, middleOf(button))
const street = roomAt(innWorld, innWorld.wayOut!)
const { arrives, lights } = OPENING.title
const WINDOW = { width: 1920, height: 1080 }

const opened = (more: Partial<Opening>): WholeState => {
  const {
    power: _,
    noVacancy: __,
    ...state
  } = openingInTown(innWorld, {
    ...{ seed: 5, players: ["ann"] },
  })
  void [_, __]
  const { opening } = state.town!
  return withTown(
    { ...state, power: null, ahead: 0 },
    { opening: { ...opening!, since: 0, lit: { [own]: 0 }, ...more } },
  )
}
const title = (steps: number): WholeState => ({
  ...opened({ at: "title" }),
  ahead: steps,
})
const drawn = (state: WholeState, isCalm = false) =>
  atNight(innWorld, state, isCalm)

describe("the picture of the title", () => {
  const look = (steps: number, isCalm = false) =>
    lookAtSign(innWorld, drawn(title(steps), isCalm), 0, isCalm)
  const place = title(0).players[0].place
  const from = viewFrom(innWorld, place, WINDOW)
  const middle = (steps: number, isCalm = false) =>
    look(steps, isCalm)!.view(from).centre
  const there = flatten(toSpace(middleOf(sign)))
  const farAt = (steps: number) => {
    const { x, y } = middle(steps)
    return Math.hypot(x - there.x, y - there.y)
  }

  it("is where the player is until the sign is switched on", () => {
    const before = drawn(opened({ at: "lights" }))
    expect(lookAtSign(innWorld, before, 0, false)).toBeNull()
    expect(middle(0).x).toBeCloseTo(from.centre.x)
    expect(middle(0).y).toBeCloseTo(from.centre.y)
  })

  it("goes nearer to the sign all the time, until that is in the middle", () => {
    const all = Array.from({ length: 10 }, (_, i) => farAt((i * arrives) / 9))
    expect(all).toEqual(all.toSorted((one, other) => other - one))
    expect(farAt(arrives)).toBeLessThan(2)
    expect(middle(arrives + 50)).toEqual(middle(arrives))
  })

  it("sees the rooms on the way, and the street", () => {
    const { doors } = drawn(title(arrives / 2))
    const shown = roomsInView(
      ...([innWorld, doors, roomAt(innWorld, look(1)!.from)] as const),
    )
    expect(shown).toContain(own)
    expect(shown).toContain(street)
  })

  it("is at the sign at once with reduced motion", () => {
    expect(middle(0, true)).toEqual(middle(arrives, true))
  })

  it("is at the sign at once for who is in a room that isn't seen on the way", () => {
    const far = withAt(
      title(0),
      placeOf(innWorld.rooms, { room: "lean-to", marker: "entrance" }),
    )
    const at = lookAtSign(innWorld, drawn(far), 0, false, "ann")!
    expect(at.view(from).centre).toEqual(middle(arrives))
  })
})

describe("the sign", () => {
  const isLit = (steps: number, isCalm = false) =>
    !drawn(title(steps), isCalm).noVacancy

  it("lights up once the picture is there, and drops out at first", () => {
    expect(isLit(lights - 1)).toBe(false)
    const after = Array.from({ length: 30 }, (_, i) => isLit(lights + i))
    expect(after[0]).toBe(true)
    expect(after).toContain(false)
    expect(after.at(-1)).toBe(true)
  })

  it("only lights up with reduced motion", () => {
    for (let i = 0; i < 30; i += 1) expect(isLit(lights + i, true)).toBe(true)
  })
})

describe("the lights of the inn", () => {
  let inn: InnScene
  beforeAll(() => {
    inn = createInnScene(
      ...([innWorld, CONFIG, undefined, undefined, undefined] as const),
      ...([undefined, undefined, [createOpeningLights]] as const),
    )
  })
  afterAll(() => inn.dispose())
  /** How many lamps are on. */
  const lampsAt = (state: WholeState) => {
    const current = drawn(state)
    inn.show({ previous: current, current, alpha: 1 }, "ann")
    let on = 0
    inn.scene.traverseVisible((each) => {
      if (each instanceof PointLight && each.intensity > 0) on += 1
    })
    return on
  }

  it("are off in a room that nobody has come into since there is power", () => {
    const dark = opened({ at: "lights", lit: {} })
    const lit = opened({ at: "lights", since: -100, lit: { [own]: -100 } })
    expect(isDarkIn(innWorld, dark, own, false)).toBe(true)
    expect(lampsAt(dark)).toBe(0)
    expect(lampsAt(lit)).toBeGreaterThan(0)
  })

  it("shows the rooms that the picture looks from", () => {
    const current = drawn(title(arrives))
    const { from } = lookAtSign(innWorld, current, 0, false)!
    inn.show({ previous: current, current, alpha: 1 }, "ann", false, from)
    let isSeen = false
    inn.scene.traverseVisible(({ name }) => {
      if (name === "sign out front") isSeen = true
    })
    expect(isSeen).toBe(true)
  })
})
