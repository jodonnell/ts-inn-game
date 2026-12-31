// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { Connection, Transport } from "@/src/shared/net/connection"
import { VERSION } from "@/src/shared/net/hello"
import type { StateMessage } from "@/src/shared/net/messages"
import { createWindowTransport } from "@/src/shared/net/windows"
import type { InputSource } from "@/src/shared/session/devices"
import type { Game } from "@/src/shared/session/localGame"
import { startSeat, type Seat, type SeatView } from "@/src/shared/session/seat"
import { STEPS_PER_SECOND } from "@/src/shared/sim/pace"
import { NO_INPUT, type PlayerInput } from "@/src/shared/sim/input"
import { createFakeChannels } from "../net/fakeChannel"
import { fakeFrames, setVisibility } from "./fakeFrames"
import { fakeLink, statesIn } from "./fakeLink"
import { toyRules as rules, type ToyState } from "./toyGame"

const OTHER_VERSION = `not ${VERSION}`

const STEP_MS = 1000 / STEPS_PER_SECOND

const east = { moveX: 1 } as const
const press = { interactPressed: true, interactHeld: true } as const
const hold = { interactHeld: true } as const
const used = { input: 0, ahead: 0 }
const playerIn = ({ players }: ToyState, id: string) =>
  players.find((player) => player.id === id)!
/** How often the player of window 2 has pressed. */
const pressesIn = (state: ToyState) => playerIn(state, "p2").presses
const countIn = (state: ToyState, id: string) => playerIn(state, id).count

let channels: ReturnType<typeof createFakeChannels>
let windows: { stop: () => void }[]
beforeEach(() => {
  channels = createFakeChannels()
  windows = []
})
afterEach(() => {
  windows.forEach((each) => each.stop())
  setVisibility("visible")
})

/** A window that plays as a seat, as src/spotterGame.ts does. */
const openWindow = async (
  seat: Seat,
  {
    seed = 7,
    isFree = true,
    transport,
  }: {
    seed?: number
    isFree?: boolean
    transport?: Transport
  } = {},
) => {
  const frames = fakeFrames()
  const release = vi.fn()
  const views: SeatView<ToyState>[] = []
  let asked = 0
  /** What the player does next, and then does on and on. */
  let plan: Partial<PlayerInput>[] = []
  let always: Partial<PlayerInput> = {}
  const controls: InputSource = {
    update: () => {},
    takeInput() {
      asked += 1
      return { ...NO_INPUT, ...(plan.shift() ?? always) }
    },
    release: () => void (plan = []),
  }
  let shown: Game<ToyState> | null = null
  const stop = startSeat({
    seat,
    ...{ rules, seed: () => seed },
    controls,
    claim: async () => (isFree ? release : null),
    openTransport: () =>
      transport ?? createWindowTransport(channels.openChannel),
    onChange(view) {
      views.push(view)
      if (view.game === shown) return
      shown?.stop()
      shown = view.game
      shown?.start()
    },
    ...frames.options,
  })
  const each = {
    release,
    views,
    asked: () => asked,
    stop,
    pass: frames.pass,
    passUnseen: frames.passUnseen,
    passHeldUp: frames.passHeldUp,
    timers: frames.timers,
    status: () => views.at(-1)?.status,
    game: () => views.at(-1)!.game!,
    state: () => views.at(-1)!.game!.getFrame().current,
    do(next: Partial<PlayerInput>[], then: Partial<PlayerInput> = {}) {
      plan = next
      always = then
    },
  }
  windows.push(each)
  await Promise.resolve()
  await Promise.resolve()
  return each
}
type Opened = Awaited<ReturnType<typeof openWindow>>

/** Lets steps go by in both windows, drawing at 60 frames a second or so. */
const play = (steps: number, ...each: Opened[]) => {
  for (let i = 0; i < steps * 3; i += 1) {
    for (const one of each) {
      one.pass(STEP_MS / 3)
      channels.deliver()
    }
  }
}

const openBoth = async () => {
  const one = await openWindow(1)
  const two = await openWindow(2)
  channels.deliver()
  return { one, two }
}

