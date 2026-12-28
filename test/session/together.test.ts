// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest"
import type { ChangeMessage, StateMessage } from "@/src/shared/net/messages"
import { createStateReader } from "./ofInn"
import type { InputSource } from "@/src/shared/session/devices"
import { createHostGame, followHost } from "./ofInn"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT } from "@/src/shared/sim/input"
import { moneyOf } from "@/src/sim/money"
import { randomBelow, seedRandom } from "@/src/shared/sim/random"
import { quietInn as innWorld } from "../quietInn"
import { type GameState } from "@/src/sim/state"
import { fakeFrames } from "../shared/session/fakeFrames"
import { fakeLink, statesIn } from "../shared/session/fakeLink"
import { lyingOnly } from "../sim/lying"
import { askedAt } from "../sim/heard"
import { withLowFire } from "../sim/states"
import { busyMorning } from "../sim/busyMorning"

const STEP_MS = 1000 / CONFIG.stepsPerSecond
const controls: InputSource = {
  ...{ update() {}, release() {}, takeInput: () => NO_INPUT },
}
let frames: ReturnType<typeof fakeFrames>
beforeEach(() => {
  frames = fakeFrames()
})

const createHostOf = (
  takeInput: InputSource["takeInput"],
  from?: GameState,
) => {
  const host = createHostGame({
    ...{ seed: 7, controls: { ...controls, takeInput }, from },
    ...frames.options,
  })
  const admit = () => {
    const link = fakeLink()
    const take = host.admit(link.connection)
    const sent = link.sent as (StateMessage | ChangeMessage)[]
    return { ...link, take, sent, states: () => statesIn<GameState>(sent) }
  }
  return { ...host, admit }
}
const host = (from?: GameState) => createHostOf(controls.takeInput, from)

it("lets in one after another to play as player 2", () => {
  const { game, admit } = host()
  const first = admit()
  expect(first.sent).toEqual([
    { kind: "state", state: game.getFrame().current, used: expect.anything() },
  ])
  expect(first.states()[0].players.map(({ id }) => id)).toEqual(["p1", "p2"])
  game.start()
  first.take({ kind: "input", number: 1, input: { ...NO_INPUT, moveX: 1 } })
  frames.pass(STEP_MS)
  expect(first.sent.at(-1)!.used.input).toBe(1)

  first.connection.close()
  const second = admit()
  frames.pass(STEP_MS)
  expect(first.sent).toHaveLength(2)
  // Whoever comes next knows nothing of what the one before was sent.
  expect(second.sent.map(({ kind }) => kind)).toEqual(["state", "change"])
  expect(second.states().map(({ step }) => step)).toEqual([1, 2])
  second.take({ kind: "input", number: 1, input: NO_INPUT })
  frames.pass(STEP_MS)
  expect(second.sent.at(-1)!.used.input).toBe(1)
  game.stop()
})

it("lets whoever is there know that this window is, while it is held up", () => {
  const { game, admit } = host()
  // Nobody is there yet.
  game.stillHere?.()
  const first = admit()
  game.stillHere?.()
  expect(first.connection.stillHere).toHaveBeenCalledOnce()
  first.connection.close()
  game.stillHere?.()
  const second = admit()
  game.stillHere?.()
  expect(first.connection.stillHere).toHaveBeenCalledOnce()
  expect(second.connection.stillHere).toHaveBeenCalledOnce()

  const { connection } = fakeLink()
  const onPlay = vi.fn()
  followHost(connection, { controls, onPlay, ...frames.options })(
    second.sent[0],
  )
  onPlay.mock.calls[0][0].stillHere()
  expect(connection.stillHere).toHaveBeenCalledOnce()
})

it("has player 2 cheat for both, once, also with steps that come late", () => {
  const { game, admit } = host()
  const { take, states } = admit()
  game.start()
  const input = { ...NO_INPUT, cheats: true }
  take({ kind: "input", number: 1, input })
  for (let i = 0; i < 4; i += 1) frames.pass(STEP_MS)
  const { cheatGives } = CONFIG
  expect(moneyOf(game.getFrame().current)).toBe(cheatGives)
  expect(moneyOf(states().at(-1)!)).toBe(cheatGives)
  game.stop()
})

