import { newcomer, roomsFreeOn, withLuggageOf } from "./arrivals"
import { dayOf, MINUTES_PER_DAY, timeAfter, timeOf, todayOf } from "./clock"
import type { Config } from "./config"
import { upFromSeat } from "./days"
import type { LineId } from "./dialogue"
import { freeSeats } from "./routine"
import { shared, replaced } from "./shared"
import { withoutSaid } from "./speech"
import { isTalkedTo, isWaitingSeated } from "./standing"
import type { Early, LobbyFault } from "./guestState"
import { wantsCoffee, isMachineFree } from "./coffee"
import { isBroken } from "./disrepair"
import { litterIn } from "./litter"
import { isLitter } from "./minding"
import { isNear } from "./reach"
import type { GameState, Guest } from "./state"
import { saysVacancy } from "./vacancy"
import { roomAt, type World } from "./world"

/*
 * On some later days somebody comes in hours before anybody has left: see laterEvents.ts.
 * They ask at the desk like everybody else, but if nobody has a key for them they go and
 * sit in the lobby. There any player can give them the key of a room that is free. After
 * three hours they have had enough of that, and are at the desk like others from then on.
 *
 * While they sit there they look round every now and then. They speak of one thing that is
 * wrong at a time, and mind it only if it is still so a good while later. If it is all in
 * order they like the place. They fetch a coffee once there is some.
 */

/** What they say with nobody talking to them. */
const LINES = [
  ...([
    "dontMindMe",
    "isThatDecor",
    "smellsNoCoffee",
    "countsCobwebs",
  ] as const),
  ...(["boardIsLoose", "writesItDown", "notOneCobweb"] as const),
] as const satisfies readonly LineId[]

/** What they say of each thing as they first see it, in the order they look. */
export const REMARKED = {
  ...{ litter: "isThatDecor", coffee: "smellsNoCoffee" },
  ...{ webs: "countsCobwebs", boards: "boardIsLoose" },
} as const satisfies Record<LobbyFault, LineId>
/** What each comes to cost them: see stays.ts. */
const MINDED = {
  ...{ litter: "sawLitter", coffee: "noCoffee" },
  ...{ webs: "sawCobwebs", boards: "sawBrokenFloor" },
} as const satisfies Record<LobbyFault, keyof Guest>
const FAULTS = Object.keys(REMARKED) as LobbyFault[]

/**
 * The state with somebody who comes in far too early, at the end of the street. Nobody
 * does if there won't be a room for them all day, or while the sign out front is off.
 */
export const bringEarly = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const { arrivals, step } = state
  const now = timeOf(state, config)
  const today = dayOf(now, config)
  if (
    !world.wayOut ||
    !saysVacancy(state) ||
    roomsFreeOn(world, state, today, config).length === 0
  )
    return state
  // Who has a name comes later: see arrivals.ts.
  const { named: _, ...troubles } = state.troubles
  void _
  // As those are drawn who come during a step
  const before = { ...state, troubles, step: step - 1 }
  const { guest, random } = newcomer(world.wayOut, before, config)
  const until = Math.floor(now) + config.earlyGuest.stays
  const { coffee } = config
  // Whoever is up so early could do with one.
  const { rises } = guest.craving ?? { rises: coffee.rises.from }
  const craving = { level: coffee.full, at: Math.floor(now), rises }
  return {
    ...{ ...state, random },
    guests: [...state.guests, { ...guest, craving, early: { until } }],
    arrivals: { ...arrivals, came: arrivals.came + 1 },
    luggage: withLuggageOf(world, state, guest, config),
  }
}

/** The inn with all who sleep there checking out today, for rooms to be free by the evening. */
export const lastDayOfAll = (
  _: World,
  state: GameState,
  config: Config,
): GameState => {
  const today = todayOf(state, config)
  const alarm = today * MINUTES_PER_DAY + config.wakeToCheckOut.to
  return {
    ...state,
    guests: state.guests.map((guest) => ({
      ...guest,
      ...{ checksOut: today, alarm },
    })),
  }
}

type Around = Pick<
  GameState,
  | ("step" | "playFrom" | "visit" | "players" | "guests" | "fixtures")
  | (
      | "litter"
      | "bags"
      | "towels"
      | "cups"
      | "trays"
      | "keepsakes"
      | "linen"
      | "webs"
      | "boards"
    )
  | ("numbers" | "stories" | "wedding" | "party")
>

/** Somebody at the desk, who sits down once they were answered, or have stood there for long enough. */
const stand = (
  world: World,
  state: Around,
  guest: Guest,
  config: Config,
): Guest => {
  const { answer, kept: _, promisedKey: __, ...others } = guest
  void [_, __]
  // Whatever they were told, it isn't the key of a room.
  const isAnswered = answer !== undefined && answer !== "none"
  const hasStood = guest.unanswered >= config.earlyGuest.standsSteps
  const [seat] = freeSeats(world, state, config)
  if (!(isAnswered || hasStood) || !seat) return guest
  const says = { line: "dontMindMe", since: state.step + 1 } as const
  return { ...others, says, plan: "goSit", seat: seat.id }
}