describe("two windows", () => {
  it.each([
    [1, 2],
    [2, 1],
  ] as const)(
    "wait for each other when %i opens first, and start together",
    async (first, second) => {
      const early = await openWindow(first)
      channels.deliver()
      early.pass(STEP_MS * 10)
      expect(early.views).toEqual([{ status: "waiting", game: null }])
      const late = await openWindow(second)
      channels.deliver()
      expect([early.status(), late.status()]).toEqual(["playing", "playing"])
      expect(early.state().step).toBe(0)
      expect(late.state()).toEqual(early.state())
      expect(early.state().players.map(({ id }) => id)).toEqual(["p1", "p2"])

      play(10, early, late)
    },
  )

  it("each play their own player, and see the other's", async () => {
    const { one, two } = await openBoth()
    one.do([], { moveX: -1 })
    two.do([], east)
    play(20, one, two)
    for (const each of [one, two]) {
      expect(countIn(each.state(), "p1")).toBeLessThan(0)
      expect(countIn(each.state(), "p2")).toBeGreaterThan(0)
    }
  })

  it("show smoothly in window 2 what moves", async () => {
    const { one, two } = await openBoth()
    one.do([], east)
    play(20, one, two)
    const seen: number[] = []
    for (let i = 0; i < 30; i += 1) {
      play(1 / 3, one, two)
      const { previous, current, alpha } = two.game().getFrame()
      const [from, to] = [previous, current].map((state) =>
        countIn(state, "p1"),
      )
      seen.push(from + (to - from) * alpha)
    }
    const even = 1 / 3
    for (const [index, count] of seen.slice(1).entries()) {
      const more = count - seen[index]
      expect(more).toBeGreaterThan(even * 0.7)
      expect(more).toBeLessThan(even * 1.3)
    }
  })

  it("use a press from window 2 once, however unevenly they run", async () => {
    const { one, two } = await openBoth()
    for (let time = 1; time <= 9; time += 1) {
      two.do([press, hold])
      // Window 1 draws nothing for a while, and then window 2.
      for (let i = 0; i < time; i += 1) two.pass(STEP_MS)
      channels.deliver()
      for (let i = 0; i < 9 - time; i += 1) one.pass(STEP_MS)
      play(12, one, two)
      expect(pressesIn(one.state())).toBe(time)
    }
  })
})

it("goes on with what window 2 holds through a stall of half a second", async () => {
  const { one, two } = await openBoth()
  two.do([press], hold)
  play(20, one, two)
  const held = () => playerIn(one.state(), "p2").held
  /** The step that they have held it since. */
  const since = () => one.state().step - held()
  const before = since()
  expect(held()).toBeGreaterThan(10)
  play(10, one)
  expect(since()).toBe(before)
  play(10, one, two)
  expect(since()).toBe(before)

  // With nothing from it for longer, it ends.
  play(100, one)
  expect(held()).toBe(0)
})

describe("when window 2 goes", () => {
  it("leaves its player standing still, with nothing held", async () => {
    const { one, two } = await openBoth()
    two.do([], { ...east, ...hold })
    play(10, one, two)
    two.stop()
    channels.deliver()
    const { count } = playerIn(one.state(), "p2")
    play(10, one)
    expect(playerIn(one.state(), "p2")).toMatchObject({ count, held: 0 })
    expect(one.status()).toBe("playing")
    expect(one.state().step).toBeGreaterThan(15)
  })

  it("lets it back into the same game", async () => {
    const { one, two } = await openBoth()
    two.do([], east)
    play(10, one, two)
    two.stop()
    channels.deliver()
    play(10, one)

    const back = await openWindow(2)
    channels.deliver()
    expect(back.state()).toEqual(one.state())
    expect(back.state().step).toBeGreaterThan(15)
    const before = countIn(one.state(), "p2")
    back.do([], east)
    play(10, one, back)
    expect(countIn(one.state(), "p2")).toBeGreaterThan(before)
    expect(one.views.filter(({ game }) => game)).toHaveLength(1)
  })
})

it("starts a new game for both when window 1 comes back", async () => {
  const { one, two } = await openBoth()
  play(10, one, two)
  const old = two.game()
  one.stop()
  channels.deliver()
  expect(two.views.at(-1)).toEqual({ status: "waiting", game: null })

  const back = await openWindow(1, { seed: 9 })
  channels.deliver()
  expect(two.status()).toBe("playing")
  expect(two.game()).not.toBe(old)
  expect(two.state()).toEqual(back.state())
  expect(two.state().step).toBe(0)
  expect(two.state().seed).toBe(9)
})

