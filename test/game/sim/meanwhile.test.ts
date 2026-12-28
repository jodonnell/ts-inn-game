import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG } from "@/src/game/sim/config"
import { comeIn, goOut } from "@/src/game/sim/leaving"
import { meanwhileIn, watched, withMeanwhile } from "@/src/game/sim/meanwhile"
import type { WholeState } from "@/src/game/sim/state"
import type { NightNews } from "@/src/game/sim/state"
import { cutPower } from "@/src/sim/power"
import { innWorld } from "@/src/sim/rooms"
import type { Guest } from "@/src/sim/state"
import {
  after,
  atTime,
  begun,
  hidden,
  until,
  withTown,
  withoutAskers,
} from "./days"

/* What went on at the inn while everybody was out, for one line about it at the door. */

const NOON = (24 + 12) * 60
const state = atTime(withoutAskers(begun()), NOON)
const out = goOut(state, state.town!)
/** What is to be told to who is out since then. */
const toldOf = (now: WholeState) =>
  meanwhileIn(now, now.town!.before!.ann, TOWN_CONFIG)
const [lodger] = out.guests.filter(({ room }) => room !== null)
const at = (guests: readonly Guest[]): WholeState => ({ ...out, guests })
const stranger: Guest = { ...lodger, id: "stranger", room: null, plan: "wait" }
const without = (id: string) => out.guests.filter((each) => each.id !== id)

describe("what went on meanwhile", () => {
  it("is nothing if all is as it was", () => {
    expect(toldOf(out)).toEqual({
      ...{ waits: 0, left: [], gaveUp: 0, out: [] },
    })
  })

  it("tells who waits at the desk, and that the phone rings", () => {
    const waiting = at([...out.guests, stranger])
    expect(toldOf(waiting).waits).toBe(1)
    const rings = { by: lodger.id, since: out.step }
    const ringing = { ...out, phone: { ...out.phone, rings } }
    expect(toldOf(ringing).rings).toBe(true)
  })

  it("tells of whom one had taken in and who is gone, by their room", () => {
    const { left } = toldOf(at(without(lodger.id)))
    expect(left).toEqual([lodger.room])
    const leaves = { ...lodger, room: null, plan: "leave" as const }
    const going = at([...without(lodger.id), leaves])
    expect(toldOf(going).left).toEqual([lodger.room])
  })

  it("tells nothing of who had paid already, and was on their way out", () => {
    const paid = { ...lodger, plan: "leave" as const }
    const guests = [...without(lodger.id), paid]
    const later = goOut({ ...state, guests }, state.town!)
    const gone = { ...later, guests: without(lodger.id) }
    expect(toldOf(gone).left).toEqual([])
  })

  it("tells of who came, waited and went again without a room", () => {
    const seen = watched(at([...out.guests, stranger]))
    expect(toldOf(seen).gaveUp).toBe(0)
    const gone = { ...seen, guests: out.guests }
    expect(toldOf(gone).gaveUp).toBe(1)
  })

  it("tells what went out, but not of what was out already", () => {
    expect(toldOf(cutPower(out)).out).toContain("power")
    const dark = cutPower(state)
    const later = goOut(dark, dark.town!)
    expect(toldOf(later).out).not.toContain("power")
    const bad = (now: WholeState) => withTown(now, { air: 1 })
    expect(toldOf(bad(out)).out).toContain("air")
    const was = bad(state)
    expect(toldOf(goOut(was, was.town!)).out).not.toContain("air")
  })
})

describe("the news of it", () => {
  const home = (from: WholeState, how: NightNews["kind"]) =>
    comeIn(innWorld, from, ["ann"], how, TOWN_CONFIG)

  it("comes with what was brought home, once", () => {
    const back = withMeanwhile(home(cutPower(out), "home"), TOWN_CONFIG)
    expect(back.town!.news!.ann.meanwhile!.out).toContain("power")
    expect(back.town!.before).toBeUndefined()
    expect(withMeanwhile(back, TOWN_CONFIG)).toBe(back)
  })

  it("waits until somebody is up who can hear it", () => {
    const asleep = after(home(hidden(out), "down"), 1)
    expect(asleep.town!.news!.ann.meanwhile).toBeUndefined()
    const awake = until(asleep, ({ players }) => !players[0].inBed)
    const { meanwhile, at } = awake.town!.news!.ann
    expect(meanwhile).toBeDefined()
    // As new, since what was shown before they slept is gone by now.
    expect(at).toBe(awake.step)
  })

  it("is let in from a friend's window, before and after", () => {
    const later = after(hidden(out), 40)
    const back = after(home(later, "home"), 1)
    for (const each of [later, back]) {
      const sent = JSON.parse(JSON.stringify(each)) as unknown
      expect(stateOf(sent, innWorld)).toEqual(each)
    }
    const ann = { ...back.town!.news!.ann, meanwhile: { waits: -1 } }
    const news = { ann: ann as unknown as NightNews }
    const wrong = withTown(back, { news })
    expect(stateOf(wrong, innWorld)).toBeNull()
  })
})
