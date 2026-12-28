import { residentsIn, nextToFind } from "@/src/game/sim/residents"
import { burnsInADay, TANK } from "@/src/game/sim/generator"
import { headsOf, portionsOf } from "@/src/game/sim/portions"
import type { Town, WholeState } from "@/src/game/sim/state"
import { innHas, packAtHome } from "@/src/game/sim/storeroom"
import { TOWN_CONFIG } from "@/src/game/sim/config"
import type { LootId } from "@/src/outside/town/sim/place"
import { whatIn } from "@/src/outside/town/sim/packing"
import { innWorld } from "@/src/sim/rooms"
import { worldOf } from "@/src/sim/wings"
import { projectsOf } from "@/src/sim/projects"
import { dayOf, timeOf } from "@/src/sim/clock"

/* What an inn has too little of, as somebody who minds it would see it. */

const inPacks = (town: Town, what: LootId): number =>
  Object.keys(town.people)
    .flatMap((id) => whatIn(packAtHome(town, id)))
    .filter((each) => each === what).length

/** What there is of it, wherever it lies at home. */
export const hasIn = (town: Town, what: LootId): number =>
  innHas(town, what) + inPacks(town, what)

export type Lacks = Readonly<{
  /** What to look for, that which matters most first. */
  wants: readonly LootId[]
  /** Some of it can't wait for another day. */
  isDire: boolean
}>

/** What is still to be built takes so many of these. */
export const toBuildWith = ({
  projects,
}: Pick<WholeState, "projects">): Readonly<Partial<Record<LootId, number>>> => {
  const all: Partial<Record<LootId, number>> = {}
  for (const [id, { stage, paid }] of projectsOf({ projects }))
    for (const { takes } of TOWN_CONFIG.projects[id].stages.slice(
      paid ? stage + 1 : stage,
    ))
      for (const [what, many] of Object.entries(takes) as [LootId, number][])
        all[what] = (all[what] ?? 0) + many
  return all
}

/** What the next stage of the first that is to be built lacks. */
const nextToBuild = (state: WholeState): readonly LootId[] => {
  const town = state.town!
  for (const [id, { stage, paid }] of projectsOf(state)) {
    const next = TOWN_CONFIG.projects[id].stages[paid ? stage + 1 : stage]
    const takes = Object.entries(next?.takes ?? {}) as [LootId, number][]
    const lacks = takes.flatMap(([what, many]) =>
      Array.from({ length: Math.max(0, many - hasIn(town, what)) }, () => what),
    )
    if (lacks.length > 0) return lacks
  }
  return []
}

/** Whether there is a car left with fuel today. A pump gives more, but is loud. */
const hasCars = (state: WholeState): boolean => {
  const { today, night } = state.town!
  const day = dayOf(timeOf(state, TOWN_CONFIG), TOWN_CONFIG)
  const cars =
    night?.cars ?? (today?.day === day ? today.left?.cars : undefined)
  return cars === undefined || Object.keys(cars).length > 0
}

export const lacksOf = (state: WholeState, daysAhead: number): Lacks => {
  const town = state.town!
  const heads = Math.max(1, headsOf(state).length)
  const days = {
    food: (portionsOf(town) + 4 * inPacks(town, "food")) / heads,
    water: (portionsOf(town, "water") + 4 * inPacks(town, "water")) / heads,
    littleFuel:
      (town.tank +
        TANK.can * hasIn(town, "fuel") +
        TANK.small * hasIn(town, "littleFuel")) /
      burnsInADay(state),
  }
  const { fever } = town.events ?? {}
  const isIll =
    fever !== undefined &&
    fever.does !== "leaves" &&
    fever.given === undefined &&
    hasIn(town, "medicine") === 0
  const short = (Object.keys(days) as (keyof typeof days)[])
    .filter((what) => days[what] < daysAhead)
    .toSorted((one, other) => days[one] - days[other])
    .flatMap((what): LootId[] =>
      what !== "littleFuel"
        ? [what]
        : hasCars(state)
          ? ["littleFuel", "littleFuel"]
          : ["fuel"],
    )
  const { favor } = town
  const asked =
    favor && !favor.over && hasIn(town, favor.what) === 0 ? [favor.what] : []
  const tips = (town.tips ?? []).map(({ what }) => what)
  return {
    wants: [
      ...(isIll ? (["medicine"] as const) : []),
      // What runs out first, and then what gets the inn on: not only ever more of the same
      ...short.filter((what) => what === short[0]),
      ...[...nextToBuild(state), ...asked],
      ...short.filter((what) => what !== short[0]),
      ...tips,
    ],
    isDire: isIll || Object.values(days).some((left) => left < 0.75),
  }
}

/** So many rooms are to be left for guests, who pay for all else. */
const FOR_GUESTS = 2

/** Whether somebody could still be brought home, and there is a room to have for them. */
export const canSaveOne = (state: WholeState): boolean => {
  const { town, closedRooms } = state
  const rooms =
    Object.keys(worldOf(innWorld, state).guestRooms).length - closedRooms.length
  const live = residentsIn(town!).length
  return nextToFind(town!) !== undefined && rooms - live > FOR_GUESTS
}

/** Whether they have been told of who is shut in out there. */
export const knowsOfCaptive = ({ night, heard }: Town): boolean =>
  night?.captive !== undefined && heard.includes(night.captive.who)