describe("when window 2 hears nothing", () => {
  it("says so after a second, and goes on by itself", async () => {
    const { one, two } = await openBoth()
    play(10, one, two)
    const { step } = one.state()
    for (let i = 0; i < 18; i += 1) two.pass(STEP_MS)
    expect(two.status()).toBe("playing")
    for (let i = 0; i < 4; i += 1) two.pass(STEP_MS)
    expect(two.status()).toBe("lost")
    expect(two.game()).not.toBeNull()
    const asked = two.asked()
    // What is pressed meanwhile does nothing.
    two.do([press])
    for (let i = 0; i < 200; i += 1) two.pass(STEP_MS)
    expect(two.asked()).toBe(asked)

    // Window 1 was held up for ten seconds, and doesn't catch up on it all.
    one.pass(200 * STEP_MS)
    expect(one.state().step).toBeLessThanOrEqual(step + 5)
    play(10, one, two)
    expect(two.status()).toBe("playing")
    expect(pressesIn(one.state())).toBe(0)
  })

  it("forgets what was pressed while it was hidden itself", async () => {
    const { one, two } = await openBoth()
    play(5, one, two)
    setVisibility("hidden")
    two.do([press])
    setVisibility("visible")
    play(10, one, two)
    expect(pressesIn(one.state())).toBe(0)
  })

  it("doesn't take its own standstill for that", async () => {
    const { one, two } = await openBoth()
    two.pass(STEP_MS * 100)
    expect(two.status()).toBe("playing")
    play(2, one, two)
    expect(two.views.map(({ status }) => status)).not.toContain("lost")
  })
})

describe("when window 1 is hidden", () => {
  it("has the game go on at its pace, and tells window 2 of every step", async () => {
    const { one, two } = await openBoth()
    play(5, one, two)
    const seen: number[] = []
    two.game().watch(({ step }) => seen.push(step))
    const { step } = one.state()
    setVisibility("hidden")
    for (let i = 0; i < 40; i += 1) {
      one.passUnseen(STEP_MS)
      channels.deliver()
    }
    expect(one.state().step).toBe(step + 40)
    expect(seen.slice(-40)).toEqual(
      Array.from({ length: 40 }, (_, index) => step + 1 + index),
    )
  })

  it("does what is pressed in window 2 meanwhile, once", async () => {
    const { one, two } = await openBoth()
    play(5, one, two)
    two.do([press])
    two.pass(STEP_MS)
    two.pass(STEP_MS)
    setVisibility("hidden")
    channels.deliver()
    one.passUnseen(STEP_MS * 10)
    expect(pressesIn(one.state())).toBe(1)
    setVisibility("visible")
    play(20, one, two)
    expect(pressesIn(one.state())).toBe(1)
  })

  it("steps evenly though its timers come late, as window 2 sends its input", async () => {
    const { one, two } = await openBoth()
    play(5, one, two)
    let { step } = one.state()
    const seen: number[] = []
    two.game().watch((state) => seen.push(state.step))
    for (let i = 0; i < 10; i += 1) {
      two.pass(STEP_MS)
      one.passHeldUp(STEP_MS)
      channels.deliver()
      expect(seen.at(-1)).toBe((step += 1))
    }
  })

  it("starts the game too, and stops it when it is left", async () => {
    setVisibility("hidden")
    const { one } = await openBoth()
    one.passUnseen(STEP_MS * 10)
    expect(one.state().step).toBe(10)
    one.game().stop()
    expect(one.timers()).toBe(0)
  })
})

