// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { InputSource } from "@/src/session/controls"
import { placeBetween } from "@/src/render/smoothing"
import { startSeat, type Seat, type SeatView } from "@/src/session/seat"
import { createEars } from "@/src/session/sounds"
import { NO_INPUT, type PlayerInput } from "@/src/sim/input"
import { CONFIG } from "@/src/sim/config"
import { DIALOGUE, type LineId } from "@/src/sim/dialogue"
import { interactionsOf } from "@/src/sim/interaction"
import { randomBelow, seedRandom } from "@/src/sim/random"
import { innWorld } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { litterIn } from "@/src/sim/litter"
import { tick } from "@/src/sim/tick"
import { roomAt, type Door, type Place, type Point } from "@/src/sim/world"
import { isStuck, walk } from "@/src/sim/walking"
import { createFakeNetwork } from "../net/fakeNetwork"

/*
 * Two windows play over the real transport for two computers, on a network that
 * the test slows down. They go by the page's own frames and timers, all fake.
 */

let net: ReturnType<typeof createFakeNetwork>
let stops: (() => void)[]
beforeEach(() => {
  vi.useFakeTimers()
  net = createFakeNetwork()
  stops = []
})
afterEach(() => {
  stops.forEach((stop) => stop())
  vi.useRealTimers()
})

const pass = async (ms: number) => void (await vi.advanceTimersByTimeAsync(ms))

/** A window that plays as a seat, as src/newGame.ts does. */
const openWindow = (seat: Seat) => {
  let view: SeatView | undefined
  let input: PlayerInput = NO_INPUT
  /** Has the player go about by themselves, a step at a time. */
  let bot: ((state: GameState) => PlayerInput) | undefined
  const heard: string[] = []
  const states: GameState[] = []
  const controls: InputSource = {
    ...{ update() {}, release() {} },
    takeInput() {
      if (bot) return bot(view!.game!.getFrame().current)
      const taken = input
      input = { ...input, interactPressed: false }
      return taken
    },
  }
  const stop = startSeat({
    ...{ seat, controls, seed: () => 7, scene: true },
    claim: async () => () => {},
    openTransport: () => net.openTransport(),
    onChange(next) {
      if (next.game && next.game !== view?.game) {
        next.game.watch((state) => states.push(state))
        next.game.watch(
          createEars({
            ...{ world: innWorld, playerId: `p${seat}` },
            play: (sound) => heard.push(sound),
            hush: () => heard.push("hush"),
          }),
        )
        next.game.start()
      }
      view = next
    },
  })
  stops.push(() => {
    view?.game?.stop()
    stop()
  })
  return {
    heard,
    states,
    status: () => view?.status,
    last: () => states.at(-1)!,
    frame: () => view!.game!.getFrame(),
    /** Where this window's own player is drawn now. */
    drawn() {
      const frame = view!.game!.getFrame()
      const { previous, current, alpha, ownAlpha = alpha } = frame
      const [from, to] = [previous, current].map(
        ({ players }) => players[seat - 1].place,
      )
      return placeBetween(from, to, ownAlpha)
    },
    do: (next: Partial<PlayerInput>) => (input = { ...NO_INPUT, ...next }),
    follow: (next: typeof bot) => (bot = next),
  }
}

/** Both windows, linked, as the first state is on its way to window 2. */
const openBoth = async (delayMs: number) => {
  const one = openWindow(1)
  await pass(100)
  net.network.delayMs = delayMs
  const two = openWindow(2)
  while (one.states.length === 0) await pass(10)
  await pass(delayMs + 20)
  return { one, two }
}

const SCENE_SOUNDS = [
  ...["bell", "thunderclap", "bell", "bell", "thunderclap"],
  ...["buzz", "buzz", "hush"],
]

it.each([0, 50, 400])(
  "shows both the whole opening scene over a link of %i ms",
  async (delayMs) => {
    const { one, two } = await openBoth(delayMs)
    expect(two.states[0]).toEqual(one.states[0])
    expect(two.states[0]).toMatchObject({ step: 0, playFrom: null })
    await pass(25_000 + delayMs)
    for (const each of [one, two]) {
      expect(each.heard.slice(0, 8)).toEqual(SCENE_SOUNDS)
      expect(each.last().playFrom).toBe(470)
    }
  },
)

