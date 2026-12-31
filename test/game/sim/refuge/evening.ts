import { NO_INPUT, type PlayerInput } from "@/src/shared/sim/input"
import { REFUGE } from "@/src/outside/town/sim/map/refuge"
import { TILE, type LootId } from "@/src/outside/town/sim/place"
import { packOf } from "@/src/outside/town/sim/packing"
import { inTown } from "@/src/game/sim/refuge/places"
import {
  PEOPLE,
  type PersonId,
  type Refuge,
  type Thing,
} from "@/src/game/sim/refuge/state"
import { talkOf } from "@/src/game/sim/refuge/talk"
import type { Wishes } from "@/src/game/sim/refuge/wishes"
import { beginSpotter } from "@/src/game/sim/spotter/begin"
import { asOne } from "@/src/game/sim/spotter/seats"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import { tickSpotter } from "@/src/game/sim/spotter/tick"
import { comeHome } from "@/src/game/sim/spotter/trip"

/*
 * What the tests of the diner share: one of the two, who comes home with things, and talks to
 * people. The other one does nothing.
 */

export const ID = "p1"
const FRIEND = "p2"
export const begin = (seed = 3) => beginSpotter({ seed, players: [ID, FRIEND] })
/** All of the diner as that one has it. */
export const refugeOf = (state: SpotterState): Refuge => asOne(state, ID).refuge

/** With each of them asking for this. */
export const wanting = (
  state: SpotterState,
  wants: Partial<Record<PersonId, Thing>>,
): SpotterState => {
  const { wishes } = state.refuge
  const all = PEOPLE.map((who) => [
    ...[who, { ...wishes[who], wants: wants[who] ?? wishes[who].wants }],
  ])
  const next = Object.fromEntries(all) as Wishes
  return { ...state, refuge: { ...state.refuge, wishes: next } }
}

export const step = (
  state: SpotterState,
  input: Partial<PlayerInput> = {},
): SpotterState => tickSpotter(state, { [ID]: { ...NO_INPUT, ...input } })

export const wait = (state: SpotterState, steps: number): SpotterState =>
  Array.from({ length: steps }).reduce<SpotterState>((now) => step(now), state)

/** Out of the door, as one is asked there. */
export const goOut = (state: SpotterState) =>
  choose(at(state, REFUGE.inside), "go")

/** Home with this in the backpack, on the evening of the day that it is. */
export const homeWith = (
  state: SpotterState,
  what: readonly LootId[],
  how: "home" | "fell" = "home",
): SpotterState => {
  const out = state.refuge.phase === "out" ? state : goOut(state)
  const { night } = out.town!
  const packs = { [ID]: packOf(what, 24) }
  return comeHome(
    { ...out, town: { ...out.town!, night: { ...night!, packs } } },
    how,
  )
}

/** The player there, who presses E. */
export const at = (
  state: SpotterState,
  { x, y }: Readonly<{ x: number; y: number }>,
): SpotterState => {
  const { yard } = state
  const own = { ...yard.fighters[ID], ...inTown(yard.map, { x, y }) }
  const fighters = { ...yard.fighters, [ID]: own }
  return step(
    { ...state, yard: { ...yard, fighters } },
    { interactPressed: true },
  )
}

export const talkTo = (state: SpotterState, who: PersonId) => {
  const { x, y } = state.refuge.people[who]
  return at(state, { x: x / TILE, y: y / TILE })
}

export const choose = (state: SpotterState, choice: string): SpotterState => {
  const talk = talkOf(refugeOf(state))
  if (!talk?.choices.includes(choice))
    throw new Error(`No ${choice} among ${talk?.choices.join(", ")}`)
  return step(state, { choice })
}

/** Goes to them, says this, and leaves. */
export const tell = (
  state: SpotterState,
  who: PersonId,
  ...choices: readonly string[]
) => {
  const said = choices.reduce(choose, talkTo(state, who))
  return refugeOf(said).talk ? choose(said, "bye") : said
}

/** Holds E for so many steps, and lets go. */
export const press = (state: SpotterState, steps: number) =>
  step(
    Array.from({ length: steps }).reduce<SpotterState>(
      (now) => step(now, { interactHeld: true }),
      // It was let go since the last time.
      step(state),
    ),
  )

export const sleep = (state: SpotterState) => {
  const isTalking = refugeOf(state).talk !== undefined
  const free = isTalking ? choose(state, "bye") : state
  return choose(at(free, REFUGE.bed), "sleep")
}
export const wake = (state: SpotterState) => step(state, { choice: "wake" })