describe("each link", () => {
  const first = rules.begin({ seed: 7, players: ["p1", "p2"] })

  /**
   * Plays as a seat, with links that the test makes. Their other ends say hello
   * as soon as they are there, unless they have no version.
   */
  const withLinks = async (seat: Seat) => {
    let onConnection: (connection: Connection) => void = () => {}
    const take = (listener: typeof onConnection) => {
      onConnection = listener
    }
    const transport = { listen: take, connect: take, close() {} }
    const each = await openWindow(seat, { transport })
    const connect = (version: string | null = VERSION, waiting = 0) => {
      const link = fakeLink(waiting)
      onConnection(link.connection)
      if (version !== null) link.receive({ kind: "hello", version })
      return link
    }
    return { each, connect }
  }

  it("is replaced when a new window 2 comes, though the old said nothing", async () => {
    const { each, connect } = await withLinks(1)
    const [old, next] = [connect(), connect()]
    expect(old.connection.close).toHaveBeenCalledExactlyOnceWith("replaced")
    expect(next.connection.close).not.toHaveBeenCalled()
    const { length } = old.sent
    for (let i = 0; i < 5; i += 1) each.pass(STEP_MS)
    expect(old.sent).toHaveLength(length)
    // Its hello, the state as it was, and five more
    expect(next.sent).toHaveLength(7)
  })

  it("is sent nothing once it is closed", async () => {
    const { each, connect } = await withLinks(1)
    const { sent, connection } = connect()
    each.pass(STEP_MS)
    expect(sent).toHaveLength(3)
    connection.close()
    for (let i = 0; i < 5; i += 1) each.pass(STEP_MS)
    expect(sent).toHaveLength(3)
  })

  it("passes on no state that comes again, but one from before, where the game goes on from", async () => {
    const { each, connect } = await withLinks(2)
    const { receive } = connect()
    receive({ kind: "state", state: { ...first, step: 3 }, used })
    const seen: number[] = []
    each.game().watch(({ step }) => seen.push(step))
    for (const step of [5, 5, 4, 5, 6])
      receive({ kind: "state", state: { ...first, step }, used })
    expect(seen).toEqual([3, 5, 4, 5, 6])
  })

  it("is sent no more states while many still wait, and then the last", async () => {
    const { each, connect } = await withLinks(1)
    const { sent, link } = connect()
    const steps = () => statesIn<ToyState>(sent).map(({ step }) => step)
    link.waiting = 100_000
    for (let i = 0; i < 5; i += 1) each.pass(STEP_MS)
    expect(steps()).toEqual([0])
    link.waiting = 600
    each.pass(STEP_MS)
    each.pass(STEP_MS)
    expect(steps()).toEqual([0, 6, 7])
  })

  it("is sent the first state, whatever waits", async () => {
    const { connect } = await withLinks(1)
    const { sent } = connect(VERSION, 100_000)
    expect(sent).toHaveLength(2)
  })

  it("tells in both seats that the other window has another version", async () => {
    for (const seat of [1, 2] as const) {
      const { each, connect } = await withLinks(seat)
      const { sent, receive, connection } = connect(OTHER_VERSION)
      expect(sent).toEqual([{ kind: "hello", version: VERSION }])
      expect(each.views.at(-1)).toEqual({ status: "otherVersion", game: null })
      receive({ kind: "state", state: first, used })
      expect(each.views).toHaveLength(2)
      // It reloads, and is the same then.
      connection.close()
      expect(each.status()).toBe("waiting")
      connect().receive({ kind: "state", state: first, used })
      expect(each.status()).toBe("playing")
    }
  })

  it.each([null, OTHER_VERSION])(
    "leaves the game alone if who comes has version %o",
    async (version) => {
      const { each, connect } = await withLinks(1)
      const guest = connect()
      const other = connect(version)
      each.pass(STEP_MS)
      expect(guest.connection.close).not.toHaveBeenCalled()
      expect(guest.sent).toHaveLength(3)
      expect(other.sent).toHaveLength(1)
      other.connection.close()
      each.pass(STEP_MS)
      expect(guest.sent).toHaveLength(4)
      expect(each.views.map(({ status }) => status)).toEqual([
        ...["waiting", "playing"],
      ])
    },
  )

  it("says so over a game whose player came back with another version", async () => {
    const { each, connect } = await withLinks(1)
    connect().connection.close()
    const game = each.game()
    const other = connect(OTHER_VERSION)
    expect(each.views.at(-1)).toEqual({ status: "otherVersion", game })
    other.connection.close()
    expect(each.views.at(-1)).toEqual({ status: "playing", game })
  })

  it("forgets a window of another version once player 2 is back", async () => {
    const { each, connect } = await withLinks(1)
    // It crashes, and nobody is told.
    connect(OTHER_VERSION)
    connect().connection.close()
    expect(each.status()).toBe("playing")
  })

  const rubbish = [
    ...[null, 5, "state", [], {}, { kind: "hello" }, { kind: "state" }],
    { kind: "state", state: { ...first, step: 1e300 }, used },
    { kind: "state", state: { ...first, step: 50, players: null }, used },
    { kind: "state", state: { ...first, step: 50 } },
    { kind: "input", number: 2 },
    { kind: "input", number: "2", input: { ...NO_INPUT, ...press } },
    { kind: "input", number: 2, input: { ...NO_INPUT, ...press, moveX: 9 } },
  ]

  it("doesn't let rubbish change or stop a game", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
    const one = await withLinks(1)
    const guest = one.connect()
    const two = await withLinks(2)
    const host = two.connect()
    rubbish.forEach(host.receive)
    expect(two.each.status()).toBe("waiting")
    host.receive({ kind: "state", state: first, used })
    for (let i = 0; i < 8; i += 1) {
      rubbish.forEach(guest.receive)
      rubbish.forEach(host.receive)
      one.each.pass(STEP_MS)
    }
    expect(one.each.state()).toEqual({ ...first, step: 8 })
    expect(two.each.state()).toEqual(first)
    // Once for each link, so that a mistake in the check itself is no riddle.
    const said = ["Something the other window sent was refused."]
    expect(warn.mock.calls).toEqual([said, said])
    warn.mockRestore()
  })

  it("takes no state without this window's player", async () => {
    const { each, connect } = await withLinks(2)
    const { receive } = connect()
    const [p1] = first.players
    receive({ kind: "state", state: { ...first, players: [p1] }, used })
    expect(each.status()).toBe("waiting")
  })

  it("is told which inputs each state has used", async () => {
    const { each, connect } = await withLinks(1)
    const { sent, receive } = connect()
    const input = { ...NO_INPUT, ...east }
    receive({ kind: "input", number: 1, input })
    receive({ kind: "input", number: 2, input })
    for (let i = 0; i < 4; i += 1) each.pass(STEP_MS)
    expect((sent.slice(1) as StateMessage[]).map(({ used }) => used)).toEqual([
      { input: 0, ahead: 0 },
      { input: 1, ahead: 0 },
      { input: 2, ahead: 0 },
      { input: 2, ahead: 1 },
      { input: 2, ahead: 2 },
    ])
  })

  it("uses no input that is old or comes again", async () => {
    const { each, connect } = await withLinks(1)
    const go = { kind: "input", input: { ...NO_INPUT, ...press } }
    const send = (link: ReturnType<typeof connect>, ...numbers: number[]) => {
      numbers.forEach((number) => link.receive({ ...go, number }))
      for (let i = 0; i < 12; i += 1) each.pass(STEP_MS)
      return pressesIn(each.state())
    }
    const guest = connect()
    expect(send(guest, 2, 2, 1)).toBe(1)
    expect(send(guest, 1, 2)).toBe(1)
    expect(send(guest, 3)).toBe(2)
    // A window that comes back counts from 1 again.
    guest.connection.close()
    expect(send(connect(), 1)).toBe(3)
  })
})

