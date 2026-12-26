import { townOn } from "../town/map/town"
import { TOWN } from "../town/theMap"
import type { Arena } from "../yard/arena"

/** On which of its nights one goes out into the town by `?event=raid`. */
export const RAID_NIGHT = 0

/** Where one goes out: the town, with its houses for who sees the whole of a room. */
export const RAID_ARENA: Arena = {
  ...townOn(RAID_NIGHT).arena,
  houses: TOWN.buildings.map(({ area }) => area),
}
