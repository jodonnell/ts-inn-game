// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from "vitest"
import type { StateMessage } from "@/src/net/messages"
import type { InputSource } from "@/src/session/controls"
import { createHostGame, followHost } from "@/src/session/together"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT } from "@/src/sim/input"
import { fakeFrames } from "./fakeFrames"
import { fakeLink } from "./fakeLink"

const STEP_MS = 1000 / CONFIG.stepsPerSecond
const controls: InputSource = {
  ...{ update() {}, release() {}, takeInput: () => NO_INPUT },
}
let frames: ReturnType<typeof fakeFrames>
beforeEach(() => {
  frames = fakeFrames()
})

const host = () => {
  const host = createHostGame({ seed: 7, controls, ...frames.options })
  const admit = () => {
    const link = fakeLink()
    const take = host.admit(link.connection)
    return { ...link, take, sent: link.sent as StateMessage[] }
  }
  return { ...host, admit }
}

it("lets in one after another to play as player 2", () => {
  const { game, admit } = host()
  const first = admit()
  expect(first.sent).toEqual([
    { kind: "state", state: game.getFrame().current, used: expect.anything() },
  ])
  expect(first.sent[0].state.players.map(({ id }) => id)).toEqual(["p1", "p2"])
  game.start()
  first.take({ kind: "input", number: 1, input: { ...NO_INPUT, moveX: 1 } })
  frames.pass(STEP_MS)
  expect(first.sent.at(-1)!.used.input).toBe(1)

  first.connection.close()
  const second = admit()
  frames.pass(STEP_MS)
  expect(first.sent).toHaveLength(2)
  expect(second.sent.map(({ state }) => state.step)).toEqual([1, 2])
  second.take({ kind: "input", number: 1, input: NO_INPUT })
  frames.pass(STEP_MS)
  expect(second.sent.at(-1)!.used.input).toBe(1)
  game.stop()
})

it("follows the host's game from the first state that comes", () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
  const [message] = host().admit().sent
  const { connection, sent } = fakeLink()
  const onPlay = vi.fn()
  const take = followHost(connection, { controls, onPlay, ...frames.options })
  take({ kind: "state", state: {} })
  expect(onPlay).not.toHaveBeenCalled()
  expect(warn).toHaveBeenCalledOnce()
  take(message)
  const [[game, isLost]] = onPlay.mock.calls
  expect(isLost).toBe(false)
  expect(game.getFrame().current.players).toEqual(message.state.players)
  game.start()
  frames.pass(STEP_MS)
  expect(sent).toEqual([{ kind: "input", number: 1, input: NO_INPUT }])
  for (let i = 0; i < 25; i += 1) frames.pass(STEP_MS)
  expect(onPlay.mock.lastCall).toEqual([game, true])
  game.stop()
})
