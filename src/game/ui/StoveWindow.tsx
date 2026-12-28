import { useSyncExternalStore } from "react"
import type { Dish } from "@/src/sim/dinner"
import type { Pocket } from "@/src/outside/town/session/pocket"
import { Key } from "@/src/outside/town/ui/SearchWindow"
import type { TownWords } from "@/src/outside/town/ui/townWords"
import feast from "./dinner/feast.svg"
import soup from "./dinner/soup.svg"
import usual from "./dinner/usual.svg"
import type { StoveHud } from "./stoveHud"
import type { StoveWords } from "./stoveWords"
import "./bench.css"
import "./stove.css"

const PICTURES: Readonly<Record<Dish, string>> = { soup, usual, feast }

/** What there can be for dinner, in the look of the panel of who makes things. */
export const StoveWindow = ({
  stove: { picked, food, heads, good, offers },
  text,
  own,
  pocket,
}: Readonly<{
  stove: StoveHud
  text: TownWords
  own: StoveWords
  pocket: Pocket
}>) => {
  const mark = useSyncExternalStore(pocket.watch, pocket.mark)
  return (
    <div
      className="town-search bench stove"
      role="dialog"
      aria-label={own.title}
    >
      <h3 className="framed-plate">{own.title}</h3>
      <div className="bench-rows">
        {offers.map(({ dish, choice, portions, lacks }, i) => (
          <button
            key={dish}
            type="button"
            className="bench-row"
            aria-pressed={dish === picked}
            data-is-marked={mark?.i === i}
            data-can-have={lacks === null}
            // So that a click never gives it focus.
            onMouseDown={(event) => event.preventDefault()}
            onMouseEnter={() => pocket.pointAt({ side: "there", i })}
            onClick={() => pocket.choose(choice)}
          >
            <span className="bench-picture">
              <img src={PICTURES[dish]} alt="" draggable={false} />
            </span>
            <span className="bench-said">
              <b>{own.dishes[dish].name}</b>
              {dish === picked && (
                <small className="stove-picked">{own.isPicked}</small>
              )}
              <span>{own.dishes[dish].does}</span>
            </span>
            <span className="bench-costs">
              <b>{own.takes(portions)}</b>
              {dish === "feast" && (
                <small>
                  {good ? own.and(text.loot[good].toLowerCase()) : own.andGood}
                </small>
              )}
              {lacks && <small className="lacks">{own.lacks[lacks]}</small>}
            </span>
          </button>
        ))}
      </div>
      <p className="bench-has">{own.has(food, heads)}</p>
      <p className="town-how">
        <Key name="E" does={own.pick} />
        <Key name="Tab" does={text.leave} />
      </p>
    </div>
  )
}