describe("player 2, with nobody at the other end", () => {
  const key = { kind: "player", id: "p2" }
  /** A game that goes on after the link has closed, with a key in p2's hand. */
  const playOn = (reason: "gone" | "left") => {
    const { game, admit } = host()
    game.start()
    const { connection } = admit()
    const state = () => game.getFrame().current
    // They can walk to it, but only the rules are of interest here.
    const keys = { ...state().keys, "room-3": key }
    Object.assign(state(), { keys })
    frames.pass(STEP_MS)
    expect(state().keys["room-3"]).toEqual(key)
    connection.close(reason)
    frames.pass(STEP_MS)
    return { state, admit, key: () => state().keys["room-3"] }
  }

  it("is away, with their key for a minute, and is played on from there", () => {
    const { state, key: held, admit } = playOn("gone")
    expect(state().players.map(({ away }) => away)).toEqual([undefined, true])
    for (let i = 0; i < 59; i += 1) frames.pass(1000)
    expect(held()).toEqual(key)
    admit()
    frames.pass(STEP_MS)
    expect(state().players[1].away).toBeUndefined()
    for (let i = 0; i < 9; i += 1) frames.pass(1000)
    expect(held()).toEqual(key)
  })

  it("gives up the key after that", () => {
    const { key: held, state } = playOn("gone")
    for (let i = 0; i < 61; i += 1) frames.pass(1000)
    expect(held()).toBe("rack")
    expect(state().players[1].away).toBe(true)
  })

  it("gives it up at once when they have left", () => {
    expect(playOn("left").key()).toBe("rack")
  })
})

describe("a saved game", () => {
  const key = { kind: "player", id: "p2" } as const
  const fresh = busyMorning(innWorld, { seed: 5, players: ["p1", "p2"] })
  const keys = { ...fresh.keys, "room-3": key }
  const saved = withLowFire({ ...fresh, step: 80, keys })

  it("goes on with player 2, if somebody is there", () => {
    const { game, admit } = host(saved)
    const { states } = admit()
    expect(states()[0]).toEqual(saved)
    game.start()
    frames.pass(STEP_MS)
    const guests = saved.guests.map((guest) => ({
      ...{ ...guest, unanswered: guest.unanswered + 1 },
    }))
    expect(states()[1]).toEqual({ ...saved, step: 81, guests })
  })

  it("has player 2 be away until somebody comes, with their key for a minute", () => {
    const { game, admit } = host(saved)
    game.start()
    const state = () => game.getFrame().current
    for (let i = 0; i < 59; i += 1) frames.pass(1000)
    expect(state().players.map(({ away }) => away)).toEqual([undefined, true])
    expect(state().keys["room-3"]).toEqual(key)
    frames.pass(2000)
    expect(state().keys["room-3"]).toBe("rack")
    admit()
    frames.pass(STEP_MS)
    expect(state().players[1].away).toBeUndefined()
  })
})

it("follows the host's game from the first state that comes", () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
  const { sent: said, states } = host().admit()
  const [message] = said
  const { connection, sent } = fakeLink()
  const onPlay = vi.fn()
  const take = followHost(connection, { controls, onPlay, ...frames.options })
  take({ kind: "state", state: {} })
  expect(onPlay).not.toHaveBeenCalled()
  expect(warn).toHaveBeenCalledOnce()
  take(message)
  const [[game, isLost]] = onPlay.mock.calls
  expect(isLost).toBe(false)
  expect(game.getFrame().current.players).toEqual(states()[0].players)
  game.start()
  frames.pass(STEP_MS)
  expect(sent).toEqual([{ kind: "input", number: 1, input: NO_INPUT }])
  for (let i = 0; i < 25; i += 1) frames.pass(STEP_MS)
  expect(onPlay.mock.lastCall).toEqual([game, true])
  game.stop()
})

