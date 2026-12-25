import { useLayoutEffect, useRef, useSyncExternalStore } from "react"
import type { Controls } from "@/src/session/controls"
import type { ItemHud, ShopHud } from "./hud/evening"
import { Sign, Takings, units } from "./Sign"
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

/** A hammer over a board with a nail in it, for a repair. */
const Hammer = () => (
  <svg viewBox="0 0 150 110" aria-hidden="true">
    <g strokeLinejoin="round" strokeLinecap="round" stroke="#2b1a12">
      <path d="M6 78H144V102H6Z" fill="#c08a4a" strokeWidth="5" />
      <path d="M20 90H62M84 90H130" stroke="#8a5a2a" strokeWidth="4" />
      <path d="M34 78V58M25 57H43" fill="none" strokeWidth="7" />
      <path d="M66 34L136 58L132 71L62 47Z" fill="#85262c" strokeWidth="5" />
      <path
        d="M50 12L72 18L62 56L40 50L43 38L32 33L35 21L47 24Z"
        fill="#b9b2a4"
        strokeWidth="5"
      />
    </g>
  </svg>
)

/** What it is called, and what it does. */
const textsOf = (item: ItemHud, words: Words) =>
  item.kind === "repair"
    ? { name: words.repairRoom(item.room), about: words.aboutRepair() }
    : { name: words.item(item.id), about: words.aboutItem(item.id) }

type ItemProps = Readonly<{
  item: ItemHud
  isMarked: boolean
  words: Words
  controls: Controls
}>

const Item = ({ item, isMarked, words, controls }: ItemProps) => {
  const { id, price, missing, canBuy } = item
  const { name, about } = textsOf(item, words)
  const isOwned = item.kind === "own" && item.isOwned
  const button = useRef<HTMLButtonElement>(null)
  // The one with the focus is always the marked one.
  useLayoutEffect(() => {
    if (isMarked) button.current?.focus()
  }, [isMarked])
  const label = isOwned ? words.shop("yours") : words.money(price)
  return (
    <div className="item" style={{ height: units(HIGH) }}>
      {item.kind === "repair" ? <Hammer /> : <Shoe />}
      <dt>{name}</dt>
      <dd className="about">{about}</dd>
      {missing > 0 && <dd className="missing">{words.missing(missing)}</dd>}
      <dd className="price">
        <button
          ref={button}
          type="button"
          aria-label={`${name}, ${label}`}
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
      <Takings label={words.shop("have")} amount={words.money(money)} />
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
