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

export const MENU_PICTURES: Readonly<Record<MenuId, Picture>> = {
  juice: Juice,
  pancakes: Pancakes,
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
