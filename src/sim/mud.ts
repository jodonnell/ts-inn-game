import type { Config } from "./config"
import { passageTowards } from "./doors"
import { numberIn, randomBelow } from "@/src/shared/sim/random"
import type { GameState, Guest, Mud } from "./state"
import { rainIn } from "./storm"
import {
  isOverlapping,
  roomAt,
  type Place,
  type World,
  distance,
} from "./world"

/*
 * Who comes in from the rain has mud on their shoes. They leave a few patches of
 * it in the lobby, on their way in from the front door. Few of them leave one more,
 * somewhere along the hallway. They leave none in guest rooms, on the street, or in
 * a doorway, and nobody leaves any on their way out. Nor does any lie over other
 * mud: what would is not left at all, and not made up for further on.
 */

/** Who water under a leak is by, as what a guest leaves is by them: see leaks.ts. */
export const LEAK = "leak-"
export const roofPuddleId = (step: number, leak: string) =>
  `mud-${step}-${leak}`

/** Whether some of what lies on the floors is water from the roof, and no mud. */
export const isRoofPuddle = ({ id }: Pick<Mud, "id">): boolean =>
  /^mud-\d+-leak-/.test(id)

/** Whether some of it is beer that has run over in the bar: see barWork.ts. */
export const isSpill = ({ id }: Pick<Mud, "id">): boolean =>
  /^mud-\d+-spill$/.test(id)

/** What has run over in a step, around a place. */
export const spillAt = (at: Place, step: number, config: Config): Mud => ({
  ...patchAt(at, { id: "spill" }, step, config),
  ...{
    x: at.x - Math.round(config.mudPatch.width / 2),
    y: at.y - Math.round(config.mudPatch.height / 2),
  },
})

/** A step of walking in one room: where it ended, and how far that was. */
export type Walked = Readonly<{ end: Place; distance: number }>

/** Somebody who has just come in from the rain, with what they will leave. */
type Soaked = Pick<Guest, "mudLeft" | "hallMud" | "sinceMud"> &
  Readonly<{ wet: true }>

type Owned = Pick<GameState, "innOwns">

/** How many patches of mud who comes in from the rain now leaves in the lobby. */
const patchesOf = (
  { innOwns }: Owned,
  { mudPatches, innShop }: Config,
): number =>
  innOwns.includes("doormat") ? innShop.doormat.patches : mudPatches

/** What somebody brings in from the rain, drawn each time they do. */
export const soaked = (
  inn: Owned,
  config: Config,
  drawnBefore: number,
): Readonly<{ soaked: Soaked; random: number }> => {
  const { hallMud } = config
  const mudLeft = patchesOf(inn, config)
  const inLobby = { wet: true, mudLeft, sinceMud: 0 } as const
  const chance = randomBelow(drawnBefore, hallMud.oneIn)
  if (chance.value > 0) return { soaked: inLobby, random: chance.random }
  const { value: along, random } = numberIn(hallMud.along, chance.random)
  return { soaked: { ...inLobby, hallMud: along }, random }
}

/** Somebody who comes in from the street at a step of play: in the rain they get wet. */
export const comingIn = (
  inn: Owned & Pick<GameState, "stormIn" | "weather">,
  guest: Guest,
  playStep: number,
  config: Config,
  drawnBefore: number,
): Readonly<{ guest: Guest; random: number }> => {
  if (rainIn(inn, playStep, config) <= 0) return { guest, random: drawnBefore }
  const rained = soaked(inn, config, drawnBefore)
  return { guest: { ...guest, ...rained.soaked }, random: rained.random }
}

/** The patch around somebody's feet. They leave at most one in a step. */
export const patchAt = (
  { x, y }: Place,
  { id }: Pick<Guest, "id">,
  step: number,
  { mudPatch }: Config,
): Mud => ({
  id: `mud-${step}-${id}`,
  ...{ width: mudPatch.width, height: mudPatch.height },
  ...{ x: x + mudPatch.x, y: y + mudPatch.y, work: 0 },
})

/** The mud with one more patch, unless that would lie over any of it. */
export const withPatch = (
  mud: GameState["mud"],
  patch: Mud,
): GameState["mud"] =>
  mud.some((there) => isOverlapping(there, patch)) ? mud : [...mud, patch]

/** Where a step took them over the distance at which they leave their next, or null. */
const spotInLobby = (
  { place, sinceMud }: Guest,
  { end, distance }: Walked,
  { mudEvery }: Config,
): Place | null => {
  if (sinceMud + distance < mudEvery) return null
  const part = (mudEvery - sinceMud) / distance
  return {
    x: place.x + Math.round((end.x - place.x) * part),
    y: place.y + Math.round((end.y - place.y) * part),
  }
}

/** How much of the way through the hallway is behind them, in percent. */
const alongHallway = (world: World, place: Place, door: Place): number => {
  const [hallway, lobby] = [roomAt(world, door), roomAt(world, world.desk)]
  const start = passageTowards(world, hallway, lobby)?.at ?? place
  const [behind, ahead] = [distance(start, place), distance(place, door)]
  return (100 * behind) / Math.max(1, behind + ahead)
}

/**
 * What a step of walking makes of a guest, who has walked it by now, and of the
 * mud: with any patch that they leave.
 */
export const trackMud = (
  world: World,
  before: Guest,
  walked: Walked,
  { guest, mud }: Readonly<{ guest: Guest; mud: GameState["mud"] }>,
  step: number,
  config: Config,
): Readonly<{ guest: Guest; mud: GameState["mud"] }> => {
  const { plan, place, room, through, shelters } = before
  const { mudLeft, hallMud, ...clean } = guest
  const isOnTheWayIn =
    plan === "comeIn" ||
    plan === "walk" ||
    plan === "comeBack" ||
    (shelters === true && plan === "goSit")
  // Through a door they leave none.
  if (!isOnTheWayIn || through) return { guest, mud }
  const here = roomAt(world, place)
  const inHall = hallMud !== undefined && { hallMud }

  if (mudLeft !== undefined && here === roomAt(world, world.desk)) {
    const sinceMud = guest.sinceMud + walked.distance
    const spot = spotInLobby(before, walked, config)
    if (!spot) return { guest: { ...guest, sinceMud }, mud }
    return {
      guest: {
        ...{ ...clean, ...inHall, sinceMud: sinceMud - config.mudEvery },
        ...(mudLeft > 1 && { mudLeft: mudLeft - 1 }),
      },
      mud: withPatch(mud, patchAt(spot, before, step, config)),
    }
  }

  const door = room === null ? null : world.guestRooms[room].hallwayEntrance
  if (hallMud === undefined || !door || here !== roomAt(world, door))
    return { guest, mud }
  if (alongHallway(world, walked.end, door) < hallMud) return { guest, mud }
  return {
    guest: { ...clean, ...(mudLeft !== undefined && { mudLeft }) },
    mud: withPatch(mud, patchAt(walked.end, before, step, config)),
  }
}
