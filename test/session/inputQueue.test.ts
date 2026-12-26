import { beforeEach, describe, expect, it } from "vitest"
import {
  createInputQueue,
  goesOn,
  type InputQueue,
} from "@/src/session/inputQueue"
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
const pick = input({ choice: "weHaveRoom" })

let queue: InputQueue
beforeEach(() => {
  queue = createInputQueue()
})

const add = (...inputs: PlayerInput[]) => inputs.forEach(queue.add)
const take = (steps: number) =>
  Array.from({ length: steps }, () => queue.takeInput(null))

it("skips no press of a fight, but what goes on as before, wherever one aims", () => {
  const fight = (more: object) => input({ fight: { aim: 1, ...more } })
  const [aims, other] = [fight({}), fight({ aim: 9 })]
  expect(goesOn(aims, other)).toBe(true)
  for (const press of [
    ...["shoots", "rolls", "reloads", "starts"],
    ...["swaps", "takes", "binds"],
  ])
    expect(goesOn(aims, fight({ [press]: true }))).toBe(false)
  expect(goesOn(fight({ shoots: true }), fight({ shoots: true }))).toBe(true)
  expect(goesOn(aims, fight({ way: 4 }))).toBe(false)
})

it("gives one input for each step, in order", () => {
  expect(take(1)).toEqual([NO_INPUT])
  add(right, press, pick)
  expect(take(3)).toEqual([right, press, pick])
})

describe("with nothing waiting", () => {
  it("shoots and walks on in a fight, but rolls and reloads only once", () => {
    const fight = { aim: 7, way: 5, shoots: true } as const
    add(
      input({ fight: { ...fight, rolls: true, reloads: true, starts: true } }),
    )
    const [, late] = take(2)
    expect(late).toStrictEqual(input({ fight, isLate: true }))
    expect(queue.used()).toEqual({ input: 0, ahead: 1 })
  })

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

describe("says which inputs it has used", () => {
  /** Adds an input with each of these numbers. */
  const send = (from: number, ...inputs: PlayerInput[]) =>
    inputs.forEach((each, index) => queue.add(each, from + index))

  it("by the number of the last one", () => {
    expect(queue.used()).toEqual({ input: 0, ahead: 0 })
    send(1, right, press, hold)
    take(2)
    expect(queue.used()).toEqual({ input: 2, ahead: 0 })
  })

  it("counting those it skips, and those it forgets", () => {
    send(1, ...Array<PlayerInput>(40).fill(right), left)
    take(2)
    expect(queue.used()).toEqual({ input: 40, ahead: 0 })
    queue.release()
    expect(queue.used()).toEqual({ input: 0, ahead: 0 })
  })

  it("and how many it walked ahead of", () => {
    send(1, right)
    const ahead = Array.from({ length: 8 }, () => {
      take(1)
      return queue.used().ahead
    })
    expect(ahead).toEqual([0, 1, 2, 3, 4, 5, 5, 5])
    expect(queue.used().input).toBe(1)
  })

  it("but not while they stand, or it isn't clear if E taps or holds", () => {
    for (const each of [NO_INPUT, hold, input({ ...press, moveX: 1 })]) {
      send(1, each)
      take(3)
      expect(queue.used()).toEqual({ input: 1, ahead: 0 })
    }
  })
})

describe("after walking ahead of late inputs", () => {
  it("runs on if they ran, but doesn't take a walk for that", () => {
    const run = input({ moveX: 1, runs: true })
    add(run)
    expect(take(2)[1]).toEqual({ ...run, isLate: true })
    queue.add(right, 2)
    expect(take(1)).toEqual([right])
    expect(queue.used()).toEqual({ input: 2, ahead: 0 })
  })

  it("doesn't walk them again when they come", () => {
    add(right)
    expect(take(3)[2]).toEqual({ ...right, isLate: true })
    queue.add(right, 2)
    queue.add(right, 3)
    queue.add(right, 4)
    expect(take(1)).toEqual([right])
    expect(queue.used()).toEqual({ input: 4, ahead: 0 })
  })

  it("goes on ahead if too few have come", () => {
    add(right)
    take(3)
    queue.add(right, 2)
    expect(take(1)).toEqual([{ ...right, isLate: true }])
    expect(queue.used()).toEqual({ input: 2, ahead: 2 })
    expect(take(5).at(-1)).toEqual(NO_INPUT)
  })

  it("never stands still while one comes for each step, however late", () => {
    add(right)
    take(4)
    for (let number = 2; number < 30; number += 1) {
      queue.add(right, number)
      expect(take(1)).toEqual([{ ...right, isLate: true }])
      expect(queue.used()).toEqual({ input: number, ahead: 3 })
    }
  })

  it("does all of what comes, if they did something else", () => {
    for (const other of [left, NO_INPUT, input({ ...press, moveX: 1 })]) {
      queue.release()
      add(right)
      take(3)
      queue.add(other, 2)
      queue.add(right, 3)
      expect(take(1)).toEqual([other])
      expect(queue.used()).toEqual({ input: 2, ahead: 0 })
      expect(take(1)).toEqual([right])
    }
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
    add(NO_INPUT)
    const stepsUntil = (wanted: PlayerInput) => {
      add(wanted)
      for (let steps = 1; ; steps += 1) {
        if (take(1)[0] === wanted) return steps
        add(NO_INPUT)
      }
    }
    expect(stepsUntil(press)).toBe(2)
    for (let i = 0; i < 20; i += 1) {
      add(NO_INPUT)
      take(1)
    }
    expect(stepsUntil(press)).toBe(1)
  })

  it("but skips no walking for that, which would be seen", () => {
    const walking = Array.from({ length: 40 }, () => input({ moveX: 1 }))
    add(left, ...walking.slice(0, 1))
    const taken = walking.slice(1).flatMap((each) => {
      add(each)
      return take(1)
    })
    taken.slice(1).forEach((each, i) => expect(each).toBe(walking[i]))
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
        queue.add(next, sent.length)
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

it("gives each cheat once, however late it is and however many wait", () => {
  const cheat = input({ moveX: 1, cheats: true })
  add(cheat)
  expect(take(3).filter(({ cheats }) => cheats)).toHaveLength(1)
  queue = createInputQueue()
  add(right, ...Array<PlayerInput>(20).fill(cheat), right)
  expect(take(30).filter(({ cheats }) => cheats)).toHaveLength(20)
})
