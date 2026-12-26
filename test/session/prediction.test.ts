import { describe, expect, it } from "vitest"
import type { Answer } from "@/src/net/messages"
import { createPrediction } from "@/src/session/prediction"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type PlayerInput } from "@/src/sim/input"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { isStuck } from "@/src/sim/walking"
import { middleOf, roomAt, type Place } from "@/src/sim/world"
import { inRoom } from "../places"
import {
  DAY_OPENED,
  grownInn,
  grownState,
  innWithWing,
  wing,
} from "../sim/grownInn"
import { stairsUpIn, tallInn, tallState } from "../sim/tallInn"

const { playerSpeed } = CONFIG
const right: PlayerInput = { ...NO_INPUT, moveX: 1 }
const left: PlayerInput = { ...NO_INPUT, moveX: -1 }
const down: PlayerInput = { ...NO_INPUT, moveY: 1 }

/** In the middle of the hallway, with room to walk all ways. */
const start: Place = inRoom("hallway", {
  x: 8 * CONFIG.unitsPerTile,
  y: 8 * CONFIG.unitsPerTile,
})

const stateWith = (
  place: Place,
  change: Partial<GameState> = {},
): GameState => {
  const game = createGame(innWorld, { seed: 1, players: ["bob", "me"] })
  const [bob, me] = game.players
  return { ...game, players: [bob, { ...me, place }], ...change }
}
const placeIn = ({ players }: GameState) => players[1].place

const answerOf = (state: GameState, input = 0, ahead = 0): Answer => ({
  ...{ state, used: { input, ahead } },
})

/** The window of "me", and the game as the other window runs it. */
const startAt = (place: Place, change?: Partial<GameState>) => {
  let state = stateWith(place, change)
  let number = 0
  const prediction = createPrediction(innWorld, answerOf(state), "me")
  const { step, receive, shown, walked } = prediction
  return {
    receive,
    shown,
    walked,
    /** Has the player do so in a step each. */
    do: (...inputs: PlayerInput[]) =>
      inputs.forEach((input) => step({ input, number: (number += 1) })),
    /** What the rules make of inputs, with those before. */
    run(...inputs: PlayerInput[]) {
      for (const input of inputs) state = tick(innWorld, state, { me: input })
      return state
    },
    now: () => shown().current,
  }
}

it("walks at once, as the rules will have it", () => {
  const me = startAt(start)
  expect(me.shown()).toEqual({ previous: start, current: start })
  me.do(right)
  const next = { ...start, x: start.x + playerSpeed }
  expect(me.shown()).toEqual({ previous: start, current: next })
  me.do(left)
  expect(me.shown()).toEqual({ previous: next, current: start })
  me.do(NO_INPUT)
  expect(me.shown()).toEqual({ previous: start, current: start })
})

it("changes nothing when the answers are as it thought", () => {
  const me = startAt(start)
  const inputs = [right, right, left, NO_INPUT, right, right, right]
  me.do(...inputs)
  const shown = me.shown()
  inputs.forEach((input, index) => {
    me.receive(answerOf(me.run(input), index + 1))
    expect(me.shown()).toEqual(shown)
  })
  me.do(right)
  expect(me.now()).toEqual(placeIn(me.run(right)))
})

