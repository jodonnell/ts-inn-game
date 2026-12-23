import { afterAll, describe, expect, it } from "vitest"
import {
  Box3,
  Mesh,
  Vector3,
  type BufferGeometry,
  type SkinnedMesh,
} from "three"
import { deedOf } from "@/src/render/doing"
import { JOINTS } from "@/src/render/figures"
import { createInnScene } from "@/src/render/innScene"
import { BODY, FACE, onFace } from "@/src/render/stance"
import { isRising } from "@/src/sim/beds"
import { CONFIG } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Guest } from "@/src/sim/state"
import { MACHINE, wanting } from "../sim/coffeeTime"
import { EAGER, guestIn, NEVER, untilSo } from "../sim/downstairs"
import { HOUR } from "../sim/saturday"
import { shownIn } from "./looking"

/*
 * Guests who fetch a cup of coffee and drink it, as they are drawn.
 */

const inn = createInnScene(world)
afterAll(() => inn.dispose())
const start = wanting(true, { players: { ann: world.desk } })
const { id } = guestIn(start)
const [cup, phone] = [`${id}: cup`, `${id}: phone`]

const figure = () => inn.scene.getObjectByName(id) as SkinnedMesh
const jointAt = (name: (typeof JOINTS)[number], y = 0, z = 0) =>
  figure().skeleton.bones[JOINTS.indexOf(name)].localToWorld(
    new Vector3(0, y, z),
  )
const [, MOUTH, AHEAD] = onFace(0, FACE.mouth.up)
const mouth = () => jointAt("head", MOUTH - BODY.neck, AHEAD)
const cupBox = () =>
  new Box3().setFromObject(inn.scene.getObjectByName(cup)!, true)
const show = (previous: GameState, current: GameState, isCalm = false) => {
  inn.show({ previous, current, alpha: 0 }, "ann", isCalm)
  inn.scene.updateMatrixWorld(true)
}
const forget = () => {
  const state = { ...start, guests: [] }
  show(state, state)
}
const planIs = (plan: Guest["plan"]) => (state: GameState) =>
  guestIn(state).plan === plan
const hasCup = (state: GameState) => guestIn(state).cup !== undefined
const deedIn = (state: GameState) =>
  deedOf(world, state, { kind: "guest", id }, CONFIG)

/** How a guest is drawn, and how far their cup is off their hand and their mouth. */
type Seen = Readonly<{
  guest: Guest
  names: readonly string[]
  held?: number
  up?: number
  /** How high it is. */
  over?: number
}>

describe.each(world.seats.map((seat) => [seat.id, seat] as const))(
  "a cup of coffee drunk in %s",
  (_, seat) => {
    const only = { ...world, seats: [seat] }
    const until = (state: GameState, plan: Guest["plan"]) =>
      untilSo(state, planIs(plan), NEVER, ...([HOUR * 6, only] as const))
    const down = until(start, "goUp")
    const states = [...down, ...until(down.at(-1)!, "stay").slice(1)]
    /** Shows it all, and says how it is wherever they are in sight. */
    const play = (isCalm = false): Seen[] => {
      forget()
      return states.slice(1).flatMap((state, i) => {
        show(states[i], state, isCalm)
        const names = shownIn(inn.scene).filter((n) => n.startsWith(id))
        if (!names.includes(id)) return []
        const guest = guestIn(state)
        if (!names.includes(cup)) return [{ guest, names }]
        const box = cupBox()
        const held = box.distanceToPoint(
          jointAt("rightForearm", -BODY.arm.lower),
        )
        const up = box.getCenter(new Vector3()).distanceTo(mouth())
        const over = box.min.y
        return [{ guest, names, held, up, over }]
      })
    }
    const seen = play()

    it("is in their hand from the machine until it is empty, and then gone", () => {
      for (const { guest, names } of seen)
        expect(names.includes(cup), guest.plan).toBe(guest.cup !== undefined)
      const plans = seen.flatMap(({ guest, held }) =>
        held === undefined ? [] : [guest.plan],
      )
      expect(new Set(plans)).toEqual(new Set(["atMachine", "goSit", "sit"]))
      for (const { held, over } of seen) {
        if (held === undefined) continue
        expect(held).toBeLessThan(0.05)
        expect(over).toBeGreaterThan(0.4)
      }
    })

    it("goes to their mouth now and then, and down again, once they sit", () => {
      const sips = seen
        .filter(({ guest }) => guest.plan === "sit")
        .flatMap(({ up }) => (up === undefined ? [] : [up < 0.15]))
      const times = sips.filter((isUp, i) => isUp && !sips[i - 1]).length
      expect(times).toBeGreaterThanOrEqual(2)
      expect(sips.filter((isUp) => isUp).length).toBeLessThan(sips.length / 2)
      for (const { guest, up } of seen)
        if (guest.plan === "goSit") expect(up).toBeGreaterThan(0.15)
    })

    it("leaves no hand for their phone", () => {
      for (const { guest, names } of seen)
        if (guest.cup !== undefined) expect(names).not.toContain(phone)
    })

    it("is held still with reduced motion", () => {
      const heights = play(true).flatMap(({ guest, over }) =>
        guest.plan === "sit" && over !== undefined ? [over] : [],
      )
      expect(heights.length).toBeGreaterThan(20)
      const last = heights.slice(20)
      expect(Math.max(...last) - Math.min(...last)).toBeLessThan(0.01)
    })
  },
)

