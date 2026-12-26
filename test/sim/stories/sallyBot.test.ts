import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { isHiredOn } from "@/src/sim/hiring"
import { thingIdOf } from "@/src/sim/keepsakes"
import { takeCall } from "@/src/sim/phone"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { isStoryOver, pickBeat } from "@/src/sim/stories/beats"
import { lastWayOf } from "@/src/sim/stories/bothEnds"
import { isCardThere, readCard } from "@/src/sim/stories/card"
import { STAFF_IDS, type BeatId, type PastBeat } from "@/src/sim/stories/memory"
import { SALLY_BEATS } from "@/src/sim/stories/sally"
import { handOver } from "@/src/sim/stories/things"
import { choicesFor } from "@/src/sim/talking"
import { tick } from "@/src/sim/tick"
import { NO_INPUT } from "@/src/shared/sim/input"
import { at, DAY, minutesOf } from "../saturday"
import { beatIn, standingAt } from "./playing"
import { staffBegun, staffTalkedTo, TODAY } from "./staffPlaying"

/** What it does: which answers it gives, if any, and whether it brings the dish. */
type Bot = Readonly<{ picks?: number; brings?: boolean }>

const DISH = thingIdOf("casserole")

/** What it does before a step, by being beside whatever it is about. */
const acted = (state: GameState, { picks, brings }: Bot): GameState => {
  const [player] = state.players
  if (picks === undefined || player.talk) return state
  if (state.phone.rings)
    return takeCall(standingAt(state, world.desk), player.id, state.step)
  if (isCardThere(state)) return readCard(state, player, state.step)
  if (brings && state.keepsakes[DISH]) {
    const put = { kind: "leaveForLyle", id: DISH } as const
    return handOver(state, put, player.id, state.step, CONFIG)
  }
  const { stories, maid, handyman } = state
  const has = { sally: maid.here, lyle: handyman?.here }
  const teller = STAFF_IDS.find((who) => stories?.tells?.[who] && has[who])
  return teller ? staffTalkedTo(state, teller) : state
}

/** The state so much later, by when whoever was due to go home has. */
const skipped = (state: GameState, now: number): GameState => {
  const later = at(state, now)
  const { maid, handyman } = later
  const isOff = (who?: GameState["maid"] | GameState["handyman"]) =>
    who?.shift !== undefined && who.shift.until <= now
  const { here: _, ...her } = maid
  const { here: __, ...him } = handyman!
  void [_, __]
  return {
    ...later,
    ...(isOff(maid) && { maid: her }),
    ...(isOff(handyman) && { handyman: him }),
  }
}

/** One beat until it is over, without the hours in which nothing goes on. */
const played = (start: GameState, beat: BeatId, bot: Bot): GameState => {
  let state = start
  let quietSince = minutesOf(start)
  while (!beatIn(state, beat)!.over) {
    const now = minutesOf(state)
    if (now > minutesOf(start) + 3 * DAY)
      throw new Error(`${beat} never ended: ${JSON.stringify(state.stories)}`)
    const isBusy =
      state.players.some(({ talk }) => talk) ||
      state.stories?.words ||
      state.phone.rings ||
      (lastWayOf(state) && state.handyman?.here)
    if (isBusy) quietSince = now
    if (now > quietSince + 1) {
      state = skipped(state, now + 44)
      quietSince = now + 44
    }
    const ready = acted(state, bot)
    const [{ id, talk }] = ready.players
    const choice =
      talk && bot.picks !== undefined
        ? choicesFor(world, ready, talk).at(bot.picks)?.id
        : undefined
    const input = { ...NO_INPUT, ...(choice && { choice }) }
    state = tick(world, ready, { [id]: input })
    if (state.step % 2001 === 0) expect(stateOf(state, world)).toBe(state)
  }
  expect(stateOf(state, world)).toBe(state)
  return state
}

/**
 * The whole story, by the days on which its beats would come. After as many of them as `after`
 * says Lyle is let go, and is hired again some days later.
 */
const through = (bot: Bot, after = Infinity, stays = 4) => {
  let past: readonly PastBeat[] = []
  let hired: readonly number[] = [3]
  for (let day = 6; day < 90; day += 1) {
    const start = staffBegun("sally-1")
    const handyman = { ...start.handyman!, hired }
    const state = {
      ...{ ...start, handyman },
      stories: { ...start.stories!, beats: past },
    }
    const inn = { ...{ world, state, day }, config: CONFIG }
    const beat = pickBeat(SALLY_BEATS, day, past, inn, CONFIG.stories)
    if (!beat) continue
    const begun = staffBegun(beat.id, {
      past: past.map(({ beat, did }) => [beat, ...did] as const),
      ...(!isHiredOn(state, day) && { lyle: world.wayOut }),
    })
    const here = begun.handyman!
    const now = isHiredOn(state, day)
      ? begun
      : { ...begun, handyman: { ...here, hired: [3, TODAY - 1] } }
    const done = played(now, beat.id, bot)
    const { did } = beatIn(done, beat.id)!
    past = [...past, { beat: beat.id, day, did, over: true }]
    if (did.includes("leaves")) hired = [...hired, day + 1]
    else if (past.length === after) hired = [...hired, day + 1, day + 1 + stays]
  }
  return past
}
const idsOf = (past: readonly PastBeat[]) => past.map(({ beat }) => beat)
const ALL = ["sally-1", "sally-2", "sally-3", "sally-4"]

describe("the story of Sally and Lyle, played through by a bot", () => {
  it.each<[string, Bot, "sally-5-stays" | "sally-5-leaves"]>([
    ["gives the first answers", { picks: 0, brings: true }, "sally-5-stays"],
    ["gives the second ones", { picks: 1, brings: true }, "sally-5-leaves"],
    ["gives the last ones", { picks: -1 }, "sally-5-leaves"],
    ["does nothing at all", {}, "sally-5-leaves"],
  ])("ends by itself if it %s", (_, bot, last) => {
    const past = through(bot)
    expect(idsOf(past)).toEqual([...ALL, last])
    expect(isStoryOver(SALLY_BEATS, "sally", past)).toBe(true)
  })

  it.each([1, 2, 3, 4])(
    "goes on once he is hired again, if he was let go after beat %i",
    (after) => {
      const past = through({ picks: 0, brings: true }, after)
      expect(isStoryOver(SALLY_BEATS, "sally", past)).toBe(true)
      expect(past.length).toBeGreaterThanOrEqual(after)
      expect(idsOf(past).at(-1)).toMatch(/^sally-5/)
    },
  )
})