it("has both skip the scene, and play, over a link of 400 ms", async () => {
  const { one, two } = await openBoth(400)
  one.do({ interactPressed: true })
  await pass(1000)
  expect(two.last().players[0].skips).toBe(true)
  expect(two.last().playFrom).toBeNull()
  // It holds on, and walks off before it can see that play has begun.
  two.do({ interactPressed: true, interactHeld: true, moveX: 1 })
  await pass(1500)
  for (const each of [one, two]) {
    const { playFrom, players } = each.last()
    expect(playFrom).toBeGreaterThan(0)
    expect(playFrom).toBeLessThan(60)
    const [start, now] = [each.states[0].players[1], players[1]]
    expect(now.place.x).toBeGreaterThan(start.place.x)
    expect(players[0].place).toEqual(each.states[0].players[0].place)
    expect(each.heard).toEqual(["bell", "hush"])
  }
})

it("doesn't fall further and further behind on a narrow link", async () => {
  const { one, two } = await openBoth(50)
  // Two thirds of what every state would take
  const size = JSON.stringify(one.last()).length
  net.network.bytesPerSecond = (size * 20 * 2) / 3
  const { length } = two.states
  await pass(30_000)
  expect(one.last().step - two.last().step).toBeLessThan(15)
  expect(two.states.length - length).toBeGreaterThan(300)
  expect(two.status()).toBe("playing")
  const steps = two.states.map(({ step }) => step)
  expect(steps).toEqual(steps.toSorted((a, b) => a - b))
})

it("goes on over a link whose delay jumps about", async () => {
  const { one, two } = await openBoth(50)
  for (let i = 0; i < 40; i += 1) {
    net.network.delayMs = [50, 300, 120, 600][i % 4]
    await pass(130)
  }
  net.network.delayMs = 50
  await pass(700)
  expect(one.last().step - two.last().step).toBeLessThan(4)
  expect(two.states.map(({ step }) => step)).toEqual(
    two.states.map((_, index) => index),
  )
  expect(two.heard.slice(0, 2)).toEqual(["bell", "thunderclap"])
})

/** Both windows once play has begun, in the manager's room. */
const openPlaying = async (delayMs: number) => {
  const { one, two } = await openBoth(delayMs)
  for (const each of [one, two]) each.do({ interactPressed: true })
  await pass(2 * delayMs + 1000)
  expect(two.last().playFrom).not.toBeNull()
  return { one, two }
}

it.each([0, 400])(
  "moves the player in window 2 as soon as in window 1, over %i ms",
  async (delayMs) => {
    const { one, two } = await openPlaying(delayMs)
    for (const each of [one, two]) {
      const start = each.drawn()
      each.do({ moveX: 1 })
      let waited = 0
      for (; each.drawn().x === start.x; waited += 10) await pass(10)
      expect(waited).toBeLessThanOrEqual(80)
    }
  },
)

const roomOf = (place: Place) => roomAt(innWorld, place)

const diceOf = (seed: number) => {
  let random = seedRandom(seed)
  return (sides: number) => {
    const { value, random: next } = randomBelow(random, sides)
    random = next
    return value
  }
}

/**
 * Goes out behind the desk and up to the guest across it, and walks on east
 * once they press there.
 */
const callerFor = (
  id: string,
  onPress: () => void = () => {},
  isTime = () => true,
) => {
  let hasPressed = false
  return (state: GameState): PlayerInput => {
    const me = state.players.find((each) => each.id === id)!
    const { tap } = interactionsOf(innWorld, state, me, CONFIG)
    const east = { ...NO_INPUT, moveX: 1 } as const
    if (hasPressed) return east
    if (roomOf(me.place) === "lobby" && tap?.kind === "talk") {
      if (!isTime()) return NO_INPUT
      hasPressed = true
      onPress()
      return { ...east, interactPressed: true }
    }
    if (roomOf(me.place) === "lobby") return east
    if (tap?.kind === "door") return { ...NO_INPUT, interactPressed: true }
    const [door] = innWorld.rooms[roomOf(me.place)].doors
    return stepTo(aimFor(me.place, door), me.place)
  }
}