describe("someone at the coffee machine", () => {
  const machine = world.rooms.lobby.fixtures.find(({ id }) => id === MACHINE)!
  const isTurnedToIt = ({ towards }: ReturnType<typeof deedOf>) =>
    towards !== null &&
    towards.x >= machine.x &&
    towards.x <= machine.x + machine.width &&
    towards.y >= machine.y &&
    towards.y <= machine.y + machine.height
  it("holds their cup to it", () => {
    const all = untilSo(start, planIs("goSit"), NEVER)
    const there = all.filter(planIs("atMachine"))
    for (const state of there.slice(1)) {
      expect(deedIn(state).pose).toBe("fillCup")
      expect(isTurnedToIt(deedIn(state))).toBe(true)
    }
    expect(there.length).toBeGreaterThan(20)
  })
  it("is cross with it, arms crossed and with no cup, if it is empty", () => {
    const empty = wanting(false, { players: { ann: world.desk } })
    const all = untilSo(empty, planIs("goSit"), NEVER)
    const there = all.filter(planIs("atMachine")).slice(1)
    for (const state of there) {
      expect(deedIn(state).pose).toBe("cross")
      expect(isTurnedToIt(deedIn(state))).toBe(true)
    }
    forget()
    show(there[0], there[1])
    expect(shownIn(inn.scene)).not.toContain(cup)
  })
})

