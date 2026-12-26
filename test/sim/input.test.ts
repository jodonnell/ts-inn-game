import { describe, expect, it } from "vitest"
import { inputOf, NO_INPUT, readInput, type PlayerInput } from "@/src/sim/input"

const input: PlayerInput = {
  moveX: -1,
  moveY: 1,
  interactPressed: true,
  interactHeld: false,
  choice: "yes",
}

describe("inputOf", () => {
  it("reads each player's own input", () => {
    const other = { ...input, moveX: 0, interactHeld: true, choice: null }
    const inputs = { ann: input, bob: other }
    expect(inputOf(inputs, "ann")).toEqual(input)
    expect(inputOf(inputs, "bob")).toEqual(other)
  })

  it("is no input for a player who sent none", () => {
    expect(NO_INPUT).toEqual({
      moveX: 0,
      moveY: 0,
      interactPressed: false,
      interactHeld: false,
      choice: null,
    })
    expect(inputOf({ bob: input }, "ann")).toEqual(NO_INPUT)
    expect(inputOf({}, "toString")).toEqual(NO_INPUT)
  })

  it.each([undefined, null, 1, "ann", [input], () => input])(
    "is no input when the inputs are %o",
    (inputs) => {
      expect(inputOf(inputs, "0")).toEqual(NO_INPUT)
    },
  )

  it.each([
    ["nothing", undefined],
    ["null", null],
    ["text", "up"],
    ["a list", [1, 0, true, true]],
    ["an empty record", {}],
    ["too far", { ...input, moveX: 2 }],
    ["part of a step", { ...input, moveY: 0.5 }],
    ["not a number", { ...input, moveY: NaN }],
    ["a direction as text", { ...input, moveX: "1" }],
    ["a press as a number", { ...input, interactPressed: 1 }],
    ["a hold as text", { ...input, interactHeld: "false" }],
    ["no word on a choice", { ...input, choice: undefined }],
    ["a choice by number", { ...input, choice: 0 }],
    ["a list of choices", { ...input, choice: ["yes"] }],
    ["inherited fields", Object.create(input)],
    ["an inherited field", Object.assign(Object.create(input), { moveX: 1 })],
  ])("is no input at all when a player sends %s", (_, sent) => {
    expect(inputOf({ ann: sent }, "ann")).toEqual(NO_INPUT)
  })

  it("is no input when a player's input is inherited", () => {
    expect(inputOf(Object.create({ ann: input }), "ann")).toEqual(NO_INPUT)
  })

  it("knows an input that stands in for a late one", () => {
    const late = { ...input, isLate: true }
    expect(inputOf({ ann: late }, "ann")).toStrictEqual(late)
    const not = { ...input, isLate: "yes" }
    expect(inputOf({ ann: not }, "ann")).toStrictEqual(input)
  })

  it("knows an input of someone who runs", () => {
    const runs = { ...input, runs: true }
    expect(inputOf({ ann: runs }, "ann")).toStrictEqual(runs)
    const not = { ...input, runs: "yes" }
    expect(inputOf({ ann: not }, "ann")).toStrictEqual(input)
  })

  it("knows an input that cheats", () => {
    const cheats = { ...input, cheats: true }
    expect(inputOf({ ann: cheats }, "ann")).toStrictEqual(cheats)
    const not = { ...input, cheats: 1000 }
    expect(inputOf({ ann: not }, "ann")).toStrictEqual(input)
  })

  it.each(["briefly", "forGood"])("knows a player who is away %s", (away) => {
    expect(inputOf({ ann: { ...input, away } }, "ann")).toStrictEqual({
      ...{ ...input, away },
    })
    expect(inputOf({ ann: { ...input, away: "no" } }, "ann")).toStrictEqual(
      input,
    )
  })

  it("knows what somebody does in a fight, and leaves out what is malformed", () => {
    const fightOf = (fight: unknown) =>
      inputOf({ ann: { ...input, fight } }, "ann").fight
    const fight = { aim: 4095, way: 0, shoots: true, rolls: true }
    expect(fightOf(fight)).toStrictEqual(fight)
    expect(fightOf({ ...fight, way: 0.5, rolls: 1, more: 1 })).toStrictEqual({
      ...{ aim: 4095, shoots: true },
    })
    for (const wrong of [null, 1, [], {}, { aim: 4096 }, { aim: -1 }])
      expect(fightOf(wrong)).toBeUndefined()
    expect(fightOf({ aim: "1" })).toBeUndefined()
    expect(fightOf({ aim: 0.5 })).toBeUndefined()
    expect(fightOf(Object.create(fight))).toBeUndefined()
    expect(inputOf({ ann: { ...input, fight: 1 } }, "ann")).toStrictEqual(input)
  })

  it("keeps only the fields it knows, as plain data", () => {
    const read = inputOf({ ann: { ...input, moveX: -0, cash: 9 } }, "ann")
    expect(read).toStrictEqual({ ...input, moveX: 0 })
  })
})

it("tells an input of nothing from one that is malformed", () => {
  expect(readInput({ ...NO_INPUT, cash: 9 })).toStrictEqual(NO_INPUT)
  expect(readInput({ ...input, moveX: 2 })).toBeNull()
  expect(readInput(undefined)).toBeNull()
})
