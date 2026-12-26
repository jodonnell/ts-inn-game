import type { ReactElement } from "react"
import type { MenuId } from "@/src/sim/state"

/* What is drawn on the tree of the kitchen's menu: a picture for each thing on it. */

type Picture = () => ReactElement

/** A tall glass with a straw, and half an orange beside it. */
const Juice = () => (
  <svg viewBox="0 0 150 110" aria-hidden="true">
    <g strokeLinejoin="round" strokeLinecap="round" stroke="#2b1a12">
      <path d="M76 40L94 4H112" fill="none" strokeWidth="14" />
      <path d="M76 40L94 4H112" fill="none" stroke="#c8322e" strokeWidth="6" />
      <path d="M36 22H92L84 106H44Z" fill="#fff6dc" strokeWidth="5" />
      <path d="M41 42H87L81 100H47Z" fill="#ff8a1c" strokeWidth="0" />
      <circle cx="112" cy="82" r="25" fill="#ff8a1c" strokeWidth="5" />
      <circle cx="112" cy="82" r="17" fill="#ffd27a" strokeWidth="0" />
      <path
        d="M112 66V98M96 82H128M101 71L123 93M123 71L101 93"
        stroke="#ff8a1c"
        strokeWidth="4"
      />
    </g>
  </svg>
)

/** A stack of them on a plate, with butter, and syrup that runs down. */
const Pancakes = () => (
  <svg viewBox="0 0 150 110" aria-hidden="true">
    <g strokeLinejoin="round" strokeLinecap="round" stroke="#2b1a12">
      <path
        d="M8 90H142Q132 106 112 106H38Q18 106 8 90Z"
        fill="#fff6dc"
        strokeWidth="5"
      />
      {[78, 60, 42].map((y, i) => (
        <rect
          key={y}
          {...{ x: 26 + (i % 2) * 5, y: y - 6, width: 94, height: 19, rx: 9 }}
          fill="#f0c274"
          strokeWidth="5"
        />
      ))}
      <path
        d="M28 40Q30 26 75 26T122 40Q122 48 112 48T102 58Q95 64 91 50Q80 46 70 52T56 72Q48 74 48 54Q28 52 28 40Z"
        fill="#b05a1c"
        strokeWidth="5"
      />
      <path d="M58 20L82 14L96 24L72 32Z" fill="#ffe26a" strokeWidth="4" />
      <path
        d="M58 20V28L72 40L96 32V24L72 32Z"
        fill="#f2c43c"
        strokeWidth="4"
      />
    </g>
  </svg>
)

/** Toast, eggs and two strips of bacon, on one plate. */
const FullBreakfast = () => (
  <svg viewBox="0 0 150 110" aria-hidden="true">
    <g strokeLinejoin="round" strokeLinecap="round" stroke="#2b1a12">
      <ellipse cx="75" cy="62" rx="70" ry="44" fill="#dbe6ee" strokeWidth="5" />
      <path
        d="M24 46Q18 24 36 22Q44 10 56 20Q74 20 68 42L64 66H28Z"
        fill="#e0a04a"
        strokeWidth="5"
      />
      <path
        d="M76 44Q76 26 98 28Q122 24 128 46Q132 66 106 66Q78 68 76 44Z"
        fill="#fffefa"
        strokeWidth="5"
      />
      <circle cx="102" cy="46" r="12" fill="#f59a0c" strokeWidth="4" />
      <g fill="none">
        <path d="M34 80Q48 68 62 80T90 80T118 78" strokeWidth="21" />
        <path
          d="M34 80Q48 68 62 80T90 80T118 78"
          stroke="#b8332a"
          strokeWidth="12"
        />
        <path
          d="M34 80Q48 68 62 80T90 80T118 78"
          stroke="#ffc9a0"
          strokeWidth="4"
        />
      </g>
    </g>
  </svg>
)

