import type { World } from "@/src/sim/world"
import { numberOf } from "@/src/ui/hud/places"
import type { HomeHud } from "./homeHud"
import type { HomeWords } from "./homeWords"
import type { StoveWords } from "./stoveWords"
import type { TownWords } from "@/src/outside/town/ui/townWords"

/* What the slip says of the day at the inn, and what guests say of it. */

type Shown = Pick<HomeHud, "breakfast" | "favor" | "dinner">

export const HomeNotes = ({
  hud: { breakfast, dinner, favor, tips, wishes, wanting },
  world,
  text,
  dinner: own,
  town: { loot, places, somewhere, wishes: wants, isHere, isKept, regulars },
}: Readonly<{
  hud: Shown & Pick<HomeHud, "tips" | "wishes" | "wanting">
  world: World
  text: HomeWords
  dinner: StoveWords
  town: TownWords
}>) => {
  const { open } = favor
  const words = text.favor
  return (
    <>
      {breakfast.isDue && <p>{text.breakfast.isDue}</p>}
      {breakfast.isToClear && <p>{text.breakfast.isToClear}</p>}
      {breakfast.left.heads > 0 && <p>{text.breakfast.left(breakfast.left)}</p>}
      {dinner.tonight && <p>{own.tonight[dinner.tonight]}</p>}
      {dinner.short && <p>{own.short[dinner.short]}</p>}
      {dinner.fellShort && dinner.fellShort !== "feast" && (
        <p>{own.fellShort[dinner.fellShort]}</p>
      )}
      {open && (
        <p>
          {words.onSlip(numberOf(world, open.room), words.things[open.what])}{" "}
          {open.isHere ? words.isHere : words.until(open.until)}
        </p>
      )}
      {wishes.map(({ what, place, ...each }) => (
        <p key={what}>
          {wants[what]((place !== null && places[place]) || somewhere)}
          {each.isHere && ` ${isHere}`}
          {each.isKept && ` ${isKept}`}
        </p>
      ))}
      {wanting.map((id) => (
        <p key={id}>{regulars.wants[id]}</p>
      ))}
      {tips.map(({ what, place }, i) => (
        <p key={i}>
          {text.tip(loot[what], (place !== null && places[place]) || somewhere)}
        </p>
      ))}
    </>
  )
}

const oneOf = (lines: readonly string[], i: number) => lines[i % lines.length]

/** Any number that is always the same for the same guest. */
const numberFor = (id: string) =>
  [...id].reduce((sum, each) => sum + each.charCodeAt(0), 0)

/** Which guests say what now, each only one thing. */
export const sayingsIn = (
  { breakfast, favor, dinner }: Shown,
  text: HomeWords,
  own: StoveWords,
): readonly Readonly<{ id: string; line: string }>[] => {
  const all: { id: string; line: string }[] = []
  if (favor.says) {
    const { guest, what, how } = favor.says
    const { asks, things, waits, over } = text.favor
    const lines =
      how === "asks"
        ? asks[what]
        : how === "waits"
          ? [waits(things[what])]
          : over[how]
    all.push({ id: guest, line: oneOf(lines, numberFor(guest)) })
  }
  const { says } = breakfast
  if (says && says.guest !== favor.says?.guest)
    all.push({
      id: says.guest,
      line: oneOf(text.breakfast.says[says.how], says.i),
    })
  const eats = dinner.says
  if (eats && !all.some(({ id }) => id === eats.guest))
    all.push({ id: eats.guest, line: oneOf(own.says[eats.dish], eats.i) })
  return all
}
