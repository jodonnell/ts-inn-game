import { ceremonyOf, dayPaid, paidOn } from "./ceremony"
import { CONFIG, type Config } from "./config"
import type { ChoiceId, LineId, PageChoiceId } from "./dialogue"
import { leftUndoneIn } from "./faults"
import type { PlayerInput } from "./input"
import type { GameState, Payment, Player } from "./state"
import { answersWithInteract } from "./interaction"
import { sumOf } from "./money"
import { toldTo } from "./talking"
import type { World } from "./world"

/** The guest rooms with this left undone in them, on this day. */
const roomsLeftWith = (
  world: World,
  state: GameState,
  what: "room" | "bin",
  day: number,
) =>
  Object.keys(world.guestRooms).filter(
    (room) => leftUndoneIn(world, state, room, day) === what,
  )

/** How a day went, for whoever goes to bed at the end of it. */
export type DayReport = Readonly<{
  /** The money that guests paid on it, and on all days until then. */
  taken: number
  takenInAll: number
  /** Who checked out on it, in the order they did. */
  checkedOut: readonly Omit<Payment, "guest" | "paidAt">[]
  /** The guest rooms that aren't made up, by their names. */
  undone: readonly string[]
  /** Those that only lack an empty bin to be fully clean. */
  binsLeft: readonly string[]
}>

/** It is worked out from what the state keeps, and never kept itself. */
export const dayReportOf = (
  world: World,
  state: GameState,
  day: number,
  config: Config,
): DayReport => {
  const onDay = paidOn(state, day, config)
  return {
    taken: sumOf(onDay),
    takenInAll: sumOf(
      state.payments.filter((each) => dayPaid(state, each, config) <= day),
    ),
    checkedOut: onDay.map(({ room, amount, stars, reasons }) => ({
      ...{ room, amount, stars, reasons },
    })),
    undone: roomsLeftWith(world, state, "room", day),
    binsLeft: roomsLeftWith(world, state, "bin", day),
  }
}

/** What comes at the end of the day, one after another, for who is in bed. */
export type PageId = "report" | NonNullable<Player["page"]>

/** What closes each. */
const CLOSES: Readonly<Record<PageId, PageChoiceId>> = {
  report: "goOn",
  mortgage: "payMortgage",
}
const PAGE_CHOICES: readonly string[] = Object.values(CLOSES)

/** Whether it is picked on such a page, and is no answer to a guest. */
export const isPageChoice = (choice: string): choice is PageChoiceId =>
  PAGE_CHOICES.includes(choice)

/** The page that somebody has open, if any. */
export const pageOf = ({ reads, page }: Player): PageId | null =>
  reads === undefined ? null : (page ?? "report")

/** What a player can answer now, and what to: a guest's line, or a page. */
export type Asked = Readonly<{
  line: LineId | PageId
  choices: readonly ChoiceId[]
  /** Interact does something else where they are, and doesn't pick an answer. */
  interactActs?: boolean
}>

/** Whether it is a page, and no guest says it. */
export const isPage = (line: Asked["line"]): line is PageId =>
  Object.hasOwn(CLOSES, line)

/**
 * It is null for someone who isn't talking and has no page open. They can't
 * close one at first. And in a game that runs in another window, it is asked of
 * what this one has got. So no press from before it was there can close it.
 */
export const askedOf = (
  world: World,
  state: GameState,
  playerId: string,
  config: Config = CONFIG,
): Asked | null => {
  const player = state.players.find(({ id }) => id === playerId)
  const page = player && pageOf(player)
  if (!page) {
    const told = toldTo(world, state, playerId, config)
    if (!told || !player) return null
    const interactActs = !answersWithInteract(world, state, player, config)
    return { ...told, interactActs }
  }
  return { line: page, choices: player.reads === 0 ? [CLOSES[page]] : [] }
}

/** What they do on a page that others share in, for `settle` in tick.ts. */
export type PageDeed = Readonly<{ kind: "payMortgage"; day: number }>

/**
 * A step of someone who has a page open: all they can do is close it, and skip the
 * reveal of the report. Neither can be done at once, as the press may be meant for
 * something else.
 */
export const stepReader = (
  state: Pick<GameState, "playFrom" | "payments">,
  player: Player,
  { choice, interactPressed }: PlayerInput,
  config: Config,
): Readonly<{ player: Player; did: readonly PageDeed[] }> => {
  const { reads = 0, page, ...closed } = player
  const { closeSteps } = config
  const day = player.inBed ?? 0
  const stays = (reads: number) => ({ player: { ...player, reads }, did: [] })
  if (!page && interactPressed && reads > closeSteps) {
    const { steps } = ceremonyOf(paidOn(state, day, config), config)
    if (steps - reads >= closeSteps) return stays(closeSteps)
  }
  if (reads > 0) return stays(reads - 1)
  if (choice !== CLOSES[page ?? "report"]) return { player, did: [] }
  if (!page)
    return {
      player: { ...closed, page: "mortgage", reads: closeSteps },
      did: [],
    }
  return { player: closed, did: [{ kind: "payMortgage", day }] }
}
