import type { TownMap } from "./place"
import { OLD_TOWN } from "./map/oldTown"
import { playedOn } from "./map/played"

const played = playedOn(OLD_TOWN)

/** The map that is played. Another one takes its place here. */
export const TOWN: TownMap = played.map
/** The same, to draw it by. */
export const playedTown = played.town
