import type { FightingInput } from "@/src/outside/combat/sim/yard/input"
import { TOWN_CONFIG } from "@/src/game/sim/config"
import { NEW_EVENTS } from "@/src/game/sim/events/list"
import { withEvents } from "@/src/game/sim/events/now"
import { hungUp } from "@/src/game/sim/home"
import { comeIn, goOut } from "@/src/game/sim/leaving"
import type { WholeState } from "@/src/game/sim/state"
import { tick } from "@/src/game/sim/tick"
import { todayOf } from "@/src/sim/clock"
import { innWorld } from "@/src/sim/rooms"
import { withTown } from "./days"

/*
 * What a moment of a game would come to if just then something happened that could at any time:
 * most of what a rule forgets shows only as it cuts short whatever somebody was about.
 */

type Now = Readonly<Record<string, FightingInput>>

const airEnds = (state: WholeState, now: Now): WholeState | null => {
  const town = state.town!
  if (town.airing !== undefined) return null
  const stock = { ...town.stock, fuel: 0, littleFuel: 0 }
  return tick(innWorld, withTown(state, { stock, tank: 0, air: 1 }), now)
}

/**
 * Somebody who is ill has to be fetched, and who came back odd leaves. Neither ends on the day
 * on which it began, so not for who only came in on that.
 */
const eventEnds = (state: WholeState, now: Now): WholeState | null => {
  const { fever, wentOut } = state.town!.events ?? {}
  const today = todayOf(state, TOWN_CONFIG)
  const who = fever?.who ?? wentOut?.who
  const guest = state.guests.find(({ id }) => id === who)
  if (!guest || guest.cameOn >= today) return null
  if (fever?.does === "lies" && fever.given === undefined)
    return tick(
      ...([
        innWorld,
        withEvents(state, { fever: { ...fever, until: 0 } }),
      ] as const),
      now,
    )
  if (wentOut?.does === "goes") {
    const { step } = NEW_EVENTS.find(({ id }) => id === "went-out")!
    const since = Math.max(0, wentOut.since - 2 * TOWN_CONFIG.stepsPerDay)
    const stands = { ...wentOut, does: "stands", since } as const
    return step!(
      ...([innWorld, withEvents(state, { wentOut: stands }), 1] as const),
      TOWN_CONFIG,
    )
  }
  return null
}

/** One thing after another that comes on a day in a town. */
const eventsBegin = (state: WholeState): [string, WholeState][] => {
  const { note: _, talks: __, ...on } = state.town!.events ?? {}
  void [_, __]
  if (Object.keys(on).length > 0) return []
  return NEW_EVENTS.map(({ id, start }) => [
    `${id} begins`,
    hungUp(start(innWorld, state, TOWN_CONFIG)),
  ])
}

/** Each of these next states, by what has happened, and what comes of it a step later. */
export const whatIf = (
  state: WholeState,
  now: Now,
): readonly (readonly [string, WholeState])[] => {
  const { town, yard } = state
  if (!town || town.opening || town.night?.first) return []
  const ids = state.players.map(({ id }) => id)
  const out = ids.filter((id) => yard?.fighters[id])
  const inside = ids.filter((id) => !out.includes(id))
  const begun = eventsBegin(state)
  const all: readonly (readonly [string, WholeState | null])[] = [
    ["the air ends", airEnds(state, now)],
    ...begun,
    ...begun.map(
      ([what, each]) => [`${what} and ends`, eventEnds(each, now)] as const,
    ),
    ["it ends", eventEnds(state, now)],
    [
      "they go out",
      inside.length > 0 ? goOut(state, town, false, inside) : null,
    ],
    ...(["home", "down"] as const).map(
      (how) =>
        [
          `they come ${how}`,
          out.length > 0
            ? comeIn(innWorld, state, out, how, TOWN_CONFIG)
            : null,
        ] as const,
    ),
  ]
  return all.flatMap(([what, next]) =>
    next
      ? [
          [what, next] as const,
          [`${what}, a step later`, tick(innWorld, next, {})] as const,
        ]
      : [],
  )
}