/** Somebody who has sat there for too long, and gets up to ask at the desk again. */
const haveEnough = (
  { early: _, ...guest }: Guest,
  { longWaitSteps }: Config,
): Guest => {
  void _
  return upFromSeat({ ...guest, waited: longWaitSteps })
}

/** What is wrong with the lobby now, for somebody who sits there. */
const faultsIn = (
  world: World,
  state: Around,
  guest: Guest,
  now: number,
  config: Config,
): readonly LobbyFault[] => {
  const room = roomAt(world, guest.place)
  const { webs = [], boards = [] } = world.rooms[room]
  const far = config.earlyGuest.boardTiles * config.unitsPerTile
  const isWrong: Readonly<Record<LobbyFault, boolean>> = {
    litter: litterIn(world, state, room, config).some((lying) =>
      isLitter(world, state, lying, config),
    ),
    coffee:
      wantsCoffee(world, guest, now, config) && !isCoffeeMade(world, state),
    webs: webs.some(
      ({ id }) =>
        !(Object.hasOwn(state.webs, id) && "backAt" in state.webs[id]),
    ),
    boards: boards.some(
      (board) =>
        isBroken(board) &&
        state.boards[board.id] !== "mended" &&
        isNear(guest.place, board, far),
    ),
  }
  return FAULTS.filter((fault) => isWrong[fault] && !guest[MINDED[fault]])
}

const isCoffeeMade = (
  { coffee }: World,
  { fixtures }: Pick<GameState, "fixtures">,
) => coffee !== undefined && fixtures[coffee.machine].done

/**
 * Somebody who looks round. First they mind what they spoke of long ago, then they speak
 * of something new, and only with nothing wrong they like it there.
 */
const lookRound = (
  world: World,
  state: Around,
  guest: Guest & Readonly<{ early: Early }>,
  now: number,
  config: Config,
): Guest => {
  const { early } = guest
  const { told = {} } = early
  const { grace, looksEvery, stays } = config.earlyGuest
  const at = Math.floor(now)
  const says = (line: LineId) => ({ says: { line, since: state.step + 1 } })
  const looked = { ...guest, busyUntil: at + looksEvery }
  const faults = faultsIn(world, state, guest, now, config)
  const due = faults.find((fault) => at >= (told[fault] ?? Infinity) + grace)
  if (due) {
    const { nearWebs, nearBoards, ...others } = looked
    return {
      ...others,
      ...(due !== "webs" && nearWebs !== undefined && { nearWebs }),
      ...(due !== "boards" && nearBoards !== undefined && { nearBoards }),
      ...{ [MINDED[due]]: true, ...says("writesItDown") },
    }
  }
  const isFresh = (fault: LobbyFault) => told[fault] === undefined
  const fresh = faults.find(isFresh)
  if (fresh) {
    const next = { ...early, told: { ...told, [fresh]: at } }
    return { ...looked, early: next, ...says(REMARKED[fresh]) }
  }
  const hasMinded = FAULTS.some((fault) => guest[MINDED[fault]])
  const isSure = at >= early.until - stays + grace
  if (faults.length > 0 || hasMinded || guest.likedLobby || !isSure)
    return looked
  return { ...looked, likedLobby: true, ...says("notOneCobweb") }
}

/** Somebody who sits there, and may have something to do now. */
const sitOn = (
  world: World,
  state: Around,
  guest: Guest & Readonly<{ early: Early }>,
  now: number,
  config: Config,
): Guest => {
  const { early, busyUntil, likedLobby } = guest
  if (now >= early.until) return haveEnough(guest, config)
  if (busyUntil === undefined)
    return {
      ...guest,
      busyUntil: Math.floor(now) + config.earlyGuest.looksEvery,
    }
  if (now < busyUntil) return guest
  const isForCoffee =
    isCoffeeMade(world, state) &&
    wantsCoffee(world, guest, now, config) &&
    isMachineFree(world, state, guest, now, config)
  if (isForCoffee) return upFromSeat(guest)
  // They have seen it all, and are pleased.
  return likedLobby ? guest : lookRound(world, state, guest, now, config)
}

/** The guests as they begin a step, with who came in far too early. */
export const stepEarly = (
  world: World,
  state: Around,
  config: Config,
): GameState["guests"] => {
  if (!state.guests.some(({ early }) => early)) return state.guests
  const now = timeAfter(state, config)
  const stepOne = (around: Around, each: Guest): Guest => {
    const { step, players } = around
    const { early } = each
    if (!early || isTalkedTo(players, each.id)) return each
    const guest = withoutSaid(each, LINES, step, config)
    if (guest.plan === "wait") return stand(world, around, guest, config)
    return isWaitingSeated(guest)
      ? sitOn(world, around, { ...guest, early }, now, config)
      : guest
  }
  const { guests } = state.guests.reduce<Around>(
    (around, guest) => ({
      ...around,
      guests: replaced(around.guests, guest, stepOne(around, guest)),
    }),
    state,
  )
  return shared(state.guests, guests)
}
