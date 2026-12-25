// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { InputSource } from "@/src/session/controls"
import { createLocalGame, type Game } from "@/src/session/localGame"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type PlayerInput } from "@/src/sim/input"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { frozenTick } from "../sim/frozen"
import { askedAt } from "../sim/heard"

vi.mock("@/src/sim/rooms", () => import("../sim/hallwayStart"))

const STEP_MS = 1000 / CONFIG.stepsPerSecond

/** Someone who does the same in every step. */
const playerWho = (input: Partial<PlayerInput> = {}) => ({
  update: vi.fn<InputSource["update"]>(),
  takeInput: vi.fn<InputSource["takeInput"]>(() => ({ ...NO_INPUT, ...input })),
  release: vi.fn<InputSource["release"]>(),
})

const setVisibility = (visibility: DocumentVisibilityState) => {
  Object.defineProperty(document, "visibilityState", {
    value: visibility,
    configurable: true,
  })
  document.dispatchEvent(new Event("visibilitychange"))
}

describe("a game on this computer", () => {
  let now: number
  let frames: (() => void)[]
  let games: Game[]
  beforeEach(() => {
    now = 1000
    frames = []
    games = []
  })
  afterEach(() => {
    games.forEach((game) => game.stop())
    Reflect.deleteProperty(document, "visibilityState")
    vi.unstubAllGlobals()
  })

  const newGame = (
    players: Record<string, InputSource>,
    scene = false,
    from?: GameState,
    arrange?: (state: GameState) => GameState,
  ) => {
    const game = createLocalGame({
      ...{ seed: 7, players, scene, from, arrange },
      now: () => now,
      scheduleFrame: (callback) => {
        frames.push(callback)
        return () => {
          frames = frames.filter((each) => each !== callback)
        }
      },
    })
    games.push(game)
    return game
  }
  /** Lets time go by, and then the browser draws a frame. */
  const frame = (ms: number) => {
    now += ms
    const due = frames
    frames = []
    due.forEach((callback) => callback())
  }

  it("starts as a new game, and waits to be started", () => {
    const game = newGame({ ana: playerWho(), ben: playerWho() })
    const start = createGame(innWorld, { seed: 7, players: ["ana", "ben"] })

    expect(game.getFrame().current).toEqual(start)
    expect(game.getFrame().previous).toEqual(start)
    expect(frames).toEqual([])
  })

  it("starts with the opening scene if asked to, which a press skips", () => {
    const game = newGame({ ana: playerWho({ interactPressed: true }) }, true)
    expect(game.getFrame().current.playFrom).toBeNull()
    game.start()
    frame(STEP_MS)
    expect(game.getFrame().current).toMatchObject({ step: 1, playFrom: 1 })
  })

  it("is arranged once, as play begins, and not in the opening scene", () => {
    const arrange = vi.fn((state: GameState) => ({ ...state, tips: 8 }))
    const players = { ana: playerWho({ interactPressed: true }) }
    const game = newGame(players, true, undefined, arrange)
    game.start()
    expect(arrange).not.toHaveBeenCalled()
    for (let i = 0; i < 3; i += 1) frame(STEP_MS)
    expect(arrange).toHaveBeenCalledTimes(1)
    expect(game.getFrame().current.tips).toBe(8)
  })

  describe("whose player hits F in the opening scene", () => {
    /** Holds F, which counts until it is forgotten, as on a keyboard. */
    const holdingF = () => {
      let isDown = false
      return {
        ...playerWho(),
        isFastForward: () => isDown,
        release: vi.fn(() => {
          isDown = false
        }),
        press: () => {
          isDown = true
        },
      }
    }

    it("skips it, and fast-forwards play only once F goes down anew", () => {
      const ana = holdingF()
      const game = newGame({ ana }, true)
      game.start()
      frame(STEP_MS)
      expect(game.getFrame().current.playFrom).toBeNull()

      ana.press()
      frame(STEP_MS)
      expect(game.getFrame().current).toMatchObject({ step: 2, playFrom: 2 })
      frame(STEP_MS)
      expect(game.getFrame().current.step).toBe(3)

      ana.press()
      frame(STEP_MS)
      expect(game.getFrame().current.step).toBeGreaterThan(4)
    })

    it("skips it even if F is up again before the next step", () => {
      const ana = holdingF()
      const game = newGame({ ana }, true)
      game.start()
      ana.press()
      frame(STEP_MS / 4)
      expect(game.getFrame().current.step).toBe(0)
      ana.release()
      frame(STEP_MS)
      expect(game.getFrame().current.playFrom).toBe(1)
    })

    it("shows all of it to two", () => {
      const ana = holdingF()
      const game = newGame({ ana, ben: playerWho() }, true)
      game.start()
      ana.press()
      frame(STEP_MS)
      expect(game.getFrame().current).toMatchObject({ step: 1, playFrom: null })
    })
  })

  describe("that was saved", () => {
    const start = createGame(innWorld, { seed: 5, players: ["ana", "ben"] })
    const input = { ...NO_INPUT, moveX: 1 } as const
    const walked = { ana: input, ben: input }
    const saved = frozenTick(innWorld, start, walked)

    it("goes on from there", () => {
      const players = { ana: playerWho(input), ben: playerWho(input) }
      const game = newGame(players, true, saved)
      expect(game.getFrame()).toMatchObject({ previous: saved, current: saved })
      game.start()
      frame(STEP_MS)
      const next = frozenTick(innWorld, saved, walked)
      expect(game.getFrame().current).toStrictEqual(next)
    })

    it("has who doesn't play in it now be away, without a key", () => {
      const keys = { ...saved.keys, "room-3": { kind: "player", id: "ben" } }
      const held = { ...saved, keys } as GameState
      const game = newGame({ ana: playerWho(input) }, false, held)
      game.start()
      frame(STEP_MS)
      const { players, keys: after } = game.getFrame().current
      expect(players.map(({ away }) => away)).toEqual([undefined, true])
      expect(after["room-3"]).toBe("rack")
      frame(STEP_MS)
      expect(game.getFrame().current.players[1]).toBe(players[1])
    })
  })

  it("runs the rules at their own pace, with each player's input", () => {
    const ana = { ...NO_INPUT, moveX: 1 } as const
    const ben = { ...NO_INPUT, moveY: -1 } as const
    const players = { ana: playerWho(ana), ben: playerWho(ben) }
    const game = newGame(players)
    const start = game.getFrame().current
    const one = frozenTick(innWorld, start, { ana, ben })
    const two = frozenTick(innWorld, one, { ana, ben })

    game.start()
    frame(STEP_MS / 2)
    expect(game.getFrame().current).toBe(start)
    frame(STEP_MS / 2)
    expect(game.getFrame().current).toEqual(one)
    frame(STEP_MS)

    expect(game.getFrame()).toMatchObject({ previous: one, current: two })
    expect(players.ana.takeInput).toHaveBeenCalledTimes(2)
    expect(players.ben.takeInput).toHaveBeenCalledTimes(2)
  })

  it("tells each player's controls what they are being told", () => {
    // She walks east to the lobby, opens its door, goes down to line up with
    // it, through it and to the guest, who asks her as she comes.
    const ana = playerWho()
    const ben = playerWho()
    const game = newGame({ ana, ben })
    ana.takeInput.mockImplementation(() => {
      const { step } = game.getFrame().current
      if (step === 126 || step >= 164) {
        return { ...NO_INPUT, interactPressed: true }
      }
      if (step <= 126) return { ...NO_INPUT, moveX: 1 }
      if (step <= 132) return { ...NO_INPUT, moveY: 1 }
      return { ...NO_INPUT, moveX: 1, moveY: step > 156 ? -1 : 0 }
    })
    game.start()
    const isTalking = () => game.getFrame().current.players[0].talk
    for (let i = 0; i < 165 && !isTalking(); i += 1) frame(STEP_MS)
    expect(game.getFrame().current.players[0].talk?.line).toBe("needsRoom")
    expect(ana.takeInput).toHaveBeenLastCalledWith(null)
    frame(STEP_MS)
    // The answers come once the guest has asked.
    const asking = expect.objectContaining({ line: "needsRoom", choices: [] })
    expect(ana.takeInput).toHaveBeenLastCalledWith(asking)
    const { since } = game.getFrame().current.players[0].talk!
    while (game.getFrame().current.step < askedAt("needsRoom", since))
      frame(STEP_MS)
    frame(STEP_MS)
    expect(ana.takeInput).toHaveBeenLastCalledWith(
      expect.objectContaining({ line: "needsRoom", choices: ["cleanFirst"] }),
    )
    expect(ben.takeInput).toHaveBeenLastCalledWith(null)
  })

  it("asks the controls of who has the report open to close it", () => {
    const start = createGame(innWorld, { seed: 7, players: ["ana"] })
    const players = [{ ...start.players[0], inBed: 0, reads: 0 }]
    const ana = playerWho({ choice: "goOn" })
    newGame({ ana }, false, { ...start, players }).start()
    frame(STEP_MS)
    const asked = { line: "report", choices: ["goOn"] }
    expect(ana.takeInput).toHaveBeenLastCalledWith(asked)
    frame(STEP_MS)
    const next = { line: "mortgage", choices: [] }
    expect(ana.takeInput).toHaveBeenLastCalledWith(next)
  })

  it("looks at the controls in every frame, so no quick press is missed", () => {
    const ana = playerWho()
    newGame({ ana }).start()

    frame(STEP_MS / 4)
    frame(STEP_MS / 4)
    expect(ana.update).toHaveBeenCalledTimes(2)
    expect(ana.takeInput).not.toHaveBeenCalled()
  })

  it("goes faster while its only player fast-forwards", () => {
    let isFast = false
    const ana = { ...playerWho(), isFastForward: () => isFast }
    const game = newGame({ ana })
    game.start()
    frame(STEP_MS)
    const { step } = game.getFrame().current
    expect(step).toBe(1)

    isFast = true
    frame(STEP_MS)
    const later = game.getFrame().current.step
    expect(later).toBeGreaterThan(step + 1)

    isFast = false
    frame(STEP_MS)
    expect(game.getFrame().current.step).toBe(later + 1)
  })

  it("goes by a minute in each second of fast-forwarding", () => {
    const game = newGame({ ana: { ...playerWho(), isFastForward: () => true } })
    game.start()
    const inASecond = CONFIG.stepsPerSecond
    for (let i = 0; i < inASecond; i += 1) frame(STEP_MS)
    expect(game.getFrame().current.step).toBe(60 * inASecond)
  })

  it("keeps its pace for two, whoever would fast-forward", () => {
    const ana = { ...playerWho(), isFastForward: () => true }
    const game = newGame({ ana, ben: playerWho() })
    game.start()
    frame(STEP_MS)
    expect(game.getFrame().current.step).toBe(1)
  })

  it("tells how far it is between the last two states", () => {
    const game = newGame({ ana: playerWho() })
    game.start()

    frame(STEP_MS * 1.25)
    expect(game.getFrame().alpha).toBeCloseTo(0.25)
    now += STEP_MS / 2
    expect(game.getFrame().alpha).toBeCloseTo(0.75)
  })

  it("runs a step that is due when a view draws before the game's own frame", () => {
    const game = newGame({ ana: playerWho() })
    game.start()

    now += STEP_MS * 1.5
    expect(game.getFrame().current.step).toBe(1)
    expect(game.getFrame().alpha).toBeCloseTo(0.5)
  })

  it("goes on after a long stall without running all of it", () => {
    const game = newGame({ ana: playerWho() })
    game.start()

    frame(STEP_MS * 1000)
    expect(game.getFrame().current.step).toBeLessThanOrEqual(5)
  })

  it("gives who watches the first state before any step, and then each one", () => {
    const game = newGame({ ana: playerWho() })
    const seen: GameState[] = []
    const { current: start } = game.getFrame()
    const unwatch = game.watch((state) => seen.push(state))
    expect(seen).toEqual([start])

    game.start()
    frame(STEP_MS * 3)
    expect(seen.map(({ step }) => step)).toEqual([0, 1, 2, 3])
    expect(seen[3]).toBe(game.getFrame().current)

    unwatch()
    frame(STEP_MS)
    expect(seen).toHaveLength(4)
  })

  it("gives everyone the states in order, even if one asks for a frame", () => {
    const game = newGame({ ana: playerWho() })
    const seen: number[] = []
    game.watch(() => game.getFrame())
    game.watch(({ step }) => seen.push(step))
    game.start()

    frame(STEP_MS * 3)
    expect(seen).toEqual([0, 1, 2, 3])
  })

  it("starts with none of what was pressed before it", () => {
    const ana = playerWho()
    const game = newGame({ ana })
    expect(ana.release).not.toHaveBeenCalled()

    game.start()
    expect(ana.release).toHaveBeenCalledOnce()
    expect(ana.takeInput).not.toHaveBeenCalled()
  })

  it("runs once, even if it is started twice", () => {
    const game = newGame({ ana: playerWho() })
    game.start()
    game.start()
    expect(frames).toHaveLength(1)
  })

  it("stops while the page is hidden, and goes on from there", () => {
    const ana = playerWho()
    const game = newGame({ ana })
    game.start()
    frame(STEP_MS * 1.25)

    setVisibility("hidden")
    expect(frames).toEqual([])
    now += STEP_MS * 100
    expect(game.getFrame().current.step).toBe(1)
    expect(game.getFrame().alpha).toBeCloseTo(0.25)

    ana.release.mockClear()
    setVisibility("visible")
    expect(ana.release).toHaveBeenCalledOnce()
    expect(game.getFrame().current.step).toBe(1)
    expect(game.getFrame().alpha).toBeCloseTo(0.25)
    frame(STEP_MS * 0.8)
    expect(game.getFrame().current.step).toBe(2)
  })

  it("waits for the page to be seen if it starts hidden", () => {
    const game = newGame({ ana: playerWho() })
    setVisibility("hidden")
    game.start()
    expect(frames).toEqual([])

    setVisibility("visible")
    frame(STEP_MS)
    expect(game.getFrame().current.step).toBe(1)
  })

  it("leaves nothing running once stopped", () => {
    const game = newGame({ ana: playerWho() })
    game.start()
    frame(STEP_MS)

    game.stop()
    expect(frames).toEqual([])
    setVisibility("hidden")
    setVisibility("visible")
    expect(frames).toEqual([])
    now += STEP_MS * 3
    expect(game.getFrame().current.step).toBe(1)
  })

  it("can be stopped by who watches, in the middle of catching up", () => {
    const game = newGame({ ana: playerWho() })
    game.watch(({ step }) => {
      if (step === 2) game.stop()
    })
    game.start()

    frame(STEP_MS * 4)
    expect(game.getFrame().current.step).toBe(2)
    expect(frames).toEqual([])
  })

  it("looks at the controls before it takes a step's input from them", () => {
    const ana = playerWho()
    newGame({ ana }).start()

    frame(STEP_MS)
    expect(ana.takeInput).toHaveBeenCalledOnce()
    expect(ana.update.mock.invocationCallOrder[0]).toBeLessThan(
      ana.takeInput.mock.invocationCallOrder[0],
    )
  })

  it("goes on after a step that fails, and passes the error on", () => {
    const ana = playerWho()
    ana.takeInput.mockImplementationOnce(() => {
      throw new Error("broken controls")
    })
    const game = newGame({ ana })
    game.start()

    expect(() => frame(STEP_MS)).toThrow("broken controls")
    expect(frames).toHaveLength(1)
    frame(STEP_MS)
    expect(game.getFrame().current.step).toBe(1)
  })

  it("reports an error of who watches, and still gives others the state", () => {
    const reportError = vi.fn()
    vi.stubGlobal("reportError", reportError)
    const error = new Error("broken sound")
    const game = newGame({ ana: playerWho() })
    const seen: number[] = []
    game.watch(({ step }) => {
      if (step === 1) throw error
    })
    game.watch(({ step }) => seen.push(step))
    game.start()

    frame(STEP_MS)
    frame(STEP_MS)
    expect(seen).toEqual([0, 1, 2])
    expect(reportError.mock.calls).toEqual([[error]])
  })

  it("still runs once if who watches stops it and starts it again", () => {
    const game = newGame({ ana: playerWho() })
    game.watch(({ step }) => {
      if (step !== 1) return
      game.stop()
      game.start()
    })
    game.start()

    frame(STEP_MS)
    expect(frames).toHaveLength(1)
    frame(STEP_MS)
    expect(frames).toHaveLength(1)
    expect(game.getFrame().current.step).toBe(2)
  })
})
