import type { ReactElement } from "react"
import type { ExtraId, InnItemId, ItemId } from "@/src/sim/config"
import type { ShelfId } from "@/src/sim/shop"

/* What is drawn in the shop: one picture for each thing, and one for each of its shelves. */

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

/** A basket with a bottle, folded sheets and a newspaper in it. */
const Basket = () => (
  <svg viewBox="0 0 150 110" aria-hidden="true">
    <g strokeLinejoin="round" strokeLinecap="round" stroke="#2b1a12">
      <path
        d="M30 60Q34 6 75 6T120 60"
        fill="none"
        stroke="#2b1a12"
        strokeWidth="15"
      />
      <path
        d="M30 60Q34 6 75 6T120 60"
        fill="none"
        stroke="#c08a4a"
        strokeWidth="6"
      />
      <path
        d="M40 66V44Q40 38 45 36V24H55V36Q60 38 60 44V66Z"
        fill="#5f9a63"
        strokeWidth="5"
      />
      <path d="M62 38H98V68H62Z" fill="#fff6dc" strokeWidth="5" />
      <path d="M64 48H96" stroke="#3f86ad" strokeWidth="5" />
      <path d="M94 66L100 30L114 33L108 68Z" fill="#b9b2a4" strokeWidth="5" />
      <path d="M22 66H128L116 104H34Z" fill="#c08a4a" strokeWidth="5" />
      <path
        d="M30 80H120M34 92H116M52 68L56 102M75 68V102M98 68L94 102"
        stroke="#8a5a2a"
        strokeWidth="4"
      />
      <path d="M16 58H134V70H16Z" fill="#d9a866" strokeWidth="5" />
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

/** Somebody in a uniform with brass buttons, for what is one's own. */
const Manager = () => (
  <svg viewBox="0 0 150 110" aria-hidden="true">
    <g strokeLinejoin="round" strokeLinecap="round" stroke="#2b1a12">
      <path
        d="M24 106Q26 68 58 64H92Q124 68 126 106Z"
        fill="#85262c"
        strokeWidth="5"
      />
      <path d="M58 64L75 84L92 64Z" fill="#fff6dc" strokeWidth="4" />
      <circle cx="75" cy="36" r="25" fill="#e8b48a" strokeWidth="5" />
      <path
        d="M49 36Q46 6 76 7Q106 7 101 36Q92 24 76 24Q58 24 49 36Z"
        fill="#5a3220"
        strokeWidth="5"
      />
      <path d="M75 92V93M75 102V103" stroke="#f0be57" strokeWidth="7" />
    </g>
  </svg>
)

/** The inn from the street, with a light on. */
const Inn = () => (
  <svg viewBox="0 0 150 110" aria-hidden="true">
    <g strokeLinejoin="round" strokeLinecap="round" stroke="#2b1a12">
      <path d="M28 48H122V104H28Z" fill="#fff6dc" strokeWidth="5" />
      <path d="M14 52L42 10H108L136 52Z" fill="#85262c" strokeWidth="5" />
      <path d="M64 104V72H86V104Z" fill="#7a4a2a" strokeWidth="5" />
      <path d="M38 64H54V82H38Z" fill="#f0be57" strokeWidth="4" />
      <path d="M96 64H112V82H96Z" fill="#f0be57" strokeWidth="4" />
    </g>
  </svg>
)

/** Her white cap over grey hair. */
const Sally = () => (
  <svg viewBox="0 0 150 110" aria-hidden="true">
    <g strokeLinejoin="round" strokeLinecap="round" stroke="#2b1a12">
      <circle cx="46" cy="60" r="14" fill="#b9b2a4" strokeWidth="5" />
      <circle cx="104" cy="60" r="14" fill="#b9b2a4" strokeWidth="5" />
      <path d="M48 50Q48 102 75 102T102 50Z" fill="#e8b48a" strokeWidth="5" />
      <path
        d="M36 50Q22 40 36 30Q36 6 75 6T114 30Q128 40 114 50Q75 38 36 50Z"
        fill="#fff6dc"
        strokeWidth="5"
      />
      <path
        d="M42 34Q75 24 108 34"
        fill="none"
        stroke="#85262c"
        strokeWidth="6"
      />
      <path d="M62 62V64M88 62V64" strokeWidth="7" />
      <path d="M64 84Q75 78 86 84" fill="none" strokeWidth="5" />
    </g>
  </svg>
)

type Picture = () => ReactElement

/** Of all that is for sale but repairs. */
export const WARE_PICTURES: Readonly<
  Record<ItemId | InnItemId | ExtraId, Picture>
> = {
  runningShoes: Shoe,
  basket: Basket,
  bigCoffeeMachine: CoffeeMachine,
  fullDays: LongDay,
  coffeeBreaks: QuickCup,
}
export const RepairPicture = Hammer

export const SHELF_PICTURES: Readonly<Record<ShelfId, Picture>> = {
  own: Manager,
  inn: Inn,
  extra: Sally,
  repair: Hammer,
}