/** A bowl of soup that steams. */
const Soup = () => (
  <svg viewBox="0 0 150 110" aria-hidden="true">
    <g strokeLinejoin="round" strokeLinecap="round" stroke="#2b1a12">
      <path
        d="M56 28Q48 20 56 12M78 28Q70 20 78 10M100 28Q92 20 100 12"
        fill="none"
        stroke="#e8e2d6"
        strokeWidth="6"
      />
      <path
        d="M16 50Q20 92 56 98H94Q130 92 134 50Z"
        fill="#2f8f86"
        strokeWidth="5"
      />
      <ellipse cx="75" cy="50" rx="60" ry="17" fill="#3faa9f" strokeWidth="5" />
      <ellipse cx="75" cy="51" rx="48" ry="11" fill="#e2561c" strokeWidth="4" />
      <path
        d="M54 51Q70 44 88 50T100 52"
        fill="none"
        stroke="#fff3dc"
        strokeWidth="5"
      />
    </g>
  </svg>
)

/** A sandwich with ham, cheese and tomato in it. */
const Sandwiches = () => (
  <svg viewBox="0 0 150 110" aria-hidden="true">
    <g strokeLinejoin="round" stroke="#2b1a12" strokeWidth="5">
      <rect x="22" y="82" width="106" height="20" rx="8" fill="#c9843c" />
      <rect x="18" y="68" width="114" height="15" rx="7" fill="#d8281e" />
      <path d="M16 54H134L112 70L92 56L70 70L52 56L36 68Z" fill="#ffcf3a" />
      <path
        d="M16 48Q24 36 38 44T62 44T86 44T110 44T134 48Q134 58 122 56H28Q16 58 16 48Z"
        fill="#f08a94"
      />
      <path
        d="M22 38Q22 10 75 10T128 38Q128 42 122 42H28Q22 42 22 38Z"
        fill="#d8954a"
      />
    </g>
  </svg>
)

/** Two trays, one on the other. */
const Trays = () => (
  <svg viewBox="0 0 150 110" aria-hidden="true">
    <g strokeLinejoin="round" stroke="#2b1a12" strokeWidth="5">
      {[34, 0].map((down) => (
        <g key={down} transform={`translate(0 ${down})`}>
          <path d="M10 38L62 8L140 32L90 66Z" fill="#faf0d6" />
          <path d="M26 38L64 16L124 34L88 56Z" fill="#3f78b0" strokeWidth="3" />
          <ellipse cx="68" cy="35" rx="24" ry="11" fill="#dbe6ee" />
        </g>
      ))}
    </g>
  </svg>
)

/** A copper hood that shines down on a dish. */
const Lamp = () => (
  <svg viewBox="0 0 150 110" aria-hidden="true">
    <g strokeLinejoin="round" stroke="#2b1a12" strokeWidth="5">
      <path d="M46 50L22 92H128L104 50Z" fill="#ffb45a" stroke="none" />
      <path d="M75 4V16" strokeWidth="8" />
      <path d="M34 48Q38 14 75 14T116 48Z" fill="#c46a3a" />
      <ellipse cx="75" cy="50" rx="20" ry="9" fill="#ffe9a8" />
      <path d="M44 88Q48 66 75 66T106 88Z" fill="#dbe6ee" />
      <path d="M20 90H130V100H20Z" fill="#3f78b0" />
    </g>
  </svg>
)

export const MENU_PICTURES: Readonly<Record<MenuId, Picture>> = {
  juice: Juice,
  pancakes: Pancakes,
  fullBreakfast: FullBreakfast,
  soup: Soup,
  sandwiches: Sandwiches,
  trays: Trays,
  warmer: Lamp,
}

/** An open card with a dish on it, for the shelf. */
export const MenuCard = () => (
  <svg viewBox="0 0 110 110" aria-hidden="true">
    <g strokeLinejoin="round" strokeLinecap="round" stroke="#2b1a12">
      <path d="M55 20L12 10V92L55 102Z" fill="#fff6dc" strokeWidth="5" />
      <path d="M55 20L98 10V92L55 102Z" fill="#f0be57" strokeWidth="5" />
      <path
        d="M22 32L45 37M22 48L45 53M22 64L45 69M22 79L38 83"
        fill="none"
        stroke="#85262c"
        strokeWidth="5"
      />
      <path
        d="M64 66Q66 40 79 38Q91 38 92 60Z"
        fill="#fffaf0"
        strokeWidth="5"
      />
      <path d="M61 71L95 64" fill="none" strokeWidth="6" />
      <circle cx="78" cy="33" r="4" fill="#85262c" strokeWidth="3" />
    </g>
  </svg>
)
