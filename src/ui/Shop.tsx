import { useLayoutEffect, useRef, useSyncExternalStore } from "react"
import type { Controls } from "@/src/session/controls"
import { sizeFor } from "./brass"
import type { ItemHud, ShopHud } from "./hud/evening"
import { Sign, units } from "./Sign"
import type { Words } from "./words"

/** How high the line of each thing is. */
const HIGH = 170

/** A running shoe from its side, with lines behind it for how fast it is. */
const Shoe = () => (
  <svg viewBox="0 0 150 110" aria-hidden="true">
    <g strokeLinejoin="round" strokeLinecap="round" stroke="#2b1a12">
      <path
        d="M42 26Q52 40 68 30L78 20Q92 46 122 54Q144 60 142 80H34Q30 50 42 26Z"
        fill="#85262c"
        strokeWidth="5"
      />
      <path
        d="M32 80H143Q146 98 130 98H42Q30 98 32 80Z"
        fill="#fff6dc"
        strokeWidth="5"
      />
      <path
        d="M50 74Q74 70 84 50"
        fill="none"
        stroke="#f0be57"
        strokeWidth="8"
      />
      <path
        d="M82 38L94 30M92 46L104 38M102 52L112 45"
        stroke="#fff6dc"
        strokeWidth="5"
      />
      <path d="M4 48H22M10 66H24M2 84H20" stroke="#b98a4a" strokeWidth="6" />
    </g>
  </svg>
)

type ItemProps = Readonly<{
  item: ItemHud
  isMarked: boolean
  words: Words
  controls: Controls
}>

const Item = ({ item, isMarked, words, controls }: ItemProps) => {
  const { id, price, isOwned, missing, canBuy } = item
  const button = useRef<HTMLButtonElement>(null)
  // The one with the focus is always the marked one.
  useLayoutEffect(() => {
    if (isMarked) button.current?.focus()
  }, [isMarked])
  const label = isOwned ? words.shop("yours") : words.money(price)
  return (
    <div className="item" style={{ height: units(HIGH) }}>
      <Shoe />
      <dt>{words.item(id)}</dt>
      <dd className="about">{words.aboutItem(id)}</dd>
      {missing > 0 && <dd className="missing">{words.missing(missing)}</dd>}
      <dd className="price">
        <button
          ref={button}
          type="button"
          aria-label={`${words.item(id)}, ${label}`}
          aria-disabled={!canBuy}
          onFocus={() => controls.pointAt(id)}
          onClick={canBuy ? () => controls.choose(id) : undefined}
        >
          {label}
        </button>
      </dd>
    </div>
  )
}

type ShopProps = Readonly<{
  shop: ShopHud
  words: Words
  controls: Controls
}>

/** What can be bought before the night, on the same sign as the report. */
export const Shop = ({
  shop: { money, items, canClose },
  words,
  controls,
}: ShopProps) => {
  const cursor = useSyncExternalStore(controls.watchCursor, controls.cursor)
  const all = words.money(money)
  return (
    <Sign
      heading={words.shop("title")}
      paper={HIGH * items.length}
      close={words.choice("goodNight", null)}
      onClose={() => controls.choose("goodNight")}
      onFocus={() => controls.pointAt("goodNight")}
      isMarked={cursor === "goodNight"}
      {...{ canClose, controls }}
    >
      <div className="takings">
        <dt>{words.shop("have")}</dt>
        <dd
          className="taken"
          style={{ fontSize: units(sizeFor(all, 136, 400, 0.5)) }}
        >
          {all}
        </dd>
      </div>
      <div className="paper">
        {items.map((item) => (
          <Item
            key={item.id}
            isMarked={cursor === item.id}
            {...{ item, words, controls }}
          />
        ))}
      </div>
    </Sign>
  )
}
