import { isAsleep, isInSeat, isUpset } from "./beds"
import { stepsIn, timeOf, todayOf } from "./clock"
import { withoutCup } from "./coffee"
import type { Config } from "./config"
import { headOut } from "./days"
import type { LineId } from "./dialogue"
import { isWithinTiles } from "./hearing"
import { isInScene } from "./mice"
import { canBeOnPhone, isOnPhone } from "./phone"
import { seatWith } from "./seats"
import { withChanged } from "./shared"
import { isSaidBy, lineSteps, withoutSaid } from "./speech"
import { isInTalk } from "./standing"
import type { GameState, Guest, Want } from "./state"
import { allStayIn } from "./tryOut"
import type { World } from "./world"

/*
 * Edgar, who retired yesterday after forty years as a night porter, and stays as a guest.
 * Once the phone at the front desk has rung twice he comes down to it, and takes the call
 * if no player has. He promises whatever is asked for, and something else besides, which
 * the players are to bring: the guest waits for both, one after the other. He keeps none of
 * it himself, but tells a player what it was as soon as one is near, and goes back up.
 */

/** What he says on the phone, by what is asked for. */
const ANSWERS = {
  ...{ towel: "portersTowel", toilet: "portersToilet" },
  ...{ coffee: "portersCoffee", bin: "portersBin" },
  ...{ cobweb: "portersCobweb", sheets: "portersSheets" },
} as const satisfies Record<Want, LineId>

/** What he may promise besides, and how he tells that. */
const EXTRAS = {
  ...{ coffee: "promisedCoffee", towel: "promisedTowel" },
  sheets: "promisedSheets",
} as const satisfies Partial<Record<Want, LineId>>
type Extra = keyof typeof EXTRAS
const isExtra = (what: Want | undefined): what is Extra =>
  what !== undefined && Object.hasOwn(EXTRAS, what)

/** All that he says about it. */
export const PORTERS_LINES: readonly LineId[] = [
  ...Object.values(ANSWERS),
  ...Object.values(EXTRAS),
  ...(["promisedNoMore", "wasQuicker", "rangTooShort"] as const),
]

type Around = Pick<
  GameState,
  | ("step" | "playFrom" | "phone" | "players" | "guests" | "doors")
  | ("bins" | "towels" | "laundry")
>

/** What he could promise a guest besides what they want: only what players can bring. */
const extrasFor = (
  world: World,
  { guests, laundry }: Around,
  { craving }: Guest,
  asked: Want,
): readonly Extra[] => {
  const spoken = (what: Want) =>
    guests.filter(
      ({ wants, promised }) => wants?.what === what || promised === what,
    ).length
  const has: Record<Extra, boolean> = {
    coffee: craving !== undefined && world.coffee !== undefined,
    towel: laundry.towels > spoken("towel"),
    sheets: laundry.sheets > spoken("sheets"),
  }
  return (Object.keys(has) as Extra[]).filter(
    (what) => what !== asked && has[what],
  )
}

/** Whether he can leave what he does for the phone. */
const canSetOff = (players: Around["players"], guest: Guest): boolean => {
  const { plan, doing } = guest
  const isAbout =
    plan === "goUp" ||
    plan === "goSit" ||
    plan === "sit" ||
    plan === "getCoffee" ||
    plan === "atMachine" ||
    (plan === "stay" && doing !== undefined)
  return (
    isAbout &&
    !guest.through &&
    !guest.abed &&
    !guest.bitten &&
    !isAsleep(guest) &&
    !isUpset(doing) &&
    !isInScene(doing) &&
    !isInTalk(players, guest.id)
  )
}

/** Him on his way down, once he is up from his bed or his chair. */
const setOff = (world: World, guest: Guest): Guest => {
  if (guest.plan === "stay") return headOut(guest, "toPhone")
  const { seat, doing: _, busyUntil: __, ...up } = withoutCup(guest)
  void [_, __]
  const place = isInSeat(guest) ? seatWith(world, seat)?.beside : undefined
  return { ...up, place: place ?? guest.place, plan: "toPhone" }
}

/** Him on his way back up. */
const goBack = ({ onCall: _, busyUntil: __, ...guest }: Guest): Guest => {
  void [_, __]
  return { ...guest, plan: "goUp", doing: "toBed" }
}

/** Him once he has told what he promised, if a player is there to hear it. */
const tell = (
  world: World,
  { step, players, guests, doors }: Around,
  guest: Guest,
  config: Config,
): Guest => {
  const { tells, ...told } = guest
  if (!tells) return guest
  const caller = guests.find(({ id }) => id === tells.by)
  // It is all done, or can't be any more.
  if (!caller?.wants || caller.room === null) return told
  const isBusy =
    guest.onCall !== undefined ||
    guest.plan === "out" ||
    isAsleep(guest) ||
    isUpset(guest.doing) ||
    isInScene(guest.doing) ||
    (guest.says !== undefined && !isSaidBy(guest.says, step, config))
  const isHeard = players.some(
    (player) =>
      !player.away &&
      !player.talk &&
      player.inBed === undefined &&
      isWithinTiles(
        ...([world, doors, player, guest] as const),
        ...([config.porter.tellsWithin, config] as const),
      ),
  )
  if (isBusy || !isHeard) return guest
  const line = isExtra(tells.also) ? EXTRAS[tells.also] : "promisedNoMore"
  return { ...told, says: { line, since: step, room: caller.room } }
}