describe("the hand that holds it", () => {
  const PICTURES = 3
  const shift = { from: 10 * HOUR, until: 17 * HOUR }
  const works = { purpose: "work", worksHere: true, shift } as const
  /** How far their right hand moves from one picture to the next, off their body. */
  const movesIn = (states: readonly GameState[]) => {
    forget()
    const hands = states.slice(1).flatMap((state, i) =>
      Array.from({ length: PICTURES }, (_, picture) => {
        const alpha = picture / PICTURES
        inn.show({ previous: states[i], current: state, alpha }, "ann")
        inn.scene.updateMatrixWorld(true)
        const hand = jointAt("rightForearm", -BODY.arm.lower)
        return { at: figure().worldToLocal(hand).clone(), state }
      }),
    )
    return hands.slice(1).map(({ at, state }, i) => {
      return { at, far: at.distanceTo(hands[i].at), state }
    })
  }
  type Moves = ReturnType<typeof movesIn>
  const most = (moves: Moves) => Math.max(...moves.map(({ far }) => far))
  /** Those of who gets up from their seat, and begins to walk. */
  const gettingUp = (moves: Moves) => {
    const isGettingUp = ({ state }: Moves[number]) => {
      const { plan, doing } = guestIn(state)
      return plan === "goUp" && isRising(doing)
    }
    const last = moves.findLastIndex(isGettingUp)
    return moves.filter(
      (move, i) => isGettingUp(move) || (i > last && i <= last + 5 * PICTURES),
    )
  }

  const seats = world.seats.filter(({ id }) => id.endsWith("1"))
  const armchair = seats.find(({ kind }) => kind !== "games")!
  it.each([
    ...seats.map((seat) => [`drinks in ${seat.id}`, seat, {}] as const),
    ["works", armchair, works] as const,
  ])("never jumps, for who %s", (_, seat, change) => {
    const only = { ...world, seats: [seat] }
    const from = (
      state: GameState,
      isSo: (state: GameState) => boolean,
      config = NEVER,
    ) => untilSo(state, isSo, config, ...([HOUR * 9, only] as const))
    /** And what comes right after. */
    const andOn = (states: readonly GameState[]) => {
      const last = states.at(-1)!
      const isLater = ({ step }: GameState) => step > last.step + 60
      return [...states, ...from(last, isLater).slice(1)]
    }
    const begin = (more: Partial<Guest>) =>
      wanting(true, {
        players: { ann: world.desk },
        change: { ...change, ...more },
      })
    const gets = from(begin({}), hasCup)
    const drinks = from(gets.at(-1)!, (state) => !hasCup(state))
    const moves = movesIn(andOn(drinks))
    // Well after they have sat down, and before they are done
    const sat = drinks.find(planIs("sit"))!.step + 100
    const done = drinks.at(-1)!.step
    const drinking = moves.filter(
      ({ state: { step } }) => step > sat && step < done - 40,
    )
    const sips = most(drinking)
    const way = Math.max(
      ...drinking.map(({ at }) => at.distanceTo(drinking[0].at)),
    )
    expect(way).toBeGreaterThan(0.15)
    // It takes a good many pictures to their mouth.
    expect(sips).toBeLessThan(way / 8)
    const others = moves.filter(({ state }) => !planIs("goUp")(state))
    expect(others.some(({ state }) => hasCup(state))).toBe(true)
    // As much as a sip can be off by the time of its pictures
    expect(most(others)).toBeLessThan(1.1 * sips)
    const rises = gettingUp(moves)
    if (change === works) return
    // As those get up who had none
    const sober = from(begin({ craving: undefined }), planIs("goUp"), EAGER)
    const risen = movesIn(andOn(sober.slice(-100)))
    const usual = most(gettingUp(risen))
    expect(most(rises)).toBeLessThan(1.1 * Math.max(usual, sips))
    // No more than an arm swings as they walk on
    const walks = risen.filter(
      ({ state }) => planIs("goUp")(state) && !isRising(guestIn(state).doing),
    )
    expect(usual).toBeLessThan(1.1 * most(walks.slice(5 * PICTURES)))
  })
})

it("is held by who works on their laptop, and typed beside", () => {
  const shift = { from: 10 * HOUR, until: 17 * HOUR }
  const change = { purpose: "work", worksHere: true, shift } as const
  const works = wanting(true, { players: { ann: world.desk }, change })
  const sat = untilSo(works, planIs("sit"), NEVER).at(-1)!
  const sits = untilSo(sat, ({ step }) => step > sat.step + 120, NEVER)
  forget()
  const heights = sits.slice(1).map((state, i) => {
    show(sits[i], state)
    return jointAt("leftForearm", -BODY.arm.lower).y
  })
  const names = shownIn(inn.scene)
  expect(names).toContain(cup)
  expect(names).toContain(`${id}: laptop, open`)
  const late = heights.slice(60)
  expect(Math.max(...late) - Math.min(...late)).toBeGreaterThan(0.003)
  const [screen, held] = [
    new Box3().setFromObject(
      inn.scene.getObjectByName(`${id}: laptop, open`)!,
      true,
    ),
    cupBox(),
  ]
  expect(held.intersectsBox(screen)).toBe(false)
})

it("needs no shape that wasn't there as the inn was built", () => {
  const fresh = createInnScene(world)
  const shapes = () => {
    const found = new Set<BufferGeometry>()
    fresh.scene.traverse((object) => {
      if (object instanceof Mesh) found.add(object.geometry as BufferGeometry)
    })
    return found
  }
  const before = shapes()
  const [state] = untilSo(start, planIs("goSit"), NEVER).slice(-1)
  fresh.show({ previous: state, current: state, alpha: 0 }, "ann")
  expect(shownIn(fresh.scene)).toContain(cup)
  expect([...shapes()].filter((shape) => !before.has(shape))).toHaveLength(0)
  fresh.dispose()
})
