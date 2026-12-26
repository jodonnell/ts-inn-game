// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from "vitest"
import type { InputSource } from "@/src/shared/session/devices"
import { createLocalGame } from "@/src/shared/session/localGame"
import { createHostGame, followHost } from "@/src/shared/session/together"
import { inputIn, stateIn } from "@/src/shared/net/messages"
import type { GuestGame } from "@/src/shared/session/guestGame"
import { STEPS_PER_SECOND } from "@/src/shared/sim/pace"
import { NO_INPUT, type PlayerInput } from "@/src/shared/sim/input"
import { fakeFrames } from "./fakeFrames"
import { fakeLink } from "../../session/fakeLink"
import { ASKED, toyRules, type ToyState } from "./toyGame"

const STEP_MS = 1000 / STEPS_PER_SECOND
const rules = toyRules

let frames: ReturnType<typeof fakeFrames>
beforeEach(() => {
  frames = fakeFrames()
})

const doing = (input: Partial<PlayerInput>) => {
  const takeInput = vi.fn<InputSource["takeInput"]>(() => ({
    ...{ ...NO_INPUT, ...input },
  }))
  return { update() {}, release() {}, takeInput }
}
const goingRight = () => doing({ moveX: 1 })
const countsIn = ({ players }: ToyState) => players.map(({ count }) => count)

it("runs any game alone by its rules, and tells the player what it asks", () => {
  const controls = goingRight()
  const players = { ann: controls }
  const game = createLocalGame({
    ...{ rules, seed: 4, players },
    ...frames.options,
  })
  expect(game.getFrame().current.seed).toBe(4)
  game.start()
  for (let step = 0; step < 4; step += 1) frames.pass(STEP_MS)
  game.stop()
  expect(countsIn(game.getFrame().current)).toEqual([4])
  expect(controls.takeInput.mock.calls.map(([told]) => told)).toEqual([
    ...[null, null, null, ASKED],
  ])
})

it("plays any game in two windows, with what its rules foresee in the second", () => {
  const host = createHostGame({
    ...{ rules, seed: 4, controls: doing({}) },
    ...frames.options,
  })
  // What each sends goes straight to the other.
  const there = fakeLink()
  const here = fakeLink()
  const guests: GuestGame<ToyState>[] = []
  const follow = followHost(
    { ...here.connection, send: (sent) => take(sent) },
    {
      ...{ rules, controls: goingRight(), ...frames.options },
      onPlay: (game) => guests.push(game),
    },
  )
  const take = host.admit({ ...there.connection, send: follow })
  const [guest] = guests
  host.game.start()
  guest.start()
  for (let step = 0; step < 6; step += 1) frames.pass(STEP_MS)
  const [, counted] = countsIn(host.game.getFrame().current)
  expect(counted).toBeGreaterThan(0)
  const [, shown] = countsIn(guest.getFrame().current)
  expect(shown).toBeGreaterThanOrEqual(10)
  guest.stop()
  host.game.stop()
})

it("takes from the other window only what the rules could have", () => {
  const used = { input: 0, ahead: 0 }
  const state = rules.begin({ seed: 1, players: ["ann"] })
  expect(stateIn({ kind: "state", state, used }, rules)).toEqual({
    ...{ state, used },
  })
  expect(stateIn({ kind: "state", state: { step: 1 }, used }, rules)).toBeNull()
  const answers = (choice: string) => ({
    ...{ kind: "input", number: 1, input: { ...NO_INPUT, choice } },
  })
  expect(inputIn(answers("yes"), rules)?.input.choice).toBe("yes")
  expect(inputIn(answers("rightWithYou"), rules)).toBeNull()
})