describe("when the answer is another", () => {
  it("shows nothing of it at once, and then little by little", () => {
    const me = startAt(start)
    me.do(right, right, right)
    const shown = me.shown()
    // One of them was skipped.
    me.receive(answerOf(me.run(right, right), 3))
    expect(me.shown()).toEqual(shown)
    const wanted = start.x + 2 * playerSpeed
    for (let before = me.now().x - wanted; before > 0;) {
      me.do(NO_INPUT)
      const now = me.now().x - wanted
      expect(now).toBeLessThan(before)
      expect(before - now).toBeLessThan(playerSpeed / 4)
      before = now
    }
    me.do(right)
    expect(me.now()).toEqual(placeIn(me.run(right)))
  })

  it("has them walk a little faster or slower meanwhile", () => {
    const me = startAt(start)
    me.do(right, right, right)
    me.receive(answerOf(me.run(right, right, right, right), 3))
    for (let i = 0; i < 20; i += 1) {
      me.do(right)
      const { previous, current } = me.shown()
      expect(current.x - previous.x).toBeGreaterThanOrEqual(playerSpeed)
      expect(current.x - previous.x).toBeLessThan(playerSpeed * 1.25)
    }
    expect(me.now().x).toBe(start.x + 24 * playerSpeed)
  })

  it("jumps there if it is far, or in another room", () => {
    for (const place of [
      { ...start, x: start.x + 3 * CONFIG.unitsPerTile },
      innWorld.guestRooms["room-3"].interiorEntrance,
    ]) {
      const me = startAt(start)
      me.do(right)
      me.receive(answerOf(stateWith(place), 1))
      expect(me.shown()).toEqual({ previous: place, current: place })
    }
  })

  it("never shows them in furniture on the way", () => {
    const { hallway } = innWorld.rooms
    const [chest] = hallway.furniture
    const reach = CONFIG.playerHalfSize + 1
    const x = chest.x - reach - 4 * playerSpeed
    /** They walk by in front of it, and not against it, as they thought. */
    const inFront = { x, y: chest.y + chest.height + reach }
    const me = startAt({ ...inFront, y: inFront.y - 1500 })
    me.receive(answerOf(stateWith(inFront)))
    for (let i = 0; i < 30; i += 1) {
      me.do(right)
      expect(isStuck(me.now(), hallway, CONFIG)).toBe(false)
    }
    expect(me.now()).toEqual({ ...inFront, x: x + 30 * playerSpeed })
  })

  it("slides them along furniture that is in the way", () => {
    const [chest] = innWorld.rooms.hallway.furniture
    const reach = CONFIG.playerHalfSize + 1
    const corner = { x: chest.x - reach, y: chest.y + chest.height + reach }
    // Past the front of it, and up along its side.
    for (const { from, off, way, along, across } of [
      {
        from: { x: corner.x - 600, y: corner.y },
        off: { x: -1500, y: -1500 },
        way: right,
        along: "x",
        across: "y",
      },
      {
        from: { x: corner.x, y: corner.y - 400 },
        off: { x: 1500, y: 800 },
        way: { ...NO_INPUT, moveY: -1 },
        along: "y",
        across: "x",
      },
    ] as const) {
      const place = from
      const shown = { ...place, x: from.x + off.x, y: from.y + off.y }
      expect(isStuck(shown, innWorld.rooms.hallway, CONFIG)).toBe(false)
      const me = startAt(shown)
      me.receive(answerOf(stateWith(place)))
      const rule = startAt(place)
      let slid = 0
      for (let i = 0; i < 8; i += 1) {
        me.do(way)
        rule.do(way)
        const [now, wanted] = [me.now(), rule.now()]
        if (now[across] === wanted[across] && now[along] !== wanted[along]) {
          slid += 1
        }
      }
      expect(slid).toBeGreaterThan(0)
    }
  })

  it("tells what they walked themselves, without that", () => {
    const me = startAt(start)
    me.do(right, right, right)
    const { previous, current } = me.walked()
    expect(current.x - previous.x).toBe(playerSpeed)
    me.receive(answerOf(me.run(right, right), 3))
    expect(me.walked()).toEqual({ previous, current })
    me.do(NO_INPUT)
    expect(me.shown().current).not.toEqual(me.shown().previous)
    expect(me.walked()).toEqual({ previous: current, current })
    me.do(right)
    expect(me.walked().current.x).toBe(current.x + playerSpeed)
    // They stand, when they are put somewhere else.
    me.receive(
      answerOf(
        stateWith({ ...start, x: start.x + 4 * CONFIG.unitsPerTile }),
        5,
      ),
    )
    expect(me.walked().previous).toEqual(me.walked().current)
  })
})

