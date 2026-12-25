import type { KeyHolder, Keys, Player } from "./state"

/*
 * Who has the keys of guest rooms in hand. A player carries one at a time, or as many as
 * they like once they have the big key ring: see shop.ts.
 */

/** What a tap at a key's hook does. The room is the name of its map. */
export type KeyTap = Readonly<{ kind: "takeKey" | "returnKey"; room: string }>

const isPlayer = (holder: KeyHolder, playerId: string) =>
  holder !== "rack" && holder.kind === "player" && holder.id === playerId

/** The rooms whose keys a player carries, in the order of the rooms. */
export const keysCarriedBy = (
  keys: Keys,
  playerId: string,
): readonly string[] =>
  Object.keys(keys).filter((room) => isPlayer(keys[room], playerId))

/** The first of them, if any. */
export const keyCarriedBy = (
  keys: Keys,
  playerId: string,
): string | undefined => keysCarriedBy(keys, playerId).at(0)

/** Whether a player can take another key: with none in hand, or on their ring. */
export const canTakeKey = (
  keys: Keys,
  { id, owns }: Pick<Player, "id" | "owns">,
): boolean =>
  keyCarriedBy(keys, id) === undefined || owns?.includes("keyRing") === true

/**
 * What this player's tap at the hook of a room's key would do, if anything.
 * They can put back only a key that they carry.
 */
export const keyTapAt = (
  keys: Keys,
  room: string,
  player: Pick<Player, "id" | "owns">,
): KeyTap | null => {
  if (isPlayer(keys[room], player.id)) return { kind: "returnKey", room }
  return keys[room] === "rack" && canTakeKey(keys, player)
    ? { kind: "takeKey", room }
    : null
}

/**
 * The keys after a player's tap. It changes nothing if someone whose tap was
 * settled before it has left it nothing to do.
 */
export const tapKey = (
  keys: Keys,
  { kind, room }: KeyTap,
  player: Pick<Player, "id" | "owns">,
): Keys => {
  if (keyTapAt(keys, room, player)?.kind !== kind) return keys
  const holder: KeyHolder =
    kind === "takeKey" ? { kind: "player", id: player.id } : "rack"
  return { ...keys, [room]: holder }
}

/** The keys once a player has hung up all that they carry, wherever they are. */
export const withoutKeysOf = (keys: Keys, playerId: string): Keys => {
  const rooms = keysCarriedBy(keys, playerId)
  return rooms.length === 0
    ? keys
    : { ...keys, ...Object.fromEntries(rooms.map((room) => [room, "rack"])) }
}
