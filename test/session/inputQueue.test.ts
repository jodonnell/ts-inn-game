import { beforeEach, describe, expect, it } from "vitest"
import { createInputQueue, type InputQueue } from "@/src/session/inputQueue"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type PlayerInput } from "@/src/sim/input"
import { randomBelow, seedRandom } from "@/src/sim/random"

const input = (change: Partial<PlayerInput>): PlayerInput => ({
  ...NO_INPUT,
  ...change,
})
const right = input({ moveX: 1 })
const left = input({ moveX: -1 })
const press = input({ interactPressed: true, interactHeld: true })
const hold = input({ interactHeld: true })
const pick = input({ choice: "seeWhatICanDo" })

let queue: InputQueue
beforeEach(() => {
  queue = createInputQueue()
})

const add = (...inputs: PlayerInput[]) => inputs.forEach(queue.add)
const take = (steps: number) =>
  Array.from({ length: steps }, () => queue.takeInput(null))

it("gives one input for each step, in order", () => {
  expect(take(1)).toEqual([NO_INPUT])
  add(right, press, pick)
  expect(take(3)).toEqual([right, press, pick])
})

describe("with nothing waiting", () => {
  it("goes on as they were for a moment, with no new press or choice", () => {
    const all = input({ ...press, moveY: -1, choice: "noRoomTonight" })
    add(all)
    const late = input({ ...hold, moveY: -1, isLate: true })
    expect(take(6)).toEqual([all, late, late, late, late, late])
  })

  it("then has them stand still", () => {
    add(right)
    expect(take(8).slice(6)).toEqual([NO_INPUT, NO_INPUT])
  })

  it("has them hold E for a second, so a stall doesn't end a hold", () => {
    add(input({ ...hold, moveX: 1 }))
    const late = input({ ...hold, isLate: true })
    expect(take(22).slice(6)).toEqual([
      ...Array<PlayerInput>(15).fill(late),
      NO_INPUT,
    ])
    add(press)
    take(11)
    add(hold, NO_INPUT)
    expect(take(2)).toEqual([hold, NO_INPUT])
  })

  it("has them stand still at once when all is let go", () => {
    add(right, press, right)
    take(1)
    queue.release()
    expect(take(2)).toEqual([NO_INPUT, NO_INPUT])
  })
})

describe("with too many waiting", () => {
  it("catches up at once by walking less", () => {
    add(...Array<PlayerInput>(40).fill(right), left)
    expect(take(3)).toEqual([right, right, left])
  })

  it("drops no press, choice or letting go", () => {
    const many = Array<PlayerInput>(10).fill(NO_INPUT)
    add(...many, press, hold, ...many, press, ...many, pick, ...many, left)
    const taken = take(20)
    expect(taken.filter(({ interactPressed }) => interactPressed)).toHaveLength(
      2,
    )
    expect(taken.filter(({ choice }) => choice)).toEqual([pick])
    const second = taken.findLastIndex((each) => each === press)
    expect(taken[second - 1]).toEqual(NO_INPUT)
    expect(taken).toContain(left)
    expect(taken.indexOf(left)).toBeLessThan(10)
  })

  it("catches up while E is held too, so letting go shows soon", () => {
    add(press)
    // Window 1 stands still for 12 steps at a time, and then runs 5 at once.
    for (let i = 0; i < 8; i += 1) {
      add(...Array<PlayerInput>(12).fill(hold))
      take(5)
    }
    add(NO_INPUT)
    expect(take(4)).toContainEqual(NO_INPUT)
  })

  it("keeps a hold a hold, and a tap a tap", () => {
    const heldFor = (steps: number) => {
      queue = createInputQueue()
      add(press, ...Array<PlayerInput>(steps).fill(hold))
      add(...Array<PlayerInput>(20).fill(NO_INPUT))
      return take(30).filter(({ interactHeld }) => interactHeld).length - 1
    }
    expect([0, 1, 4].map(heldFor)).toEqual([0, 1, 4])
    expect(heldFor(CONFIG.tapSteps)).toBe(CONFIG.tapSteps)
    expect(heldFor(60)).toBeGreaterThanOrEqual(CONFIG.tapSteps)
    expect(heldFor(60)).toBeLessThan(15)
  })

  it("keeps the start of a hold that follows another within a step", () => {
    const holding = Array<PlayerInput>(20).fill(hold)
    add(press, ...holding, press, ...holding, NO_INPUT)
    const taken = take(40)
    const second = taken.findLastIndex((each) => each === press)
    const rest = taken.slice(second + 1, second + 1 + CONFIG.tapSteps)
    expect(rest).toEqual(Array(CONFIG.tapSteps).fill(hold))
  })

  it("leaves a few alone, as they come in bunches on a slow computer", () => {
    for (let i = 0; i < 20; i += 1) {
      add(right, right, right, right, right)
      expect(take(5)).toEqual(Array(5).fill(right))
    }
  })

  it("skips one if one is always left over, to answer sooner", () => {
    add(right)
    const stepsUntil = (wanted: PlayerInput) => {
      add(wanted)
      for (let steps = 1; ; steps += 1) {
        if (take(1)[0] === wanted) return steps
        add(right)
      }
    }
    expect(stepsUntil(left)).toBe(2)
    for (let i = 0; i < 20; i += 1) {
      add(right)
      take(1)
    }
    expect(stepsUntil(left)).toBe(1)
  })
})

it("keeps only the last ten seconds of someone who sends far too many", () => {
  add(...Array<PlayerInput>(100_000).fill(press), pick)
  const taken = take(300)
  expect(taken.filter((each) => each === press)).toHaveLength(199)
  expect(taken).toContain(pick)
})

it("gives each press and choice once, whatever the timing", () => {
  let random = seedRandom(3)
  const below = (limit: number) => {
    const next = randomBelow(random, limit)
    random = next.random
    return next.value
  }
  for (let game = 0; game < 50; game += 1) {
    queue = createInputQueue()
    const sent: PlayerInput[] = []
    const taken: PlayerInput[] = []
    let isHeld = false
    for (let i = 0; i < 300; i += 1) {
      for (let each = below(3); each > 0; each -= 1) {
        const wasHeld = isHeld
        if (below(6) === 0) isHeld = !isHeld
        const next = input({
          moveX: 1,
          interactPressed: isHeld && !wasHeld,
          interactHeld: isHeld,
          choice: below(20) === 0 ? `choice ${i}.${each}` : null,
        })
        sent.push(next)
        queue.add(next)
      }
      taken.push(...take(below(3)))
    }
    taken.push(...take(1000))
    const count = (inputs: PlayerInput[]) => ({
      presses: inputs.filter((each) => each.interactPressed).length,
      choices: inputs.flatMap(({ choice }) => choice ?? []),
    })
    expect(count(taken)).toEqual(count(sent))
    // Between two presses they always let go, or the first might never tap.
    taken.forEach((each, index) => {
      if (each.interactPressed && index > 0) {
        expect(taken[index - 1].interactHeld).toBe(false)
      }
    })
  }
})