it("forgets what had no answer for ten seconds", () => {
  const me = startAt(start)
  me.do(...Array<PlayerInput>(12).fill(right))
  me.do(...Array<PlayerInput>(200).fill(NO_INPUT))
  me.receive(answerOf(stateWith(start)))
  expect(me.now()).toEqual(start)
})

describe("when the other window walked on before inputs came", () => {
  const walkedOn: PlayerInput = { ...right, isLate: true }

  it("doesn't walk those again", () => {
    const me = startAt(start)
    me.do(right, right, right, right)
    const shown = me.shown()
    me.receive(answerOf(me.run(right, walkedOn, walkedOn), 1, 2))
    expect(me.shown()).toEqual(shown)
    me.do(right)
    expect(me.now().x).toBe(start.x + 5 * playerSpeed)
  })

  it("does all they did from the first thing it didn't know of", () => {
    const me = startAt(start)
    me.do(right, right, left, right)
    me.receive(answerOf(me.run(right, walkedOn, walkedOn), 1, 2))
    for (let i = 0; i < 30; i += 1) me.do(NO_INPUT)
    // It went one step too far, as it will find out.
    expect(me.now().x).toBe(start.x + 3 * playerSpeed)
  })

  it("waits for the player to get there, if it is ahead of them", () => {
    const me = startAt(start)
    me.do(right, right)
    const shown = me.shown()
    me.receive(answerOf(me.run(right, right, walkedOn, walkedOn), 2, 2))
    expect(me.shown()).toEqual(shown)
    for (let steps = 3; steps < 7; steps += 1) {
      me.do(right)
      expect(me.now().x).toBe(start.x + steps * playerSpeed)
    }
    const other = startAt(start)
    other.do(right)
    other.receive(answerOf(other.run(right, walkedOn), 1, 1))
    for (let i = 0; i < 30; i += 1) other.do(NO_INPUT)
    expect(other.now().x).toBe(start.x + 2 * playerSpeed)
  })
})

const press: PlayerInput = {
  ...{ ...NO_INPUT, interactPressed: true, interactHeld: true },
}