const TILE = CONFIG.unitsPerTile

const isSame = (one: Place, other: Place) =>
  one.x === other.x && one.y === other.y

/** Where to walk next for a door: in the lobby, the desk may be in the way. */
const aimFor = (place: Place, { to, ...door }: Door): Point => {
  const { x, y } = place
  const map = roomOf(place)
  // Right up to it, or else before it: between the cabinets one would get stuck.
  const depth = map === "lobby" || door.facing ? 0.5 : 1.75
  const before = {
    x: door.x + door.width / 2,
    y: door.y + depth * door.height,
  }
  if (map !== "lobby") return before
  const [desk] = innWorld.rooms.lobby.furniture
  const pastEnd = desk.x + desk.width + CONFIG.playerHalfSize
  const lane = desk.y + 2 * TILE
  const isInFront = y > desk.y + desk.height
  if (isInFront === (to.room === "hallway")) return before
  if (x >= pastEnd) return isInFront ? before : { x, y: lane }
  // Out from among the chairs first, and then along the desk
  if (y > lane + TILE / 2) {
    return { x: Math.min(x, innWorld.rooms.lobby.x + 4 * TILE), y: lane }
  }
  return { x: pastEnd + TILE, y: isInFront ? y : desk.y - TILE }
}

const directionOf = (value: number) => Math.sign(value) as -1 | 0 | 1

/** A step on the way to a spot. */
const stepTo = (aim: Point, place: Place): PlayerInput => {
  const [moveX, moveY] = [aim.x - place.x, aim.y - place.y].map((each) =>
    Math.abs(each) < CONFIG.playerSpeed ? 0 : directionOf(each),
  )
  return { ...NO_INPUT, moveX, moveY }
}

/**
 * Goes from room to room, a bit about in each, and tells of every step. They
 * turn the guest away if they come to talk to them by mistake.
 */
const wanderer = (
  id: string,
  seed: number,
  onStep: (state: GameState, input: PlayerInput) => void = () => {},
) => {
  const roll = diceOf(seed)
  const about: PlayerInput[] = []
  let heard: LineId | null = null
  let door = 0
  const decide = (state: GameState): PlayerInput => {
    const next = about.shift()
    if (next) return next
    const me = state.players.find((each) => each.id === id)!
    // Once all is done, they close the report and go on.
    if (me.reads !== undefined) return { ...NO_INPUT, choice: "playOn" }
    const line = me.talk?.line ?? null
    if (line) {
      const isNew = line !== heard
      heard = line
      if (!isNew) return NO_INPUT
      const choice = DIALOGUE[line].choices.at(-1)?.id ?? null
      return { ...NO_INPUT, choice, interactPressed: choice === null }
    }
    heard = null
    const { doors } = innWorld.rooms[roomOf(me.place)]
    const to = doors[door % doors.length]
    const { tap } = interactionsOf(innWorld, state, me, CONFIG)
    const way = stepTo(aimFor(me.place, to), me.place)
    // A step back from some doors, E is for the guest at the desk.
    const isThere = isSame(walk(innWorld, me, way, CONFIG).place, me.place)
    if (tap?.kind !== "door" || tap.door !== to || !isThere) return way
    door = roll(3)
    for (let i = 0; i < 4; i += 1) {
      const [x, y] = [directionOf(roll(3) - 1), directionOf(roll(3) - 1)]
      const way = { ...NO_INPUT, moveX: x, moveY: y }
      about.push(...Array<PlayerInput>(3 + roll(6)).fill(way))
    }
    return { ...way, interactPressed: true }
  }
  return (state: GameState) => {
    const input = decide(state)
    onStep(state, input)
    return input
  }
}

const DELAYS = [0, 50, 150, 400]

it.each(DELAYS)(
  "never corrects the player in window 2 over a steady %i ms",
  async (delayMs) => {
    const { one, two } = await openPlaying(delayMs)
    one.follow(wanderer("p1", 1))
    let alone: GameState | undefined
    const rooms = new Set<string>()
    two.follow(
      wanderer("p2", 2, (state, input) => {
        alone ??= state
        const { place } = state.players[1]
        rooms.add(roomOf(place))
        // The same as if the game ran right here.
        expect(place).toEqual(alone.players[1].place)
        alone = tick(innWorld, alone, { p2: input })
      }),
    )
    await pass(60_000)
    expect(rooms.size).toBe(5)
  },
)

