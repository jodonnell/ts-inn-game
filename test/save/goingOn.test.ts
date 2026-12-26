import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import { litterIn } from "@/src/sim/litter"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { roomAt } from "@/src/sim/world"
import { withCups } from "../sim/coffeeTime"
import { frozenTick } from "../sim/frozen"
import type { Story } from "../sim/play"
import { emptyInn } from "../sim/sallysDay"
import { hears, planIs, playAlone, playTogether, type Moment } from "./stories"

/** The same game after it was saved and loaded. */
const reloaded = (state: GameState): GameState => {
  const read = readSave(writeSave(state))
  if (!read.ok) throw new Error(`It can't be loaded: ${read.problem}`)
  return read.state
}

const isCleaning: Moment = ({ mud }) => mud.some(({ work }) => work > 5)
const areApart: Moment = ({ players }) =>
  new Set(players.map(({ place }) => roomAt(innWorld, place))).size ===
  players.length
const hasKey: Moment = ({ keys }) =>
  Object.values(keys).some((who) => who !== "rack" && who.kind === "player")
const isAtBed: Moment = ({ fixtures }) => fixtures["bed-1"].work > 5

const MOMENTS: Record<string, Moment> = {
  "as it begins": () => true,
  "in the middle of a conversation": hears("needsRoom"),
  "with a key in somebody's hand": hasKey,
  "as the guest walks to their room": planIs("walk"),
  "as they look around in it": ({ guests }) => guests[0].looked > 10,
  "in the middle of their complaint": hears("complaint"),
  "in the middle of cleaning": isCleaning,
  "in the middle of making the bed": isAtBed,
}
const APART: typeof MOMENTS = {
  "as one talks and the other works in another room": (state) =>
    areApart(state) && hears("waitsForKey")(state) && isAtBed(state),
  "with one thing picked up": ({ litter }) =>
    Object.values(litter).some(({ kind }) => kind === "carried"),
  "with the pillow in somebody's hands": ({ litter }) =>
    litter["pillow-1"].kind === "carried",
  "with the pillow put down outside its room": (state) =>
    state.litter["pillow-1"].kind === "floor" &&
    !litterIn(innWorld, state, "room-1").some(({ id }) => id === "pillow-1"),
  "as a friend is away, with a key in their hand": (state) =>
    hasKey(state) && state.players[1].away === true,
}

/** It goes on the same, step for step, to the end of the story. */
const expectToGoOn = (story: Story, isIt: Moment) => {
  const state = story.history.find(isIt)
  if (!state) throw new Error("It never came to that")
  const states = story.goOnFrom(reloaded(state))
  expect(states).toHaveLength(story.history.length - state.step)
  // One by one, as it takes long to describe how two whole stories differ.
  states.forEach((each, index) =>
    expect(each).toStrictEqual(story.history[state.step + index]),
  )
}

describe("a game loaded again goes on as if it never stopped", () => {
  const alone = playAlone()
  it.each(Object.entries(MOMENTS))("alone, %s", (_, isIt) =>
    expectToGoOn(alone, isIt),
  )

  const together = playTogether()
  it.each(Object.entries({ ...MOMENTS, ...APART }))("together, %s", (_, isIt) =>
    expectToGoOn(together, isIt),
  )

  it("in the opening scene, with one of two who would skip it", () => {
    const skip = { ...NO_INPUT, interactPressed: true }
    const play = (from: GameState, inputs: Inputs, steps: number) => {
      let state = from
      for (let i = 0; i < steps; i += 1)
        state = frozenTick(innWorld, state, inputs)
      return state
    }
    const scene = createGame(innWorld, {
      ...{ seed: 1, players: ["ann", "bob"], scene: true },
    })
    const asked = play(play(scene, {}, 60), { ann: skip }, 1)
    expect(asked).toMatchObject({
      playFrom: null,
      players: [{ skips: true }, {}],
    })
    const ends = [asked, reloaded(asked)].map((state) => {
      const begun = play(state, { bob: skip }, 1)
      expect(begun.playFrom).toBe(62)
      const bySelf = play(state, {}, 30 * CONFIG.stepsPerSecond)
      expect(bySelf.playFrom).toBeGreaterThan(62)
      return [begun, bySelf]
    })
    expect(ends[1]).toStrictEqual(ends[0])
  })
})

describe("Sally at the coffee machine goes on as if the game never stopped", () => {
  const { firstDay, extras } = CONFIG.maid
  const day = firstDay + 1
  const { machine, beside } = innWorld.coffee!
  /** Somebody makes coffee, or there is some, as Sally comes to the machine. */
  const play = (isEmpty: boolean) => {
    const inn = emptyInn(day, 12 * 60)
    const noon = day * 24 * 60 + 12 * 60
    const state: GameState = {
      ...withCups(inn, isEmpty ? 0 : 2),
      extras: { ...inn.extras, coffeeBreaks: [day] },
      players: [{ ...inn.players[0], place: beside }],
      maid: {
        ...{ ...inn.maid, day },
        shift: { from: noon - 60, until: noon + 300 },
        here: { place: beside },
      },
    }
    const inputs = ({ step }: GameState): Inputs => {
      const interactPressed = step === state.step
      const input = { ...NO_INPUT, interactPressed, interactHeld: true }
      return isEmpty ? { ann: input } : {}
    }
    return (from = state, steps = 200) => {
      const states = [from]
      for (let i = 0; i < steps; i += 1)
        states.push(tick(innWorld, states[i], inputs(states[i])))
      return states
    }
  }

  it.each([
    ["in the middle of a cup", false, extras.coffeeBreaks.drinkSteps],
    ["as she waits for somebody to make some", true, 40],
  ])("%s", (_, isEmpty, steps) => {
    const goOn = play(isEmpty)
    const states = goOn()
    const from = states.findIndex(
      ({ maid }) =>
        maid.here?.busy?.id === machine &&
        maid.here.busy.steps === Math.floor(steps / 2),
    )
    expect(from).toBeGreaterThan(0)
    expect(states[from].maid.here?.coffee?.had).toBe(isEmpty ? undefined : true)
    const loaded = goOn(reloaded(states[from]))
    const rest = goOn(states[from])
    loaded.forEach((each, i) => expect(each).toStrictEqual(rest[i]))
    // And that is to the end of it
    expect(loaded.at(-1)!.maid.here?.coffee?.had).toBe(true)
    expect(loaded.at(-1)!.maid.here?.busy?.id).not.toBe(machine)
  })
})
