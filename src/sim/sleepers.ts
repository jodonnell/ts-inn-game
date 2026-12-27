import { HOPEFUL } from "./arrivals"
import { BED_SIDES, spotInBed } from "./beds"
import { MINUTES_PER_DAY } from "./clock"
import { settleCravings } from "./coffee"
import type { Config, TimeRange } from "./config"
import { ratesIn, traitsFor } from "./meters"
import { isHereToParty, purposesFor, settleWork } from "./purposes"
import { numberIn } from "@/src/shared/sim/random"
import { settleRestless } from "./restless"
import type { GameState, Guest, KeyHolder } from "./state"
import type { World } from "./world"

/*
 * Those who sleep in the inn in games that begin on a later day, as who came before that:
 * see laterDay.ts. A new game of players has none.
 */

/** A guest before it is drawn what they are like in secret. */
type Someone = Omit<Guest, "trait" | "purpose" | "tired" | "alarm" | "restless">

/** Those who have slept in their rooms all night, and still do. */
const sleepersIn = (
  { rooms, guestRooms }: World,
  { arrivals: { looks } }: Config,
): readonly Someone[] =>
  Object.entries(guestRooms)
    .flatMap(([room, { sleepers = [] }]) => {
      const bed = rooms[room].fixtures.find(({ type }) => type === "bed")
      if (!bed) return []
      return sleepers.slice(0, BED_SIDES).map((sleeper, side) => ({
        ...HOPEFUL,
        ...sleeper,
        id: `sleeper-${room}-${side + 1}`,
        place: spotInBed(bed, side),
        plan: "stay" as const,
        doing: "sleeping" as const,
        abed: true as const,
        wasHere: true as const,
        room,
        waited: 0,
      }))
    })
    // Each looks unlike the next: see people.ts in src/render.
    .map((each, index) => ({ ...each, look: 1 + (index % (looks - 1)) }))

/** A new game with them asleep in their rooms, each of which has its key with the first there. */
export const withSleepers = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const { wakeToCheckOut, startMinute } = config
  const all = sleepersIn(world, config)
  const { traits, random: afterTraits } = traitsFor(
    ...([all.length, state.random, config] as const),
  )
  const { purposes, random: afterPurposes } = purposesFor(
    ...([traits, afterTraits, config] as const),
  )
  let random = afterPurposes
  const draw = (range: TimeRange) => {
    const drawn = numberIn(range, random)
    random = drawn.random
    return drawn.value
  }
  const guests = all.map((guest, index): Guest => {
    const trait = traits[index]
    const purpose = purposes[index]
    const { rates, random: next } = ratesIn(config.traits[trait], random)
    random = next
    // Who is here to party did so last night.
    const hungover = isHereToParty({ purpose })
    const { atStart } = hungover ? config.hangover : config.traits[trait]
    const level = draw(atStart)
    const alarm = guest.checksOut * MINUTES_PER_DAY + draw(wakeToCheckOut)
    const tired = { level, at: startMinute, isFalling: true, ...rates }
    // At a rate of their own, which is drawn last
    const restless = { level: 0, at: startMinute, rises: 0 }
    return {
      ...{ ...guest, trait, purpose, tired, alarm, restless },
      ...(hungover && { hungover }),
    }
  })
  const settled = settleWork(guests, random, config)
  const thirsty = settleCravings(settled.guests, settled.random, config)
  const there = settleRestless(thirsty.guests, thirsty.random, config)
  const held = there.guests.toReversed().map(({ id, room }) => {
    return [room, { kind: "guest", id } satisfies KeyHolder]
  })
  const keys = { ...state.keys, ...Object.fromEntries(held) }
  return { ...state, ...there, keys }
}