/**
 * What he does about the phone in a step, after all that players do about it. A call that
 * he is cut off from comes again, as any other does.
 */
const answer = (
  world: World,
  after: Around,
  guest: Guest,
  config: Config,
): Pick<GameState, "phone" | "guests" | "bins"> => {
  const { step, phone, players, guests, bins } = after
  const { id, plan, onCall, says } = guest
  const change = (changed: Guest, all = guests) => ({
    ...{ phone, bins },
    guests: withChanged(all, id, () => changed),
  })
  const { rings, ...silent } = phone

  if (onCall) {
    const { by, what, since } = onCall
    const caller = guests.find((each) => each.id === by)
    if (!caller || !canBeOnPhone(caller)) return change(goBack(guest))
    if (step < since + lineSteps(ANSWERS[what], config)) return after
    const now = Math.floor(timeOf(after, config))
    const extras = extrasFor(world, after, caller, what)
    // As good as by chance, as nobody gets there at a set step
    const also = extras.length > 0 ? extras[step % extras.length] : undefined
    const { onCall: _, ...done } = guest
    void _
    const asked = withChanged(guests, by, (each) => ({
      ...{ ...each, wants: { what, since: step }, calledAt: now },
      ...(also && { promised: also }),
    }))
    return {
      ...change(
        {
          ...{ ...done, busyUntil: now + config.porter.waits },
          tells: { by, ...(also && { also }) },
        },
        asked,
      ),
      phone: {
        ...{ ...phone, last: what },
        calls: phone.calls.filter((call) => call.by !== by),
      },
      bins:
        what === "bin" && caller.room !== null
          ? { ...bins, [caller.room]: config.binHolds }
          : bins,
    }
  }

  const what = phone.calls.find(({ by }) => by === rings?.by)?.what
  if (rings && what && plan === "onPhone") {
    const says = { line: ANSWERS[what], since: step }
    const call = { by: rings.by, what, since: step }
    return { ...change({ ...guest, says, onCall: call }), phone: silent }
  }
  if (rings) {
    const { setsOffAfter } = config.porter
    const isTime = step >= rings.since + stepsIn(setsOffAfter, config)
    return isTime && canSetOff(players, guest)
      ? change(setOff(world, guest))
      : after
  }
  if (plan === "toPhone") {
    const line = players.some(isOnPhone) ? "wasQuicker" : "rangTooShort"
    return change({ ...goBack(guest), says: { line, since: step } })
  }
  if (plan !== "onPhone") return after
  const { tells, busyUntil = 0 } = guest
  const isWaiting = tells !== undefined && timeOf(after, config) < busyUntil
  const isTelling = says !== undefined && !isSaidBy(says, step, config)
  return isWaiting || isTelling ? after : change(goBack(guest))
}

/** The state after another step of his, if he is there. */
export const stepPorter = (
  world: World,
  after: Around,
  config: Config,
): Pick<GameState, "phone" | "guests" | "bins"> => {
  const { step, phone, guests, bins } = after
  const porter = guests.find(({ named }) => named === "edgar")
  if (!porter) return { phone, guests, bins }
  const heard = withChanged(guests, porter.id, (guest) =>
    tell(world, after, withoutSaid(guest, PORTERS_LINES, step, config), config),
  )
  const now = { ...after, guests: heard }
  const him = heard.find(({ id }) => id === porter.id)!
  const {
    phone: rung,
    guests: all,
    bins: full,
  } = answer(...([world, now, him, config] as const))
  return { phone: rung, guests: all, bins: full }
}

/**
 * An inn to try him out in, with him in a room already, and two others who ring as soon as
 * the event begins, or a little later.
 */
export const settleEdgar = (
  world: World,
  before: GameState,
  config: Config,
): GameState => {
  const state = allStayIn(world, before, config)
  const [one, two, ...others] = state.guests.toSorted((one, other) =>
    one.room! < other.room! ? -1 : 1,
  )
  const due = state.troubles.due.find(({ id }) => id === "edgar")?.at
  if (!one || !two || others.length === 0 || due === undefined) return state
  const { nights, ...nature } = config.named.edgar
  const { rises, falls } = config.traits[nature.trait]
  const edgar: Guest = {
    ...{ ...two, ...nature, named: "edgar" },
    checksOut: todayOf(state, config) + nights,
    tired: { ...two.tired, rises: rises.from, falls: falls.from },
  }
  return {
    ...state,
    guests: state.guests.map((guest) => (guest === two ? edgar : guest)),
    phone: {
      ...state.phone,
      calls: [
        { at: due, by: one.id, what: "towel" },
        { at: due + 180, by: others[0].id, what: "sheets" },
      ],
    },
  }
}
