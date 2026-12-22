import { expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type PlayerInput } from "@/src/sim/input"
import { quietInn as innWorld } from "../quietInn"
import { createGame, type GameState, type Player } from "@/src/sim/state"
import { frozenTick } from "./frozen"

const BRIEFLY: PlayerInput = { ...NO_INPUT, away: "briefly" }
const GUEST = "soaked-guest"

const game = createGame(innWorld, { seed: 1, players: ["ann", "bob"] })
/** A game in which Bob is like this. */
const withBob = (bob: Partial<Player>, change: Partial<GameState> = {}) => ({
  ...{ ...game, ...change },
  players: [game.players[0], { ...game.players[1], ...bob }],
})
const step = (
  state: GameState,
  bob: PlayerInput,
  ann: PlayerInput = NO_INPUT,
  times = 1,
) => {
  for (let i = 0; i < times; i += 1)
    state = frozenTick(innWorld, state, { ann, bob })
  return state
}
const bobIn = ({ players }: GameState) => players[1]

it("has a player who is away stand still, until they are back", () => {
  const away = step(game, { ...BRIEFLY, moveX: 1, interactPressed: true })
  expect(bobIn(away)).toEqual({ ...game.players[1], away: true })
  expect(step(away, BRIEFLY).players).toBe(away.players)

  const back = step(away, { ...NO_INPUT, moveX: 1 })
  expect(bobIn(back).away).toBeUndefined()
  expect(bobIn(back).place.x).toBe(bobIn(game).place.x + CONFIG.playerSpeed)
})
it("ends their conversation at once, and leaves the guest as they were", () => {
  const talk = { guest: GUEST, line: "turnedAway", since: 0 } as const
  const away = step(withBob({ talk }), BRIEFLY)
  expect(bobIn(away).talk).toBeUndefined()
  // They wait for an answer again, as if nobody had talked to them.
  expect(away.guests).toEqual([{ ...game.guests[0], unanswered: 1 }])
  // Ann can talk to them now.
  const { x, y } = game.guests[0].place
  const ann = { ...game.players[0], place: { x, y } }
  const tap = { ...NO_INPUT, interactPressed: true }
  const heard = step({ ...away, players: [ann, bobIn(away)] }, BRIEFLY, tap)
  expect(heard.players[0].talk).toEqual({
    ...{ guest: GUEST, line: "needsRoom" },
    since: heard.step,
  })
})

it("holds no job going for them", () => {
  const { x, y } = innWorld.rooms["room-1"].fixtures.find(
    ({ id }) => id === "bed-1",
  )!
  const place = { x, y }
  const hold = { ...NO_INPUT, interactHeld: true }
  const working = step(withBob({ place, workIn: 0 }), hold, NO_INPUT, 10)
  expect(working.fixtures["bed-1"].work).toBe(10)
  const away = step(working, { ...hold, away: "briefly" }, NO_INPUT, 4)
  expect(away.fixtures["bed-1"].work).toBe(6)
  // What they held down before counts no more.
  expect(step(away, hold).fixtures["bed-1"].work).toBe(5)
})

it("leaves them their key, until they are away for good", () => {
  const keys = {
    "room-3": { kind: "player", id: "bob" },
    "room-1": { kind: "player", id: "ann" },
  } as const
  const away = step(withBob({}, { keys }), BRIEFLY, NO_INPUT, 10)
  expect(away.keys).toBe(keys)
  expect(step(away, NO_INPUT).keys).toBe(keys)

  const given = step(away, { ...NO_INPUT, away: "forGood" })
  expect(given.keys).toEqual({ ...keys, "room-3": "rack" })
  expect(bobIn(given)).toEqual(bobIn(away))
  expect(step(given, { ...NO_INPUT, away: "forGood" }).keys).toBe(given.keys)
})

it("skips the opening scene without those who are away", () => {
  const scene = createGame(innWorld, {
    ...{ seed: 1, players: ["ann", "bob"], scene: true },
  })
  const skip = { ...NO_INPUT, interactPressed: true }
  const asked = step(scene, skip)
  const away = step(asked, BRIEFLY)
  expect(away.playFrom).toBeNull()
  expect(bobIn(away)).toEqual({ ...bobIn(scene), away: true })
  // Once they are back, they are asked again.
  expect(step(away, NO_INPUT, skip).playFrom).toBeNull()
  expect(step(away, NO_INPUT).players).toEqual(scene.players)

  const play = step(away, BRIEFLY, skip)
  expect(play.playFrom).toBe(play.step)
  expect(bobIn(play)).toEqual({ ...bobIn(scene), away: true })
})
