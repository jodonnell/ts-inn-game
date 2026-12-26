import { isBarOpen, isBarSeat, isBarTime, whoIsInBar } from "@/src/sim/bar"
import { barStationsIn, type Station } from "@/src/sim/barStations"
import { timeOf } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import { drinkersIn } from "@/src/sim/drinkers"
import { isPowerOut } from "@/src/sim/power"
import type { GameState, Glass } from "@/src/sim/state"
import { middleOf, type Place, type World } from "@/src/sim/world"
import { recordAt } from "../records"
import type { Loop, Play } from "../sounds"
import type { Heard, Listener } from "./listener"

/*
 * What is heard of the bar: how many guests are there, its jukebox, and all that is done
 * with glasses.
 */

/** Its guests are heard in the passage, and a little in the lobby. */
const HEARS_GUESTS: Heard = { loud: 7, silent: 24, throughWalls: 0.35 }
const HEARS_TUNE: Heard = { loud: 5, silent: 26, throughWalls: 0.3 }
const HEARS_GLASSES: Heard = { loud: 4, silent: 13 }
/** One guest is this loud, and so many are as loud as it gets. */
const MURMUR = { one: 0.3, most: 6 }

type BarLoop = Extract<Loop, "murmur" | "tune" | "pour" | "shaker">
const SILENT: Readonly<Record<BarLoop, number>> = {
  ...{ murmur: 0, tune: 0, pour: 0, shaker: 0 },
}

/** Where a glass is, for two of them to be compared. */
const whereIs = ({ at }: Glass) =>
  at.kind === "sink" ? "sink" : at.kind === "seat" ? at.seat : at.by

export const createBarEars = ({
  world,
  listener,
  play,
  config,
}: Readonly<{
  world: World
  listener: Listener
  play: Play
  config: Config
}>) => {
  const { loudnessAt, placeIn } = listener
  const { bar } = world
  const jukebox =
    bar === undefined
      ? undefined
      : world.rooms[bar].furniture.find(({ kind }) => kind === "jukebox")
  const stations = new Map(
    barStationsIn(world).map((area) => [area.id, middleOf(area)]),
  )

  /** What goes on there, as loud as one hears it. */
  const barHeard = (state: GameState): Readonly<Record<BarLoop, number>> => {
    if (!state.bar || !placeIn(state)) return SILENT
    const heard = (at: Place | undefined, how: Heard) =>
      at ? loudnessAt(state, at, how) : 0
    const guests = drinkersIn(state).filter(({ seat }) =>
      isBarSeat(world, seat),
    )
    const share = Math.min(1, guests.length / MURMUR.most)
    const [guest] = guests
    const isOn =
      isBarOpen(state, config) &&
      isBarTime(timeOf(state, config), config) &&
      !isPowerOut(state) &&
      (guests.length > 0 || whoIsInBar(world, state).length > 0) &&
      // The inn has music of its own then.
      recordAt(state, config) === null
    const made = (id: Station) => {
      const pour = state.bar?.pours?.[id]
      return pour && !pour.over ? heard(stations.get(id), HEARS_GLASSES) : 0
    }
    return {
      murmur: guest
        ? (MURMUR.one + (1 - MURMUR.one) * share) *
          heard(guest.place, HEARS_GUESTS)
        : 0,
      tune: isOn && jukebox ? heard(middleOf(jukebox), HEARS_TUNE) : 0,
      pour: Math.max(made("beer"), made("whiskey"), 0.5 * made("glasses")),
      shaker: made("cocktail"),
    }
  }

  /** The glasses that are put down or taken up, and who pays. */
  const hearBar = (last: GameState, state: GameState) => {
    const [was = {}, now = {}] = [last.bar?.glasses, state.bar?.glasses]
    if (state.bar === last.bar && state.guests === last.guests) return
    const counter = stations.get("beer")
    if (!counter) return
    const loudness = loudnessAt(state, counter, HEARS_GLASSES)
    if (loudness === 0) return
    const isMoved = Object.keys(now).some(
      (id) => was[id] !== undefined && whereIs(was[id]) !== whereIs(now[id]),
    )
    if (isMoved) play("clink", { loudness })
    const hadBefore = new Map(
      drinkersIn(last).map(({ id, bar }) => [id, bar?.had]),
    )
    const isPaid = drinkersIn(state).some(
      ({ id, bar: visit }) => (visit?.had ?? 0) > (hadBefore.get(id) ?? 0),
    )
    if (isPaid) play("register", { loudness: 0.5 * loudness })
  }
  return { barHeard, hearBar }
}