describe("at a door", () => {
  const { hallwayEntrance } = innWorld.guestRooms["room-3"]
  const id = "hallway/room-3"
  const door = innWorld.rooms.hallway.doors.find(
    ({ to }) => to.room === "room-3",
  )!
  const up: PlayerInput = { ...NO_INPUT, moveY: -1 }
  const steps = (way: PlayerInput, count: number) =>
    Array<PlayerInput>(count).fill(way)
  /** The game with the door open, and the player there. */
  const opened = (place: Place) => {
    const { doors } = stateWith(place)
    return stateWith(place, { doors: { ...doors, [id]: true } })
  }
  /** Just within reach of it, from the left, as a cabinet is on its right. */
  const edge = {
    ...{ ...hallwayEntrance, x: door.x - CONFIG.reach },
    y: door.y + door.height,
  }
  const outOfReach = { ...edge, x: edge.x - playerSpeed }
  /**
   * The game as the answer to the first press there has it: the player talks to
   * the guest, who has come up to them, so it goes on as they walk.
   */
  const talkingAt = (place: Place) => {
    const talk = { guest: "soaked-guest", line: "needsRoom", since: 0 } as const
    const state = stateWith(place)
    const [bob, self] = state.players
    const guests = state.guests.map((guest) =>
      guest.id === talk.guest ? { ...guest, place } : guest,
    )
    return { ...state, guests, players: [bob, { ...self, talk }] }
  }
  const runFrom = (state: GameState, ...inputs: PlayerInput[]) =>
    inputs.reduce((now, input) => tick(innWorld, now, { me: input }), state)
  /** From the edge: over to the doorway, and up through it into the room. */
  const throughIt = [...steps(right, 11), ...steps(up, 10)]
  /** A step and a half from the room, in the hallway's half of the doorway. */
  const inDoorway = { x: hallwayEntrance.x, y: door.y - 700 }

  it("opens it at once, walks through it, and comes back", () => {
    const me = startAt(hallwayEntrance)
    const inputs = [press, ...steps(up, 14), NO_INPUT, ...steps(down, 14)]
    const places = inputs.map((input) => {
      me.do(input)
      return me.now()
    })
    const rooms = places.map((place) => roomAt(innWorld, place))
    expect(rooms[0]).toBe("hallway")
    expect(rooms[15]).toBe("room-3")
    expect(rooms.at(-1)).toBe("hallway")
    expect(places[0]).toEqual(hallwayEntrance)
    expect(places.at(-1)).toEqual(hallwayEntrance)
    const shown = me.shown()
    inputs.forEach((input, index) => {
      me.receive(answerOf(me.run(input), index + 1))
      expect(me.shown()).toEqual(shown)
    })
  })

  it.each([
    ["hallway", "lobby-door", "lobby", right],
    ["lobby", "hallway-door", "hallway", left],
    ["manager-room", "entrance", "lobby", down],
  ])("goes from the %s by its %s into the %s", (from, marker, to, way) => {
    const me = startAt(innWorld.rooms[from].markers[marker])
    const inputs = [press, NO_INPUT, ...steps(way, 16)]
    me.do(...inputs)
    const shown = me.shown()
    expect(roomAt(innWorld, shown.current)).toBe(to)
    inputs.forEach((input, index) => {
      me.receive(answerOf(me.run(input), index + 1))
      expect(me.shown()).toEqual(shown)
    })
  })

  it("shows them put right little by little in its doorway too", () => {
    const below = { ...inDoorway, y: inDoorway.y + playerSpeed }
    const me = startAt(inDoorway, opened(inDoorway))
    me.receive(answerOf(opened(below)))
    expect(me.now()).toEqual(inDoorway)
    for (let before = below.y - me.now().y; before > 0;) {
      me.do(NO_INPUT)
      const now = below.y - me.now().y
      expect(now).toBeLessThan(before)
      expect(before - now).toBeLessThan(playerSpeed / 4)
      before = now
    }
  })

  it("stays in the room it walked into until that step has its answer", () => {
    const me = startAt(inDoorway, opened(inDoorway))
    me.do(up, up, right)
    const shown = me.shown()
    expect(roomAt(innWorld, shown.current)).toBe("room-3")
    // From there it wouldn't have walked in.
    const back = { ...inDoorway, y: inDoorway.y + playerSpeed }
    me.receive(answerOf(opened(back), 1))
    me.receive(answerOf(opened(back), 1))
    expect(me.shown()).toEqual(shown)
    me.receive(answerOf(opened(back), 2))
    expect(me.now()).toEqual({ ...back, x: back.x + playerSpeed })
  })

  it("keeps a talker in the room they walked into until that step has its answer", () => {
    /** The door open, and the player there talking to the guest beside it. */
    const talkingAt = (place: Place) => {
      const state = opened(place)
      const talk = {
        guest: "soaked-guest",
        line: "needsRoom",
        since: 0,
      } as const
      const [bob, self] = state.players
      return {
        ...state,
        guests: state.guests.map((guest) => ({ ...guest, place: inDoorway })),
        players: [bob, { ...self, talk }],
      }
    }
    const me = startAt(inDoorway, talkingAt(inDoorway))
    me.do(up, up, right)
    const shown = me.shown()
    expect(roomAt(innWorld, shown.current)).toBe("room-3")
    const back = { ...inDoorway, y: inDoorway.y + playerSpeed }
    me.receive(answerOf(talkingAt(back), 1))
    me.receive(answerOf(talkingAt(back), 1))
    expect(me.shown()).toEqual(shown)
    me.receive(answerOf(talkingAt(back), 2))
    expect(me.now()).toEqual({ ...back, x: back.x + playerSpeed })
  })

  it("opens it late if it turns out that it was near enough", () => {
    const me = startAt(outOfReach)
    me.do(NO_INPUT, press, ...throughIt)
    expect(roomAt(innWorld, me.now())).toBe("hallway")
    me.receive(answerOf(stateWith(edge), 1))
    expect(roomAt(innWorld, me.now())).toBe("room-3")
  })

  it("opens it with a later press if the first did nothing", () => {
    const me = startAt(edge)
    me.do(press, NO_INPUT, press, ...throughIt)
    expect(roomAt(innWorld, me.now())).toBe("hallway")
    me.receive(answerOf(stateWith(edge), 1))
    expect(roomAt(innWorld, me.now())).toBe("room-3")
  })

  it("opens it too if an earlier press started a conversation", () => {
    const me = startAt(outOfReach)
    me.do(press, right, press, ...throughIt)
    expect(roomAt(innWorld, me.now())).toBe("room-3")
    const talking = talkingAt(outOfReach)
    me.receive(answerOf(talking, 1))
    expect(roomAt(innWorld, me.now())).toBe("room-3")
    expect(me.now()).toEqual(
      placeIn(runFrom(talking, right, press, ...throughIt)),
    )
  })

  it("opens none if the report came before that press", () => {
    const me = startAt(hallwayEntrance)
    me.do(NO_INPUT, press, ...steps(up, 14))
    expect(roomAt(innWorld, me.now())).toBe("room-3")
    const state = stateWith(hallwayEntrance)
    const [bob, self] = state.players
    const { closeSteps } = CONFIG
    const reading = { ...state, players: [bob, { ...self, reads: closeSteps }] }
    me.receive(answerOf(reading, 1))
    expect(me.now()).toEqual(hallwayEntrance)
  })

  it("comes into the room right where the rules say, though a bit off", () => {
    const me = startAt(hallwayEntrance, opened(hallwayEntrance))
    const off = { ...hallwayEntrance, x: hallwayEntrance.x + 600 }
    me.receive(answerOf(opened(off)))
    me.do(...steps(up, 14))
    expect(me.now()).toEqual({ ...off, y: off.y - 14 * playerSpeed })
    expect(roomAt(innWorld, me.now())).toBe("room-3")
  })

  it("closes no door that it never opened", () => {
    const me = startAt(edge)
    me.do(press, NO_INPUT, press, ...throughIt)
    expect(roomAt(innWorld, me.now())).toBe("hallway")
    const talking = talkingAt(edge)
    me.receive(answerOf(talking, 1))
    expect(me.now()).toEqual(placeIn(runFrom(talking, press, ...throughIt)))
  })
})