it("has the friend get each state to the letter, from what is new in it", () => {
  // Both walk and use what they come by, so that much goes on.
  let random = seedRandom(3)
  let input = NO_INPUT
  const wander = () => {
    const drawn = randomBelow(random, 20)
    const { value: turn } = drawn
    random = drawn.random
    const moves = [-1, 0, 1] as const
    if (turn < 9)
      input = {
        ...{ ...NO_INPUT, moveX: moves[turn % 3] },
        ...{ moveY: moves[Math.floor(turn / 3)], interactHeld: turn < 5 },
      }
    return input
  }
  const { game, admit } = createHostOf(wander)
  const said = new Map<number, string>()
  game.watch((state) => said.set(state.step, JSON.stringify(state)))
  const { take, sent, link } = admit()
  const read = createStateReader()
  game.start()
  const lengths: number[] = []
  for (let i = 1; i <= 60 * CONFIG.stepsPerSecond; i += 1) {
    // The network can't keep up now and then.
    link.waiting = i % 50 < 5 ? 100_000 : 0
    take({ kind: "input", number: i, input: wander() })
    frames.pass(STEP_MS)
    const texts = sent.splice(0).map((message) => JSON.stringify(message))
    lengths.push(...texts.map(({ length }) => length))
    for (const text of texts) {
      const { state } = read(JSON.parse(text))!
      expect(JSON.stringify(state)).toBe(said.get(state.step))
    }
  }
  const [whole, ...changes] = lengths
  const mean = changes.reduce((sum, each) => sum + each, 0) / changes.length
  expect(mean).toBeLessThan(whole / 10)
  game.stop()
}, 30_000)

it("has the answers of player 2 go by the latest state that came", () => {
  const fresh = busyMorning(innWorld, { seed: 5, players: ["p1", "p2"] })
  const [guest] = fresh.guests
  const talk = { guest: guest.id, line: "complaint", since: 0 } as const
  const state: GameState = {
    ...fresh,
    // The guest has just asked.
    step: askedAt("complaint", 0),
    players: [fresh.players[0], { ...fresh.players[1], talk }],
    guests: [
      {
        ...guest,
        ...{ plan: "complain", room: "room-1", wrong: "both", waited: 0 },
      },
    ],
  }
  const ready: GameState = {
    ...state,
    step: state.step + 1,
    fixtures: { ...state.fixtures, "bed-1": { done: true, work: 0 } },
    litter: lyingOnly(state.litter),
  }
  const takeInput = vi.fn<InputSource["takeInput"]>(() => NO_INPUT)
  const onPlay = vi.fn()
  const take = followHost(fakeLink().connection, {
    ...{ controls: { ...controls, takeInput }, onPlay, ...frames.options },
  })
  const choicesAfter = (state: GameState) => {
    take({ kind: "state", state, used: { input: 0, ahead: 0 } })
    const [[game]] = onPlay.mock.calls
    game.start()
    frames.pass(STEP_MS)
    return takeInput.mock.lastCall?.[0]?.choices
  }
  expect(choicesAfter(state)).toEqual(["getItReady", "offerOther"])
  expect(choicesAfter(ready)).toEqual(["roomIsReady", "offerOther"])
  onPlay.mock.calls[0][0].stop()
})

it("has player 2 close the report once their own window shows it", () => {
  const fresh = busyMorning(innWorld, { seed: 5, players: ["p1", "p2"] })
  const [one, two] = fresh.players
  const reading: GameState = {
    ...fresh,
    players: [one, { ...two, inBed: 0, reads: 1 }],
  }
  const { game, admit } = host(reading)
  const { take, sent: said } = admit()
  const { connection, sent } = fakeLink()
  const takeInput = vi.fn<InputSource["takeInput"]>((asked) => ({
    ...{ ...NO_INPUT, choice: asked?.choices.at(0) ?? null },
  }))
  const follow = followHost(connection, {
    controls: { ...controls, takeInput },
    onPlay: (game) => game.start(),
    ...frames.options,
  })
  game.start()
  let read = 0
  const afterRound = () => {
    said.slice(read).forEach(follow)
    read = said.length
    frames.pass(STEP_MS)
    take(sent.at(-1))
    frames.pass(STEP_MS)
    const { reads, page } = game.getFrame().current.players[1]
    return { reads, page }
  }
  // It can't be closed yet, and then only the other window knows that it can.
  expect(afterRound()).toEqual({ reads: 0 })
  expect(afterRound().page).toBe("mortgage")
  game.stop()
})

it.each([[["p2"]], [["p2", "p1", "p3"]], [["p2", "ann"]]])(
  "refuses a game that isn't between the two of them: %j",
  (players) => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
    const onPlay = vi.fn()
    const { connection } = fakeLink()
    const take = followHost(connection, { controls, onPlay, ...frames.options })
    const state = busyMorning(innWorld, { seed: 5, players })
    take({ kind: "state", state, used: { input: 0, ahead: 0 } })
    expect(onPlay).not.toHaveBeenCalled()
    expect(warn).toHaveBeenCalledOnce()
  },
)
