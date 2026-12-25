import {
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
  type ReactElement,
} from "react"
import type { Controls } from "@/src/session/controls"
import type { ItemHud, ShopHud } from "./hud/evening"
import type { ExtraId } from "@/src/sim/config"
import { isBought } from "@/src/sim/shop"
import { sizeFor } from "./brass"
import { Sign, Takings, units } from "./Sign"
import type { Words } from "./words"

/** How high each thing is: five of them fit on a sign that can still be read. */
const HIGH = 124
/** How wide the text of each can be, beside its picture and its price. */
const TEXT_WIDTH = 450
/** And what its button says, so that it is no wider than a short price has it. */
const BUTTON_WIDTH = 150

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

/** A cup under a machine with its beans on top. */
const CoffeeMachine = () => (
  <svg viewBox="0 0 150 110" aria-hidden="true">
    <g strokeLinejoin="round" strokeLinecap="round" stroke="#2b1a12">
      <path d="M46 26L40 5H110L104 26Z" fill="#7a4a2a" strokeWidth="5" />
      <path d="M32 26H118V54H32Z" fill="#85262c" strokeWidth="5" />
      <path d="M32 54H56V92H32Z" fill="#85262c" strokeWidth="5" />
      <path d="M24 90H126V105H24Z" fill="#b9b2a4" strokeWidth="5" />
      <path d="M78 54H98V62H78Z" fill="#b9b2a4" strokeWidth="4" />
      <path d="M88 63V70" stroke="#5a3220" strokeWidth="5" />
      <path d="M104 74Q116 72 114 80T102 84" fill="none" strokeWidth="4" />
      <path d="M72 70H104L100 90H76Z" fill="#fff6dc" strokeWidth="4" />
      <circle cx="50" cy="40" r="5" fill="#f0be57" strokeWidth="3" />
      <path d="M66 40H104" stroke="#f0be57" strokeWidth="6" />
    </g>
  </svg>
)

/** A clock with most of its day filled in, for longer hours. */
const LongDay = () => (
  <svg viewBox="0 0 150 110" aria-hidden="true">
    <g strokeLinejoin="round" strokeLinecap="round" stroke="#2b1a12">
      <circle cx="75" cy="55" r="49" fill="#b9b2a4" strokeWidth="5" />
      <circle cx="75" cy="55" r="37" fill="#fff6dc" strokeWidth="4" />
      <path
        d="M75 55L56.500 87A37 37 0 1 1 93.500 87Z"
        fill="#f0be57"
        stroke="none"
      />
      <path
        d="M75 23V29M75 81V87M43 55H49M101 55H107"
        fill="none"
        strokeWidth="4"
      />
      <path d="M75 55L62 77" fill="none" strokeWidth="8" />
      <path d="M75 55V30" fill="none" strokeWidth="5" />
      <circle cx="75" cy="55" r="5" fill="#85262c" strokeWidth="3" />
    </g>
  </svg>
)

/** A mug that steams, with the lines of the shoe behind it. */
const QuickCup = () => (
  <svg viewBox="0 0 150 110" aria-hidden="true">
    <g strokeLinejoin="round" strokeLinecap="round" stroke="#2b1a12">
      <path
        d="M66 32Q58 24 66 16T66 4M86 32Q78 24 86 16T86 4M106 32Q98 24 106 16T106 4"
        fill="none"
        stroke="#b9a78c"
        strokeWidth="6"
      />
      <path
        d="M118 56Q144 52 141 71T115 88"
        fill="none"
        stroke="#2b1a12"
        strokeWidth="17"
      />
      <path
        d="M118 56Q144 52 141 71T115 88"
        fill="none"
        stroke="#3f86ad"
        strokeWidth="7"
      />
      <path
        d="M48 42H122V84Q122 104 102 104H68Q48 104 48 84Z"
        fill="#3f86ad"
        strokeWidth="5"
      />
      <ellipse cx="85" cy="43" rx="37" ry="9" fill="#5a3220" strokeWidth="5" />
      <path d="M12 56H36M4 74H34M12 92H36" stroke="#b98a4a" strokeWidth="6" />
    </g>
  </svg>
)

const EXTRAS: Readonly<Record<ExtraId, () => ReactElement>> = {
  fullDays: LongDay,
  coffeeBreaks: QuickCup,
}

const pictureOf = (item: ItemHud) => {
  switch (item.kind) {
    case "own":
      return <Shoe />
    case "inn":
      return <CoffeeMachine />
    case "extra": {
      const Picture = EXTRAS[item.extra]
      return <Picture />
    }
    case "repair":
      return <Hammer />
  }
}

/** What it is called, and what it does. */
const textsOf = (item: ItemHud, words: Words) => {
  switch (item.kind) {
    case "repair":
      return { name: words.repairRoom(item.room), about: words.aboutRepair() }
    case "extra":
      return {
        name: words.item(item.extra),
        about: item.isAgreed
          ? words.untilTakenBack(item.perDay)
          : words.aboutExtra(item.extra),
      }
    default:
      return { name: words.item(item.id), about: words.aboutItem(item.id) }
  }
}

/** What its button says: a price, unless there is nothing to pay at once. */
const labelOf = (item: ItemHud, words: Words) => {
  if (item.kind === "extra")
    return item.isAgreed ? words.shop("takeBack") : words.aDay(item.perDay)
  return isBought(item) ? words.shop("yours") : words.money(item.price)
}

type ItemProps = Readonly<{
  item: ItemHud
  isMarked: boolean
  words: Words
  controls: Controls
}>

const Item = ({ item, isMarked, words, controls }: ItemProps) => {
  const { id, missing, canBuy } = item
  const { name, about } = textsOf(item, words)
  const button = useRef<HTMLButtonElement>(null)
  // The one with the focus is always the marked one.
  useLayoutEffect(() => {
    if (isMarked) button.current?.focus()
  }, [isMarked])
  const label = labelOf(item, words)
  return (
    <div className="item" style={{ height: units(HIGH) }}>
      {pictureOf(item)}
      <dt style={{ fontSize: units(sizeFor(name, 50, TEXT_WIDTH, 0.46)) }}>
        {name}
      </dt>
      <dd
        className="about"
        style={{ fontSize: units(sizeFor(about, 38, TEXT_WIDTH, 0.43)) }}
      >
        {about}
      </dd>
      <dd className="price">
        <button
          ref={button}
          type="button"
          aria-label={`${name}, ${label}`}
          aria-disabled={!canBuy}
          onFocus={() => controls.pointAt(id)}
          onClick={canBuy ? () => controls.choose(id) : undefined}
          style={{ fontSize: units(sizeFor(label, 46, BUTTON_WIDTH, 0.46)) }}
        >
          {label}
        </button>
        {missing > 0 && (
          <span className="missing">{words.missing(missing)}</span>
        )}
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
