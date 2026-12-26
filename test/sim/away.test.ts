import { expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type PlayerInput } from "@/src/shared/sim/input"
import { quietInn as innWorld } from "../quietInn"
import { createGame, type GameState, type Player } from "@/src/sim/state"
import { doorOf } from "@/src/sim/doors"
import { innWorld as wholeInn } from "@/src/sim/rooms"
import { tick } from "@/src/sim/tick"
import { roomAt } from "@/src/sim/world"
import { frozenTick } from "./frozen"
import { emptyInn } from "./sallysDay"
import { DAY, fridayNight, HOUR, minutesOf } from "./saturday"
import { withLowFire } from "./states"

const BRIEFLY: PlayerInput = { ...NO_INPUT, away: "briefly" }
const GUEST = "soaked-guest"

const game = withLowFire(
  createGame(innWorld, { seed: 1, players: ["ann", "bob"] }),
)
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

it.each(["briefly", "forGood"] as const)(
  "lets a guest go down to pay past a player lost in their doorway: %s",
  (away) => {
    const room = "room-2"
    const { hallwayEntrance, guestDestination } = wholeInn.guestRooms[room]
    const inn = emptyInn(1, 9 * HOUR)
    const { doing: _, ...guest } = fridayNight(wholeInn).guests.find(
      (each) => each.room === room,
    )!
    void _
    let state: GameState = {
      ...inn,
      guests: [{ ...guest, plan: "bringKey", place: guestDestination }],
      keys: { ...inn.keys, [room]: { kind: "guest", id: guest.id } },
      players: [...inn.players, { id: "bob", place: hallwayEntrance }],
    }
    const next = (bob: PlayerInput) => {
      state = tick(wholeInn, state, { bob })
    }
    const isBefore = (hour: number) => minutesOf(state) < DAY + hour * HOUR
    while (isBefore(10) && !state.doors[doorOf(wholeInn, room)!.id])
      next(NO_INPUT)
    while (isBefore(10) && roomAt(wholeInn, bobIn(state).place) !== room)
      next({ ...NO_INPUT, moveY: 1 })
    expect(state.payments).toEqual([])
    while (isBefore(12) && state.payments.length === 0)
      next({ ...NO_INPUT, away })
    expect(state.payments).toHaveLength(1)
  },
)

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
