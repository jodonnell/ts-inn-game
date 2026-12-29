import type { Says } from "@/src/game/sim/spotter/helper/state"
import { BLOCKS, type Block } from "@/src/outside/town/sim/map/twisted"
import { townWordsOf } from "@/src/outside/town/ui/townWords"
import type { Point } from "@/src/shared/sim/places"

/* What a helper says, who stands for a friend one would talk to. */

export const LOOT_WORDS = townWordsOf("en").loot

const PLACES: Readonly<Record<Block["id"], string>> = {
  ...{ diner: "the diner", station: "the gas station" },
  ...{ loggers: "the bunkhouse", ambulance: "the ambulance" },
  ...{ workshop: "the shed", camp: "the tent" },
  ...{ bus: "the bus", truck: "the truck" },
}

/** From the right on, as the clock goes. */
const ARROWS = ["→", "↘", "↓", "↙", "←", "↖", "↑", "↗"] as const
/** Which way that is on the screen, where north is up to the right. */
export const arrowTo = (from: Point, to: Point): string => {
  const [x, y] = [to.x - from.x, to.y - from.y]
  const eighths = Math.round(Math.atan2(x + y, x - y) / (Math.PI / 4))
  return ARROWS[(eighths + ARROWS.length) % ARROWS.length]
}

/** What they say, for a walker who is there. */
export const saidText = (
  { line, what, at, block }: Says,
  walker: Point | undefined,
): string => {
  const way = at && walker ? ` ${arrowTo(walker, at)}` : ""
  const thing = what ? LOOT_WORDS[what] : "Something"
  const place =
    block === undefined || block < 0 ? null : PLACES[BLOCKS[block].id]
  switch (line) {
    case "after":
      return `It's after you! It's${way}`
    case "smells":
      return `One of them has your scent. Keep moving. It's${way}`
    case "hears":
      return `One that hears is close. Walk, don't run. It's${way}`
    case "sees":
      return `One that sees is close. Get out of its way. It's${way}`
    case "found":
      return `${thing}${place ? `, at ${place}` : ""}${way}`
    case "looks":
      return "I'm looking. Nothing they need yet."
    case "waits":
      return "Where to? Find me something, or send me."
    case "goes":
      return place ? `On my way to ${place}.` : "On my way."
    case "fetches":
      return `Going for it: ${thing}${place ? `, at ${place}` : ""}.`
    case "searches":
      return `Having a look around${place ? ` at ${place}` : " here"}.`
    case "comesHome":
      return "I'm coming home."
  }
}