it("leaves the game to a newer window 2, where browsers have no locks", async () => {
  const { one, two: old } = await openBoth()
  play(5, one, old)
  const two = await openWindow(2)
  channels.deliver()
  expect(old.views.at(-1)).toEqual({ status: "taken", game: null })
  expect(two.status()).toBe("playing")
  play(20, one, old, two)
  expect(old.views).toHaveLength(3)
  expect(two.views).toHaveLength(2)
  expect(two.state().step).toBeGreaterThan(20)
})

describe("a seat", () => {
  it("says so when another window has it, and opens no channel", async () => {
    const taken = await openWindow(1, { isFree: false })
    expect(taken.views).toEqual([{ status: "taken", game: null }])
    expect(channels.count()).toBe(0)
  })

  it("is given back when the window is done with it", async () => {
    const one = await openWindow(1)
    expect(one.release).not.toHaveBeenCalled()
    one.stop()
    expect(one.release).toHaveBeenCalledOnce()
    expect(channels.count()).toBe(0)
  })

  it("is given back even if that comes before it is there", async () => {
    const release = vi.fn()
    const openTransport = vi.fn()
    startSeat({
      ...{ rules, seat: 1 },
      seed: () => 1,
      controls: { update() {}, release() {}, takeInput: () => NO_INPUT },
      claim: async () => release,
      openTransport,
      onChange: () => expect.unreachable(),
    })()
    await Promise.resolve()
    await Promise.resolve()
    expect(release).toHaveBeenCalledOnce()
    expect(openTransport).not.toHaveBeenCalled()
  })
})
