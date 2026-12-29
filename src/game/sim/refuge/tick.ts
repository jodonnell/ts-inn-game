import { inputOf, type Inputs, type PlayerInput } from "@/src/shared/sim/input"
import type { Arena, MapId } from "@/src/outside/combat/sim/yard/arena"
import { stepFighter } from "@/src/outside/combat/sim/yard/fighters"
import { fightingOf } from "@/src/outside/combat/sim/yard/input"
import type { Fighter } from "@/src/outside/combat/sim/yard/state"
import { RAID_YARD } from "@/src/outside/combat/sim/raid/step"
import { arenasOf } from "@/src/outside/town/sim/arenas"
import { isInDoor, stepLeaving } from "@/src/outside/town/sim/leaving"
import { NIGHT } from "@/src/outside/town/sim/numbers"
import { stepStreet } from "@/src/outside/town/sim/stepStreet"
import type { TownMap } from "@/src/outside/town/sim/place"
import { mapOf } from "@/src/outside/town/sim/theMap"
import { sleepOver, wakeUp } from "./night"
import { SHOT } from "./numbers"
import { stepPeople } from "./people"
import { onPlan } from "./places"
import type { RefugeState } from "./state"
import { answered, nearOf, startTalk, stepShot } from "./talk"
import { goOutside, homeFrom } from "./trip"

/* A step of the game in the diner. */

let shut: Readonly<{ id: MapId | undefined; arena: Arena }> | null = null
/** The town with that door shut, as nobody leaves by mistake. */
const indoors = (id: MapId | undefined): Arena => {
  if (shut?.id === id) return shut!.arena
  const map = mapOf(id)
  const { ways } = arenasOf(map)
  const { door } = map.home
  const arena = { ...ways, things: [...ways.things, door] }
  shut = { id, arena }
  return arena
}

/** Whether somebody has gone in by the door in this step, or gets through it running. */
export const isBack = (
  map: TownMap,
  fighter: Fighter,
  goIn: readonly string[],
): boolean => {
  // Whoever runs is through the door before they count as in it.
  const { area } = map.buildings.find((each) => each.id === "diner")!
  return goIn.length > 0 || isInDoor({ ...map.home, door: area }, fighter)
}

const stepOut = (state: RefugeState, inputs: Inputs): RefugeState => {
  const { step, yard: before, town } = state
  const map = mapOf("refuge")
  const { yard, night } = stepStreet(
    map,
    { yard: before, night: town!.night! },
    step,
    inputs,
  )
  const now = step + 1
  const leaving = stepLeaving(map, { yard, night })
  const next: RefugeState = {
    ...{ ...state, step: now, yard },
    town: { ...town!, night: { ...night, ...leaving.night } },
  }
  if (yard.phase.kind === "lost")
    return now - yard.phase.since >= NIGHT.lost ? homeFrom(next, "fell") : next
  const [{ id }] = state.players
  return isBack(map, yard.fighters[id], leaving.goIn)
    ? homeFrom(next, "home")
    : next
}

/** The player walks about in there, and looks where they go. */
const walked = (
  { yard }: RefugeState,
  id: string,
  inputs: Inputs,
  now: number,
): RefugeState["yard"] => {
  const { moveX, moveY, interactPressed, interactHeld, choice, fight } =
    fightingOf(inputs, id)
  const before = yard.fighters[id]
  const { fighter } = stepFighter(
    ...([indoors(yard.map), yard.seed, id, before] as const),
    {
      ...{ moveX, moveY, interactPressed, interactHeld, choice },
      fight: {
        aim: before.way,
        ...(fight?.way !== undefined && { way: fight.way }),
      },
    },
    ...([now, RAID_YARD] as const),
  )
  return { ...yard, fighters: { ...yard.fighters, [id]: fighter } }
}

const stepHome = <S extends RefugeState>(
  state: S,
  id: string,
  input: PlayerInput,
  inputs: Inputs,
  goOut: (state: S) => S,
): S => {
  const now = state.step + 1
  const { refuge } = state
  if (refuge.shot)
    return {
      ...{ ...state, step: now },
      refuge: stepShot(refuge, input.interactHeld, SHOT),
    }
  const people = stepPeople(
    refuge,
    onPlan(state.yard.map, state.yard.fighters[id]),
    now,
  )
  if (refuge.talk) {
    const next = { ...state, step: now, refuge: { ...refuge, people } }
    if (input.choice === null) return next
    if (refuge.talk.with === "door" && input.choice === "go")
      return refuge.phase === "leaving" ? goOut(next) : next
    if (refuge.talk.with === "bed" && input.choice === "sleep")
      return refuge.phase === "evening" ? sleepOver(next) : next
    return { ...next, refuge: answered(next.refuge, input.choice) }
  }
  const yard = walked(state, id, inputs, now)
  const next = { ...state, step: now, yard, refuge: { ...refuge, people } }
  const near = input.interactPressed ? nearOf(next) : null
  return near ? { ...next, refuge: startTalk(next.refuge, near) } : next
}

/** A step of any part of a day but that out there. `goOut` is what comes of going out. */
export const tickIndoors = <S extends RefugeState>(
  state: S,
  inputs: Inputs,
  goOut: (state: S) => S,
): S => {
  const [{ id }] = state.players
  const input = inputOf(inputs, id)
  const { phase } = state.refuge
  if (phase === "leaving" || phase === "evening")
    return stepHome(state, id, input, inputs, goOut)
  const next = { ...state, step: state.step + 1 }
  return phase === "morning" && input.choice === "wake" ? wakeUp(next) : next
}

export const tickRefuge = (state: RefugeState, inputs: Inputs): RefugeState =>
  state.refuge.phase === "out"
    ? stepOut(state, inputs)
    : tickIndoors(state, inputs, goOutside)
