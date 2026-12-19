import type { KeyHolder, Keys } from "./state"

/** What a tap at a key's hook does. The room is the name of its map. */
export type KeyTap = Readonly<{ kind: "takeKey" | "returnKey"; room: string }>

const isPlayer = (holder: KeyHolder, playerId: string) =>
  holder !== "rack" && holder.kind === "player" && holder.id === playerId

/** The room whose key a player carries, if any. They carry one at a time. */
export const keyCarriedBy = (
  keys: Keys,
  playerId: string,
): string | undefined =>
  Object.keys(keys).find((room) => isPlayer(keys[room], playerId))

/**
 * What this player's tap at the hook of a room's key would do, if anything.
 * They carry one key at a time, and can put back only that one.
 */
export const keyTapAt = (
  keys: Keys,
  room: string,
  playerId: string,
): KeyTap | null => {
  if (isPlayer(keys[room], playerId)) return { kind: "returnKey", room }
  const carriesOne = keyCarriedBy(keys, playerId) !== undefined
  return keys[room] === "rack" && !carriesOne ? { kind: "takeKey", room } : null
}

/**
 * The keys after a player's tap. It changes nothing if someone whose tap was
 * settled before it has left it nothing to do.
 */
export const tapKey = (
  keys: Keys,
  { kind, room }: KeyTap,
  playerId: string,
): Keys => {
  if (keyTapAt(keys, room, playerId)?.kind !== kind) return keys
  const holder: KeyHolder =
    kind === "takeKey" ? { kind: "player", id: playerId } : "rack"
  return { ...keys, [room]: holder }
}

/** The keys once a player has hung up the one they carry, wherever they are. */
export const withoutKeyOf = (keys: Keys, playerId: string): Keys => {
  const room = keyCarriedBy(keys, playerId)
  return room === undefined ? keys : { ...keys, [room]: "rack" }
}
