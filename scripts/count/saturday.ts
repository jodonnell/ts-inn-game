import { isDeepStrictEqual } from "node:util"
import { readSaveCode, writeSaveCode } from "@/src/save/code"
import { clockAt, playStepAt, todayOf, weekdayOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { isBinLeftIn, lacksLeftIn } from "@/src/sim/faults"
import { eveningBill, moneyOf } from "@/src/sim/money"
import { innWorld as inn } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { Bot } from "./bot"
import { beginGame, DECENT, morningAfter, playDay } from "./games"

/*
 * A save code from Saturday morning, for whoever wants to play the days after the storm
 * without the first one: Friday played decently, and nothing bought. Codes get old
 * whenever SAVE_VERSION rises, so this makes a new one.
 */

const momentOf = (when: Pick<GameState, "step" | "playFrom">) => {
  const { weekday, hour, minute } = clockAt(playStepAt(when))
  return `${weekday} ${hour}:${String(minute).padStart(2, "0")}`
}

/** What the player finds as they get up. */
const describe = (state: GameState): string[] => {
  const today = todayOf(state, CONFIG)
  const owed = eveningBill(state, today - 1, CONFIG).due
  const rooms = Object.keys(inn.guestRooms).map((room) => {
    const guest = state.guests.find((each) => each.room === room)
    const key = state.keys[room]
    const who = guest
      ? `${guest.id}, until ${weekdayOf(guest.checksOut)}`
      : key === "rack"
        ? "nobody"
        : `${key.id}, who is about to leave`
    const lacks = [
      ...lacksLeftIn(inn, state, room, today),
      ...(isBinLeftIn(inn, state, room, today) ? ["bin"] : []),
    ].join(", ")
    return `  ${room}: ${who}${lacks ? `, lacks: ${lacks}` : ""}`
  })
  const count = (all: object) => Object.keys(all).length
  const { bags, towels, linen, cups, mud, innOwns, players } = state
  const bought = innOwns.length + (players[0].owns?.length ?? 0)
  return [
    `${momentOf(state)}, day ${today}, step ${state.step}`,
    `Money: ${moneyOf(state)}, owed: ${owed}, bought: ${bought}`,
    ...rooms,
    `Lying about or in hand: ${count(bags)} bags, ${count(towels)} towels, ${count(linen)} linen, ${count(cups)} cups`,
    `Mud: ${mud.length}`,
  ]
}

export const printSaturday = async (seed: number) => {
  const state = morningAfter(beginGame(seed, DECENT), seed)
  const code = await writeSaveCode(state)
  if (code === null) throw new Error("This Node is too old to make a code")
  const read = await readSaveCode(code)
  if (!read.ok) throw new Error(`The code can't be read: ${read.problem}`)
  console.log(describe(state).join("\n"))
  console.log(
    isDeepStrictEqual(read.state, state)
      ? "It is the very same game once it is loaded."
      : "It isn't quite the same game once it is loaded.",
  )
  // The same bot plays on from the code
  const evening = playDay(
    ...([read.state, new Bot(DECENT, seed * 31 + 1, CONFIG)] as const),
    ...([seed, CONFIG] as const),
  )
  for (const [room, step] of Object.entries(evening.state.stormHit))
    console.log(`The storm closes ${room} at ${momentOf({ ...state, step })}`)
  console.log(`Money that evening: ${moneyOf(evening.state)}\n`)
  console.log(code)
}
