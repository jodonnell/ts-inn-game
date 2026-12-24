import type { Config, HeardFar } from "./config"
import { DIALOGUE, type LineId } from "./dialogue"
import { roomsInView, shutDoorBetween, shutDoorsBetween } from "./doors"
import type { GameState, Guest, Player } from "./state"
import { distanceSquared } from "./reach"
import { findRoom, type Place, type World } from "./world"

/*
 * How far away something is heard, and by whom.
 */

/**
 * Whether a player is within so many tiles of a guest, with no wall between, as
 * `heardAt` would have it, but in whole numbers, which every browser works out
 * the same.
 */
export const isWithinTiles = (
  world: World,
  doors: GameState["doors"],
  player: Player,
  guest: Guest,
  tiles: number,
  { unitsPerTile }: Config,
) => {
  const room = findRoom(world, player.place)
  const theirs = findRoom(world, guest.place)
  if (room === undefined || theirs === undefined) return false
  if (!roomsInView(world, doors, room).includes(theirs)) return false
  return (
    distanceSquared(player.place, guest.place) <= (tiles * unitsPerTile) ** 2
  )
}

/**
 * How much someone at one place hears of something loud at another, from 1, all, to
 * 0, nothing: less the further away it is, and less through each shut door on the
 * way there.
 */
export const heardFar = (
  world: Pick<World, "rooms">,
  doors: Readonly<Record<string, boolean>>,
  listener: Place,
  source: Place,
  { allTiles, noneTiles, throughDoor }: HeardFar,
  unitsPerTile: number,
): number => {
  const [here, there] = [listener, source].map((at) => findRoom(world, at))
  if (here === undefined || there === undefined) return 0
  const shut = shutDoorsBetween(world, doors, here, there)
  if (shut === null) return 0
  const tiles =
    Math.hypot(source.x - listener.x, source.y - listener.y) / unitsPerTile
  const share = (noneTiles - tiles) / (noneTiles - allTiles)
  return throughDoor ** shut * Math.min(1, Math.max(0, share))
}

/**
 * How much someone at one place hears of what is said at another, from 1, all,
 * to 0, nothing: less the further away it is, and nothing through a wall. A
 * room that an open door joins to theirs is in view, and heard. Some lines are
 * shouted: they are heard from further away, and softly through a shut door, or all over the inn. One
 * that is sung is heard as `heardFar` says.
 */
export const heardAt = (
  world: Pick<World, "rooms">,
  doors: Readonly<Record<string, boolean>>,
  listener: Place,
  speaker: Place,
  { earshot, shoutEarshot, alarmEarshot, singing, unitsPerTile }: Config,
  line?: LineId,
): number => {
  const sung = line && DIALOGUE[line].sung
  if (sung) {
    const { heard } = singing
    const far = heardFar(world, doors, listener, speaker, heard, unitsPerTile)
    return sung.isSoft ? heard.softly * far : far
  }
  const isShouted = line !== undefined && DIALOGUE[line].isShouted
  const [here, there] = [findRoom(world, listener), findRoom(world, speaker)]
  if (isShouted === "everywhere" && here !== undefined && there !== undefined)
    return here === there ? 1 : shoutEarshot.throughDoor
  const { allTiles, noneTiles } =
    isShouted === "alarm" ? alarmEarshot : isShouted ? shoutEarshot : earshot
  const [room, theirs] = [here, there]
  if (room === undefined || theirs === undefined) return 0
  const isInView = roomsInView(world, doors, room).includes(theirs)
  if (!isInView && !(isShouted && shutDoorBetween(world, doors, room, theirs)))
    return 0
  const most = isInView ? 1 : shoutEarshot.throughDoor
  const tiles =
    Math.hypot(speaker.x - listener.x, speaker.y - listener.y) / unitsPerTile
  const share = (noneTiles - tiles) / (noneTiles - allTiles)
  return most * Math.min(1, Math.max(0, share))
}