describe("in a conversation", () => {
  const { desk } = innWorld
  const byGuest = { ...desk, x: desk.x - CONFIG.unitsPerTile }

  it("walks on from the press that starts it, as the rules will have it", () => {
    const me = startAt(byGuest)
    const inputs = [right, press, right, right]
    me.do(...inputs)
    const shown = me.shown()
    expect(shown.current).toEqual({
      ...shown.previous,
      x: shown.previous.x + playerSpeed,
    })
    const answers = inputs.map((input) => me.run(input))
    expect(answers[1].players[1].talk).toBeDefined()
    expect(answers[3].players[1].talk).toEqual(answers[1].players[1].talk)
    answers.forEach((state, index) => me.receive(answerOf(state, index + 1)))
    expect(me.shown()).toEqual(shown)
  })

  it("starts one across the desk, as from anywhere else", () => {
    const [counter] = innWorld.rooms.lobby.furniture
    // Behind it, with no guest within the reach of everything else
    const me = startAt({ ...byGuest, y: counter.y - 2 * CONFIG.playerHalfSize })
    const inputs = [right, press, right, left]
    me.do(...inputs)
    const shown = me.shown()
    expect(shown.current).toEqual({ ...me.now(), x: byGuest.x + playerSpeed })
    expect(shown.previous).toEqual({
      ...me.now(),
      x: byGuest.x + 2 * playerSpeed,
    })
    const answers = inputs.map((input) => me.run(input))
    expect(answers[1].players[1].talk?.guest).toBe("soaked-guest")
    answers.forEach((state, index) => me.receive(answerOf(state, index + 1)))
    expect(me.shown()).toEqual(shown)
  })

  it.each([right, { ...right, moveY: -1 } as const])(
    "eases someone who talks to where the answer says, as anyone who walks",
    (way) => {
      const me = startAt(byGuest)
      me.do(way, way, press, right)
      const shown = me.shown()
      // One step was skipped.
      const talking = me.run(way, press)
      expect(talking.players[1].talk).toBeDefined()
      me.receive(answerOf(talking, 3))
      expect(me.shown()).toEqual(shown)
      const still = Array<PlayerInput>(30).fill(NO_INPUT)
      me.do(...still)
      expect(me.now()).toEqual(placeIn(me.run(right, ...still)))
    },
  )
})

