import type { Says } from "@/src/game/sim/spotter/helper/state"
import type { ShiftLight } from "@/src/game/sim/spotter/shift"
import { BLOCKS, type Block } from "@/src/outside/town/sim/map/twisted"
import type { LootId } from "@/src/outside/town/sim/place"
import { townWordsOf } from "@/src/outside/town/ui/townWords"
import type { Point } from "@/src/shared/sim/places"

/* What a helper says, who stands for a friend one would talk to. */

export const LOOT_WORDS = townWordsOf("en").loot

/** All of these, each once with how many there are of it. */
export const lootText = (all: readonly LootId[]): string =>
  [...new Set(all)]
    .map((each) => {
      const many = all.filter((other) => other === each).length
      return many > 1 ? `${LOOT_WORDS[each]} ×${many}` : LOOT_WORDS[each]
    })
    .join(", ")

/** Beside the light, for who can't tell its colours apart. */
export const SHIFT_WORDS: Readonly<Record<ShiftLight, string>> = {
  green: "TOWN HOLDS STILL",
  yellow: "TOWN MOVES SOON",
  red: "TOWN CAN MOVE NOW",
}

const PLACES: Readonly<Record<Block["id"], string>> = {
  ...{ diner: "the diner", station: "the gas station" },
  ...{ loggers: "the bunkhouse", ambulance: "the ambulance" },
  ...{ workshop: "the shed", camp: "the tent" },
  ...{ bus: "the bus", truck: "the truck", fair: "the fair" },
  ...{ cemetery: "the graveyard", playground: "the playground" },
  roadblock: "the roadblock",
}

/** From the right on, as the clock goes. */
const ARROWS = ["→", "↘", "↓", "↙", "←", "↖", "↑", "↗"] as const
const eighthTo = (from: Point, to: Point): number => {
  const [x, y] = [to.x - from.x, to.y - from.y]
  const eighths = Math.round(Math.atan2(x + y, x - y) / (Math.PI / 4))
  return (eighths + ARROWS.length) % ARROWS.length
}
/** Which way that is on the screen, where north is up to the right. */
export const arrowTo = (from: Point, to: Point): string =>
  ARROWS[eighthTo(from, to)]

/** What they say, for a walker who is there. */
export const saidText = (
  { line, what, at, block }: Says,
  walker: Point | undefined,
  arrow = at && walker && arrowTo(walker, at),
): string => {
  const way = arrow ? ` ${arrow}` : ""
  const thing = what ? LOOT_WORDS[what] : "Something"
  const place =
    block === undefined || block < 0 ? null : PLACES[BLOCKS[block].id]
  switch (line) {
    case "after":
      return `It's after you! It's${way}`
    // Not what it hunts by, as that is for them to find out.
    case "near":
      return `One of them is close. It's${way}`
    case "trap":
      return `Watch your feet! Trap${way}`
    case "slow":
      return `There's something slow coming for you${way} You won't see it.`
    case "car":
      return `Lights,${way || " there."} Get off the road and stay out of them.`
    case "spots":
      return `It's seen you! It's stopping${way}`
    case "out":
      return `They're out, looking for you${way} Don't let them see you.`
    case "gone":
      return "They're gone. It's driving off."
    case "hides":
      return "There's a car. I'm staying out of the light."
    case "runs":
      return "They got out! I'm running for home."
    case "home":
      return `Home is${way}`
    case "painted":
      return at
        ? `There's a clue${place ? ` at ${place}` : ""}${way} Go and look.`
        : `First I'll look at the clue${place ? ` at ${place}` : ""}.`
    case "locked":
      return "I'm at the door, and it's locked. What's the code?"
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

/** An arrow is left as it is for so many steps, unless it is off by so many eighths of a turn. */
const [HOLDS, OFF] = [20, 3]
/** The same, with an arrow that can be read as one walks past what it points to. */
export const createSaying = () => {
  let held: Readonly<{ line: string; eighth: number; since: number }> | null =
    null
  return (says: Says, walker: Point | undefined, step: number): string => {
    if (!says.at || !walker) return saidText(says, walker)
    const eighth = eighthTo(walker, says.at)
    const by = held ? Math.abs(eighth - held.eighth) : 0
    const off = Math.min(by, ARROWS.length - by)
    const isLeft =
      held?.line === says.line && step - held.since < HOLDS && off < OFF
    if (!isLeft && (off > 0 || held?.line !== says.line))
      held = { line: says.line, eighth, since: step }
    return saidText(says, walker, ARROWS[held!.eighth])
  }
}
