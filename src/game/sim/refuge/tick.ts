import { inputOf, type Inputs } from "@/src/shared/sim/input"
import type { Arena, MapId } from "@/src/outside/combat/sim/yard/arena"
import { stepFighter } from "@/src/outside/combat/sim/yard/fighters"
import { fightingOf } from "@/src/outside/combat/sim/yard/input"
import type { Fighter } from "@/src/outside/combat/sim/yard/state"
import { RAID_YARD } from "@/src/outside/combat/sim/raid/step"
import { arenasOf } from "@/src/outside/town/sim/arenas"
import { isInDoor } from "@/src/outside/town/sim/leaving"
import type { TownMap } from "@/src/outside/town/sim/place"
import { mapOf } from "@/src/outside/town/sim/theMap"
import { SHOT } from "./numbers"
import type { RefugeState } from "./state"
import { answered, nearOf, startTalk, stepShot } from "./talk"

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

/** What becomes of these answers, which are the end of it in there for a while. */
type Leaves<S> = Readonly<{
  goOut: (state: S) => S
  /** The friend goes out, and they fly. */
  fly?: (state: S) => S
  sleep: (state: S) => S
}>

/** What the player does in the diner, in a step that has come already. */
export const stepOwn = <S extends RefugeState>(
  state: S,
  inputs: Inputs,
  { goOut, fly, sleep }: Leaves<S>,
): S => {
  const [{ id }] = state.players
  const input = inputOf(inputs, id)
  const { refuge, step: now } = state
  if (refuge.shot)
    return { ...state, refuge: stepShot(refuge, input.interactHeld, SHOT) }
  if (refuge.talk) {
    if (input.choice === null) return state
    if (refuge.talk.with === "door" && input.choice === "go")
      return refuge.phase === "leaving" ? goOut(state) : state
    if (refuge.talk.with === "station" && input.choice === "fly")
      return refuge.phase === "leaving" && fly ? fly(state) : state
    if (refuge.talk.with === "bed" && input.choice === "sleep")
      return refuge.phase === "evening" ? sleep(state) : state
    return { ...state, refuge: answered(refuge, input.choice) }
  }
  const next = { ...state, yard: walked(state, id, inputs, now) }
  const near = input.interactPressed ? nearOf(next) : null
  return near ? { ...next, refuge: startTalk(refuge, near) } : next
}