it("stays where it is in the opening scene, whatever it thinks comes next", () => {
  const me = startAt(start, { playFrom: null })
  // Player 1 has asked to skip it.
  const scene = me.run()
  const [bob, self] = scene.players
  const players = [{ ...bob, skips: true as const }, self]
  me.receive(answerOf({ ...scene, players }))
  me.do(press, right, right)
  expect(me.shown()).toEqual({ previous: start, current: start })
  me.receive(answerOf({ ...scene, playFrom: 1 }, 1))
  me.do(right)
  expect(me.now().x).toBeGreaterThan(start.x)
  for (let i = 0; i < 30; i += 1) me.do(NO_INPUT)
  expect(me.now().x).toBe(start.x + 3 * playerSpeed)
})

it("leaves the night to the window that runs the game", () => {
  const { from, nightSteps } = CONFIG.bedtime
  const bed = innWorld.rooms["manager-room"].markers["by-bed"]
  const step = stepsIn(from - CONFIG.startMinute, CONFIG)
  const { players } = stateWith(bed)
  const asleep = {
    ...stateWith(bed, { step }),
    players: players.map((each) => ({ ...each, inBed: 0 })),
  }
  const fixtures = new Proxy(asleep.fixtures, {
    get() {
      throw new Error("It ran the rules")
    },
  })
  const me = createPrediction(innWorld, answerOf({ ...asleep, fixtures }), "me")
  me.step({ input: right, number: 1 })
  expect(me.shown().current).toEqual(bed)
  expect(tick(innWorld, asleep, {}).step).toBe(step + nightSteps)
})

it("walks through a wing that opens during the game", () => {
  const { markers } = grownInn.rooms[wing.hallway]
  const place: Place = { ...Object.values(markers)[0] }
  const players = [{ id: "me", place }]
  const before = innWithWing(DAY_OPENED, null)
  const prediction = createPrediction(
    ...([
      innWorld,
      answerOf({ ...before, players: [{ id: "me", place: start }] }),
      "me",
    ] as const),
  )
  prediction.receive(answerOf({ ...grownState, players }))
  prediction.step({ input: right, number: 1 })
  expect(prediction.shown().current.x).toBeGreaterThan(place.x)
})

it("walks on over stairs, each step as far as the one before", () => {
  const [{ stairs }] = stairsUpIn(tallInn)
  const { x, y } = middleOf(stairs.steps)
  const from = { x: x + 3 * playerSpeed, y }
  const state: GameState = {
    ...tallState,
    players: [{ id: "me", place: from }],
  }
  const me = createPrediction(grownInn, answerOf(state), "me")
  const steps = Array.from({ length: 6 }, (_, i) => {
    me.step({ input: left, number: i + 1 })
    const { previous, current } = me.walked()
    return { x: current.x - previous.x, y: current.y - previous.y }
  })
  const { current } = me.shown()
  expect(roomAt(tallInn, current)).not.toBe(roomAt(tallInn, from))
  expect(new Set(steps.map(({ x, y }) => `${x} ${y}`)).size).toBe(1)
})
