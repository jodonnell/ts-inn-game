import { expect, it } from "vitest"
import { createInputQueue } from "@/src/shared/session/inputQueue"
import { inputOf, NO_INPUT, PLAIN_INPUT } from "@/src/shared/sim/input"
import {
  FIGHTING,
  fightingOf,
  type FightingInput,
  type FightInput,
} from "@/src/outside/combat/sim/yard/input"

const input = (change: Partial<FightingInput>): FightingInput => ({
  ...NO_INPUT,
  ...change,
})

it("knows what somebody does in a fight, and leaves out what is malformed", () => {
  const fightOf = (fight: unknown) =>
    fightingOf({ ann: { ...NO_INPUT, fight } }, "ann").fight
  const fight = { aim: 4095, way: 0, shoots: true, fires: true, rolls: true }
  expect(fightOf(fight)).toStrictEqual(fight)
  expect(
    fightOf({ ...fight, way: 0.5, rolls: 1, fires: 1, more: 1 }),
  ).toStrictEqual({
    ...{ aim: 4095, shoots: true },
  })
  expect(fightOf({ aim: 1, draws: 3, turns: -1 })).toStrictEqual({
    ...{ aim: 1, draws: 3, turns: -1 },
  })
  expect(fightOf({ aim: 1, draws: 4, turns: 0 })).toStrictEqual({ aim: 1 })
  for (const wrong of [null, 1, [], {}, { aim: 4096 }, { aim: -1 }])
    expect(fightOf(wrong)).toBeUndefined()
  expect(fightOf({ aim: "1" })).toBeUndefined()
  expect(fightOf({ aim: 0.5 })).toBeUndefined()
  expect(fightOf(Object.create(fight))).toBeUndefined()
  expect(fightingOf({ ann: { ...NO_INPUT, fight: 1 } }, "ann")).toStrictEqual(
    NO_INPUT,
  )
  expect(fightingOf({ ann: { ...NO_INPUT, moveX: 2, fight } }, "ann")).toBe(
    NO_INPUT,
  )
})

it("is of no matter where nobody fights", () => {
  const fights = input({ moveX: 1, fight: { aim: 1, way: 2, shoots: true } })
  expect(inputOf({ ann: fights }, "ann")).toStrictEqual(input({ moveX: 1 }))
  const still = input({ fight: { aim: 1, way: 2, shoots: true } })
  expect(PLAIN_INPUT.isWalking(still)).toBe(false)
  expect(FIGHTING.isWalking(still)).toBe(true)
})

it("goes on after a pull of the trigger, but never leaves out the next", () => {
  const pull = input({ fight: { aim: 1, shoots: true, fires: true } })
  const held = input({ fight: { aim: 1, shoots: true } })
  expect(FIGHTING.goesOn(pull, held)).toBe(true)
  expect(FIGHTING.goesOn(pull, pull)).toBe(false)
})

it("goes on wherever one aims, but not where something is pressed", () => {
  const { goesOn } = FIGHTING
  const fight = (more: object) => input({ fight: { aim: 1, ...more } })
  const [aims, other] = [fight({}), fight({ aim: 9 })]
  expect(goesOn(aims, other)).toBe(true)
  expect(goesOn(aims, { ...other, moveX: 1 })).toBe(false)
  for (const press of [
    ...["shoots", "fires", "rolls", "reloads", "starts"],
    ...["swaps", "binds"],
  ])
    expect(goesOn(aims, fight({ [press]: true }))).toBe(false)
  for (const draws of [{ draws: 2 }, { turns: -1 }])
    expect(goesOn(aims, fight(draws))).toBe(false)
  expect(goesOn(fight({ shoots: true }), fight({ shoots: true }))).toBe(true)
  expect(goesOn(aims, fight({ way: 4 }))).toBe(false)
})

it("shoots and walks on when it is late, but pulls the trigger, rolls and reloads only once", () => {
  const queue = createInputQueue(FIGHTING)
  const fight: FightInput = { aim: 7, way: 5, shoots: true }
  const pressed = {
    ...fight,
    fires: true,
    rolls: true,
    reloads: true,
    starts: true,
  } as const
  queue.add(input({ fight: pressed }), 0)
  queue.takeInput(null)
  expect(queue.takeInput(null)).toStrictEqual(input({ fight, isLate: true }))
  expect(queue.used()).toEqual({ input: 0, ahead: 1 })
})