it.each(DELAYS)(
  "hardly ever corrects them when %i ms become more and less",
  async (delayMs) => {
    const { one, two } = await openPlaying(delayMs)
    const roll = diceOf(5)
    one.follow(wanderer("p1", 1))
    let alone: GameState | undefined
    const steps = { all: 0, off: 0 }
    two.follow(
      wanderer("p2", 2, (state, input) => {
        alone ??= state
        const [{ place }, wanted] = [state.players[1], alone.players[1].place]
        const off = Math.hypot(place.x - wanted.x, place.y - wanted.y)
        expect(roomOf(place)).toBe(roomOf(wanted))
        expect(off).toBeLessThanOrEqual(CONFIG.playerSpeed)
        steps.all += 1
        if (off > 0) steps.off += 1
        alone = tick(innWorld, alone, { p2: input })
      }),
    )
    for (let time = 0; time < 60_000; time += 20) {
      net.network.delayMs = delayMs + roll(30 + delayMs / 2)
      await pass(20)
    }
    expect(steps.all).toBeGreaterThan(1100)
    expect(steps.off).toBeLessThan(steps.all / 20)
  },
)

it("has the player in window 2 hear what is in the room they see", async () => {
  const { two } = await openPlaying(400)
  let apart = 0
  const wander = wanderer("p2", 2)
  two.follow((state) => {
    const input = wander(state)
    const me = state.players[1]
    // In room 2, they first pick up what lies not far from the door.
    const [bottle] = litterIn(innWorld, state, roomOf(me.place)).filter(
      ({ kind }) => kind === "bottle",
    )
    if (!bottle) return input
    const { tap } = interactionsOf(innWorld, state, me, CONFIG)
    const way = stepTo(bottle, me.place)
    return { ...way, interactPressed: tap?.kind === "pickUp" }
  })
  for (let time = 0; time < 60_000; time += 10) {
    await pass(10)
    const [seen, told] = [two.drawn(), two.last().players[1].place]
    apart = roomOf(seen) === roomOf(told) ? 0 : apart + 10
    // It is told with the next state.
    expect(apart).toBeLessThan(80)
  }
  expect(new Set(two.heard)).toContain("rustle")
})

it.each(DELAYS)(
  "puts the player right over %i ms, more or less, with half seconds lost",
  async (delayMs) => {
    const { one, two } = await openPlaying(delayMs)
    const roll = diceOf(3)
    one.follow(wanderer("p1", 1))
    /** The steps in which they came into a room, and those that went wrong. */
    let doors = 0
    const wrong: number[] = []
    let step = 0
    let pressed = -Infinity
    let before: Place | undefined
    two.follow(
      wanderer("p2", 2, (state, input) => {
        const { place } = state.players[1]
        const from = before ?? place
        step += 1
        const isOther = roomOf(from) !== roomOf(place)
        const far = Math.hypot(place.x - from.x, place.y - from.y)
        if (isOther && pressed === step - 1) doors += 1
        else if (isOther || far > 2 * CONFIG.playerSpeed) wrong.push(step)
        expect(isStuck(place, innWorld.rooms[roomOf(place)], CONFIG)).toBe(
          false,
        )
        if (input.interactPressed) pressed = step
        before = place
      }),
    )
    for (let time = 0; time < 60_000; time += 20) {
      net.network.delayMs = delayMs + roll(30 + delayMs / 2)
      // Long enough for something to be sent.
      if (time % 7000 < 60) net.network.delayMs += 500
      await pass(20)
    }
    expect(doors).toBeGreaterThan(15)
    // Once in a while the other window says no. They are put back once then.
    expect(wrong.length).toBeLessThan(5)
    for (const [index, at] of wrong.slice(1).entries())
      expect(at - wrong[index]).toBeGreaterThan(20)
    net.network.delayMs = delayMs
    for (const each of [one, two]) {
      each.follow(undefined)
      each.do({})
    }
    await pass(3000)
    expect(two.drawn()).toEqual(one.last().players[1].place)
  },
)

