import { beforeAll, describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import type { ChoiceId } from "@/src/sim/dialogue"
import { NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import { greetTapOf } from "@/src/sim/kindWords"
import { MESSAGES } from "@/src/sim/messages"
import { laterDay } from "@/src/sim/laterDay"
import { innWorld as world } from "@/src/sim/rooms"
import { seatWith } from "@/src/sim/seats"
import type { GameState } from "@/src/sim/state"
import { reasonsOf } from "@/src/sim/stays"
import { canPutOff, toldTo } from "@/src/sim/talking"
import { tick } from "@/src/sim/tick"
import { DAY, minutesOf } from "./saturday"
import { guestOf, playerOf, TAP, withGuest } from "./states"

const { notSpeaking: rules } = CONFIG.troubles

const pairOf = (state: GameState) => state.feud!.pair
const [FIRST] = MESSAGES
/** Whose message is next, and who is to hear it. */
const sides = (state: GameState) => {
  const { pair, message } = state.feud!
  const from = message % 2
  return { from: pair[from], to: pair[1 - from] }
}
const messageOf = ({ feud }: GameState) =>
  MESSAGES[feud!.message % MESSAGES.length]

const play = (start: GameState, steps: number, inputs: Inputs = {}) => {
  let state = start
  for (let i = 0; i < steps; i += 1) state = tick(world, state, inputs)
  return state
}

/** The state with a player right beside the seat of a guest. */
const beside = (state: GameState, id: string, player = "ann"): GameState => {
  const place = seatWith(world, guestOf(state, id).seat)!.beside
  return {
    ...state,
    players: state.players.map((each) =>
      each.id === player ? { ...each, place } : each,
    ),
  }
}

/** The state once a player has talked to a guest to the end, with this answer. */
const talk = (
  before: GameState,
  id: string,
  answer: ChoiceId | null = null,
  player = "ann",
): GameState => {
  let state = tick(world, beside(before, id, player), { [player]: TAP })
  expect(playerOf(state, player).talk?.guest).toBe(id)
  for (let i = 0; playerOf(state, player).talk; i += 1) {
    if (i > 1000) throw new Error("The talk never ends")
    const canSay = toldTo(world, state, player)?.choices ?? []
    const choice = answer && canSay.includes(answer) ? answer : null
    state = tick(world, state, { [player]: { ...NO_INPUT, choice } })
  }
  return state
}

/** One message fetched and passed on, word for word or not. */
const passOn = (before: GameState, isRight: boolean) => {
  const { from, to } = sides(before)
  const { right, wrong } = messageOf(before)
  const fetched = talk(before, from)
  return talk(fetched, to, isRight ? right : wrong[0])
}

const start = laterDay(world, {
  event: "not-speaking",
  seed: 1,
  players: ["ann", "bob"],
})
let seated: GameState

beforeAll(() => {
  seated = start
  const areSitting = () =>
    seated.feud?.pair.every((id) => guestOf(seated, id).doing === "sitting")
  for (let i = 0; !areSitting(); i += 1) {
    if (i > stepsIn(rules.waits, CONFIG)) throw new Error("They never sit")
    seated = tick(world, seated, {})
  }
})

describe("two guests who aren't speaking", () => {
  it("come down on a later day, and sit apart from each other", () => {
    expect(start.troubles.day).toBe(CONFIG.troubles.fromDay)
    expect(stateOf(start, world)).toBe(start)
    expect(start.feud).toBeNull()
    const [one, other] = pairOf(seated).map((id) => guestOf(seated, id))
    expect(one.id).not.toBe(other.id)
    expect(one.seat).not.toBe(other.seat)
    expect(stateOf(seated, world)).toBe(seated)
    const read = readSave(writeSave(seated), { world })
    expect(read.ok && read.state.feud).toEqual(seated.feud)
  })

  it("call for a player who can take a message", () => {
    const { from, to } = sides(seated)
    let state = seated
    const lines = new Set<string>()
    for (let i = 0; i < 2 * rules.callEvery; i += 1) {
      state = tick(world, state, {})
      const line = guestOf(state, from).says?.line
      if (line) lines.add(line)
      expect(guestOf(state, to).says?.line).not.toBe("wantsMessenger")
    }
    expect(lines).toContain("wantsMessenger")
  })

  it("tell a player what to pass on, and the other won't speak first", () => {
    const { from, to } = sides(seated)
    const refused = tick(world, beside(seated, to), { ann: TAP })
    expect(playerOf(refused).talk?.line).toBe("wontSpeakFirst")
    const told = tick(world, beside(seated, from), { ann: TAP })
    expect(playerOf(told).talk?.line).toBe(FIRST.says)
    const after = talk(seated, from)
    expect(after.feud!.carried).toBe(true)
    expect(stateOf(after, world)).toBe(after)
    // To hear it again, as often as one likes
    expect(talk(after, from).feud).toEqual(after.feud)
  })

  it("can be asked for no message or put off, nor is anybody hurt by walking away", () => {
    const { from, to } = sides(seated)
    const fetched = talk(seated, from)
    let state = tick(world, beside(fetched, to), { ann: TAP })
    while (!toldTo(world, state, "ann")?.choices.length)
      state = tick(world, state, {})
    const told = toldTo(world, state, "ann")!
    expect(told.line).toBe(FIRST.asks)
    expect([...told.choices].sort()).toEqual(
      [FIRST.right, ...FIRST.wrong].sort(),
    )
    expect(canPutOff(told)).toBe(false)
    const { fuseBox } = world
    const far = { x: fuseBox!.x, y: fuseBox!.y + 2 * CONFIG.unitsPerTile }
    const [ann, ...others] = state.players
    const gone = tick(
      world,
      { ...state, players: [{ ...ann, place: far }, ...others] },
      {},
    )
    expect(playerOf(gone).talk).toBeUndefined()
    expect(gone.feud).toEqual(fetched.feud)
    expect(guestOf(gone, to).ignored).toBeUndefined()
    expect(guestOf(gone, to).answer).toBeUndefined()
  })

  it("come closer with each message passed on word for word, and further apart with others", () => {
    const right = passOn(seated, true)
    expect(right.feud).toMatchObject({ warmth: 1, message: 1 })
    expect(right.feud!.carried).toBeUndefined()
    expect(sides(right).from).toBe(sides(seated).to)
    expect(stateOf(right, world)).toBe(right)
    expect(passOn(right, false).feud).toMatchObject({ warmth: 0, message: 2 })
  })

  it("can be helped by two, of whom one listens and the other passes it on", () => {
    const { from, to } = sides(seated)
    const fetched = talk(seated, from, null, "ann")
    expect(talk(fetched, to, FIRST.right, "bob").feud!.warmth).toBe(1)
  })

  it("make up in the end, and are both grateful", () => {
    const pair = pairOf(seated)
    let state = seated
    while (state.feud) state = passOn(state, true)
    for (const id of pair) {
      const guest = guestOf(state, id)
      expect(reasonsOf(guest, CONFIG)).toContain("madePeace")
      expect(reasonsOf(guest, CONFIG)).not.toContain("stillNotSpeaking")
    }
    expect(guestOf(state, pair[0]).says?.line).toBe("makesUp")
    expect(guestOf(state, pair[1]).says?.line).toBe("makesUpToo")
    expect(stateOf(state, world)).toBe(state)
    // And they go on with their day.
    const later = play(state, stepsIn(60, CONFIG))
    expect(later.feud).toBeNull()
    for (const id of pair) expect(guestOf(later, id).plan).not.toBe("sit")
  })

  it("give up on each other after too many wrong ones", () => {
    const pair = pairOf(seated)
    let state = seated
    while (state.feud) state = passOn(state, false)
    for (const id of pair)
      expect(reasonsOf(guestOf(state, id), CONFIG)).toContain(
        "stillNotSpeaking",
      )
    expect(stateOf(state, world)).toBe(state)
  })

  it("end it by themselves if nobody helps, which neither forgets", () => {
    const pair = pairOf(seated)
    const { until } = seated.feud!
    let state = seated
    while (state.feud) {
      expect(minutesOf(state)).toBeLessThan(until + 1)
      state = tick(world, state, {})
    }
    for (const id of pair)
      expect(guestOf(state, id).stillNotSpeaking).toBe(true)
  })

  it("leave it at that if one of them has to go", () => {
    const [one, other] = pairOf(seated)
    const left = {
      ...seated,
      guests: seated.guests.filter(({ id }) => id !== one),
    }
    const after = tick(world, left, {})
    expect(after.feud).toBeNull()
    expect(guestOf(after, other).stillNotSpeaking).toBeUndefined()
  })

  it("are talked to, and not only greeted, while it lasts", () => {
    const { from } = sides(seated)
    const pair = pairOf(seated)
    // With nobody else near them who could be greeted
    const guests = seated.guests.filter(({ id }) => pair.includes(id))
    const at = beside({ ...seated, guests }, from)
    expect(greetTapOf(world, at, playerOf(at).place, CONFIG)).toBeNull()
  })

  it.each([2, 4, 6, 8])(
    "soon do in any game made to try it out: seed %i",
    (seed) => {
      let state = laterDay(world, {
        event: "not-speaking",
        seed,
        players: ["ann"],
      })
      expect(stateOf(state, world)).toBe(state)
      for (let i = 0; i < stepsIn(60, CONFIG) && !state.feud; i += 1)
        state = tick(world, state, {})
      expect(state.feud).not.toBeNull()
      const areSitting = () =>
        state.feud?.pair.every((id) => guestOf(state, id).doing === "sitting")
      for (let i = 0; state.feud && !areSitting(); i += 1)
        state = tick(world, state, {})
      expect(areSitting()).toBe(true)
      // And it ends by itself.
      for (let i = 0; i < stepsIn(rules.lasts, CONFIG) && state.feud; i += 1) {
        state = tick(world, state, {})
        if (i % 200 === 0) expect(stateOf(state, world)).toBe(state)
      }
      expect(state.feud).toBeNull()
    },
  )

  it("are still to fall out in a save made as it begins", () => {
    let state = start
    while (state.feudWaits === null) state = tick(world, state, {})
    expect(stateOf(state, world)).toBe(state)
    const read = readSave(writeSave(state), { world })
    expect(read.ok && read.state.feudWaits).toBe(state.feudWaits)
  })

  it("don't come together at all while there aren't two who can", () => {
    const [{ id }] = start.guests
    const alone = { ...start, guests: [guestOf(start, id)] }
    const { at } = start.troubles.due[0]
    const begun = play(alone, stepsIn(at + 1 - minutesOf(alone), CONFIG))
    expect(begun.feudWaits).toBeGreaterThan(at)
    const later = play(withGuest(begun, id, {}), stepsIn(rules.waits, CONFIG))
    expect(later.feud).toBeNull()
    // And after that they don't wait for it any more.
    expect(later.feudWaits).toBeNull()
    expect(later.troubles.day * DAY).toBeLessThan(minutesOf(later))
  })
})