describe("pressing E twice at a door", () => {
  /** Walks by these rooms up to a door, and gives the rooms seen from there. */
  const roomsSeen = async (delayMs: number, way: readonly string[]) => {
    const { one, two } = await openPlaying(delayMs)
    // Or a press would be to talk to the guest themself
    one.follow(callerFor("p1"))
    let isThere = false
    const last = way[way.length - 1]
    two.follow((state) => {
      const me = state.players[1]
      const to = way[way.indexOf(roomOf(me.place)) + 1] ?? last
      const door = innWorld.rooms[roomOf(me.place)].doors.find(
        (each) => each.to.room === to,
      )!
      const input = stepTo(aimFor(me.place, door), me.place)
      if (!isSame(walk(innWorld, me, input, CONFIG).place, me.place)) {
        return input
      }
      if (to === last) isThere = true
      return { ...input, interactPressed: to !== last }
    })
    // Player 1 may still be on the way to the guest.
    const isTalking = () => one.last().players[0].talk !== undefined
    for (let time = 0; time < 20_000; time += 10) {
      if (isThere && isTalking()) break
      await pass(10)
    }
    await pass(2 * delayMs)
    expect([isThere, one.last().players[0].talk?.line]).toEqual([
      true,
      "needsRoom",
    ])
    two.follow(undefined)
    // A press can already show in the very next picture.
    const rooms = [roomOf(two.drawn())]
    two.do({ interactPressed: true })
    for (let time = 0; time < 2000 + 2 * delayMs; time += 10) {
      if (time === 100) two.do({ interactPressed: true })
      await pass(10)
      const room = roomOf(two.drawn())
      if (room !== rooms.at(-1)) rooms.push(room)
    }
    expect(two.drawn()).toEqual(one.last().players[1].place)
    return rooms
  }

  it.each(DELAYS)("shows each room once over %i ms", async (delayMs) => {
    const rooms = await roomsSeen(delayMs, ["manager-room", "lobby", "hallway"])
    expect(rooms).toEqual(["lobby", "hallway", "lobby"])
  })

  it.each(DELAYS)(
    "leads out behind the desk, and not back in, over %i ms",
    async (delayMs) => {
      const rooms = await roomsSeen(delayMs, ["manager-room", "lobby"])
      expect(rooms).toEqual(["manager-room", "lobby"])
    },
  )
})

it("tells pictures what its own player walks", async () => {
  const { two } = await openPlaying(50)
  two.do({ moveX: 1 })
  await pass(200)
  const { previous, current } = two.frame().ownWay!
  expect(current.x - previous.x).toBe(CONFIG.playerSpeed)
})

it("has them stand still once nothing comes any more", async () => {
  const { two } = await openPlaying(50)
  two.do({ moveX: 1, moveY: 1 })
  await pass(200)
  net.cutLinks()
  await pass(1200)
  expect(two.status()).toBe("lost")
  const place = two.drawn()
  for (let time = 0; time < 1000; time += 10) {
    await pass(10)
    expect(two.drawn()).toEqual(place)
  }
})

describe("with a guest over 400 ms", () => {
  it("stands still from the press on, and then talks", async () => {
    const { two } = await openPlaying(400)
    let pressed = 0
    two.follow(callerFor("p2", () => (pressed = Date.now())))
    while (!pressed) await pass(10)
    await pass(60)
    const place = two.drawn()
    expect(two.last().players[1].talk).toBeUndefined()
    for (let time = 0; time < 2000; time += 10) {
      await pass(10)
      expect(two.drawn()).toEqual(place)
    }
    expect(two.last().players[1].talk?.line).toBe("needsRoom")
  })

  it("walks on if player 1 was there first", async () => {
    const { one, two } = await openPlaying(400)
    let pressed = 0
    one.follow(callerFor("p1", undefined, () => pressed > 0))
    await pass(5000)
    two.follow(callerFor("p2", () => (pressed = Date.now())))
    while (!pressed) await pass(10)
    await pass(3000)
    expect(one.last().players[0].talk).toBeDefined()
    expect(two.last().players[1].talk).toBeUndefined()
    two.follow(undefined)
    two.do({})
    await pass(2000)
    expect(two.drawn()).toEqual(one.last().players[1].place)
  })
})
