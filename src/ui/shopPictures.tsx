import type { ReactElement } from "react"
import type { ExtraId, InnItemId, ItemId } from "@/src/sim/config"
import type { ShelfId } from "@/src/sim/shop"
import { MenuCard } from "./menuPictures"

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

/** A broom with stiff bristles, and a cobweb in the corner over it. */
const Broom = () => (
  <svg viewBox="0 0 150 110" aria-hidden="true">
    <g strokeLinejoin="round" strokeLinecap="round" stroke="#2b1a12">
      <path
        d="M6 6L62 14M6 6L46 40M6 6L14 56M34 10Q32 20 28 25Q20 28 10 32M52 13Q50 28 39 34Q28 42 13 48"
        fill="none"
        stroke="#b9a78c"
        strokeWidth="5"
      />
      <path d="M132 8L84 58" fill="none" strokeWidth="16" />
      <path d="M132 8L84 58" fill="none" stroke="#c08a4a" strokeWidth="7" />
      <path
        d="M70 46L96 70Q92 98 62 106L22 72Q42 66 70 46Z"
        fill="#f0be57"
        strokeWidth="5"
      />
      <path
        d="M66 62L38 80M75 70L50 92M84 77L64 100"
        fill="none"
        stroke="#b98a4a"
        strokeWidth="5"
      />
      <path d="M74 40L102 66L94 76L64 50Z" fill="#85262c" strokeWidth="5" />
    </g>
  </svg>
)

/** A mop with thick strands, standing in its bucket. */
const Mop = () => (
  <svg viewBox="0 0 150 110" aria-hidden="true">
    <g strokeLinejoin="round" strokeLinecap="round" stroke="#2b1a12">
      <path d="M44 6L55 44" fill="none" strokeWidth="16" />
      <path d="M44 6L55 44" fill="none" stroke="#c08a4a" strokeWidth="7" />
      <path
        d="M34 48Q56 32 76 46Q90 66 84 96Q78 106 70 96Q64 108 55 98Q46 108 39 97Q28 104 22 92Q20 64 34 48Z"
        fill="#fff6dc"
        strokeWidth="5"
      />
      <path
        d="M44 54Q36 74 38 92M56 52V94M67 54Q74 74 71 92"
        fill="none"
        stroke="#b9a78c"
        strokeWidth="5"
      />
      <path d="M36 40L74 36L78 50L36 54Z" fill="#85262c" strokeWidth="5" />
      <path d="M94 58Q116 28 140 58" fill="none" strokeWidth="5" />
      <path d="M90 58H144L136 104H98Z" fill="#3f86ad" strokeWidth="5" />
      <path d="M96 72H139" stroke="#fff6dc" strokeWidth="5" />
    </g>
  </svg>
)

/** A plunger with a wide rubber cup, and drops flying from it. */
const Plunger = () => (
  <svg viewBox="0 0 150 110" aria-hidden="true">
    <g strokeLinejoin="round" strokeLinecap="round" stroke="#2b1a12">
      <path d="M75 8V50" fill="none" strokeWidth="18" />
      <path d="M75 8V50" fill="none" stroke="#c08a4a" strokeWidth="8" />
      <path
        d="M62 46H88Q90 58 104 66Q118 76 116 92H34Q32 76 46 66Q60 58 62 46Z"
        fill="#85262c"
        strokeWidth="5"
      />
      <path d="M28 90H122V104H28Z" fill="#85262c" strokeWidth="5" />
      <path
        d="M52 78Q56 70 66 66"
        fill="none"
        stroke="#d98a7c"
        strokeWidth="6"
      />
      <path
        d="M20 34Q32 52 20 56Q8 52 20 34ZM128 26Q140 44 128 48Q116 44 128 26ZM38 14Q46 26 38 29Q30 26 38 14Z"
        fill="#3f86ad"
        strokeWidth="4"
      />
    </g>
  </svg>
)

/** An open fuse box, with a name beside each of its fuses. */
const LabelledFuses = () => (
  <svg viewBox="0 0 150 110" aria-hidden="true">
    <g strokeLinejoin="round" strokeLinecap="round" stroke="#2b1a12">
      <path d="M20 6H130V104H20Z" fill="#b9b2a4" strokeWidth="5" />
      {[14, 44, 74].map((y) => (
        <g key={y}>
          <path
            d={`M30 ${y}H56V${y + 22}H30Z`}
            fill="#4a3a30"
            strokeWidth="4"
          />
          <path
            d={`M39 ${y + 11}H47`}
            stroke={y === 44 ? "#85262c" : "#f0be57"}
            strokeWidth="10"
          />
          <path
            d={`M66 ${y}H120V${y + 22}H66Z`}
            fill="#fff6dc"
            strokeWidth="4"
          />
          <path
            d={`M75 ${y + 11}H${y === 44 ? 98 : 110}`}
            stroke="#3f86ad"
            strokeWidth="6"
          />
        </g>
      ))}
    </g>
  </svg>
)

/** A red telephone, with a long cord that curls away from it. */
const LongCord = () => (
  <svg viewBox="0 0 150 110" aria-hidden="true">
    <g strokeLinejoin="round" strokeLinecap="round" stroke="#2b1a12">
      {(["#2b1a12", "#f0be57"] as const).map((color, i) => (
        <path
          key={color}
          d="M84 84Q104 104 112 84Q116 70 104 72Q94 76 106 86Q124 98 130 78Q134 62 122 64Q112 68 122 78Q138 86 142 66V34"
          fill="none"
          stroke={color}
          strokeWidth={i ? 5 : 13}
        />
      ))}
      <path d="M22 46H78L92 98H8Z" fill="#85262c" strokeWidth="5" />
      <circle cx="50" cy="72" r="17" fill="#fff6dc" strokeWidth="5" />
      <circle cx="50" cy="72" r="5" fill="#2b1a12" stroke="none" />
      <path
        d="M4 40Q2 16 24 12H76Q98 16 96 40L76 44L72 32H28L24 44Z"
        fill="#85262c"
        strokeWidth="5"
      />
    </g>
  </svg>
)

/** A tall green trash can with a brass rim, heaped with paper and a bottle. */
const TrashCan = () => (
  <svg viewBox="0 0 150 110" aria-hidden="true">
    <g strokeLinejoin="round" strokeLinecap="round" stroke="#2b1a12">
      <path d="M88 44L96 8L108 11L100 46Z" fill="#5f9a63" strokeWidth="5" />
      <path
        d="M40 44L36 26L50 14L64 22L78 12L90 26L86 46Z"
        fill="#fff6dc"
        strokeWidth="5"
      />
      <path
        d="M50 16L56 30L48 40M78 14L72 32"
        fill="none"
        stroke="#b9a78c"
        strokeWidth="4"
      />
      <path d="M34 48H116L106 105H44Z" fill="#3f5e4a" strokeWidth="5" />
      <path d="M28 40H122V54H28Z" fill="#f0be57" strokeWidth="5" />
      <path
        d="M58 66L62 94M75 66V94M92 66L88 94"
        fill="none"
        stroke="#7fa088"
        strokeWidth="5"
      />
    </g>
  </svg>
)

/** A bristly mat with a border, and two muddy footprints on it. */
const Doormat = () => (
  <svg viewBox="0 0 150 110" aria-hidden="true">
    <g strokeLinejoin="round" strokeLinecap="round" stroke="#2b1a12">
      <path d="M26 24H124L146 92H4Z" fill="#c08a4a" strokeWidth="5" />
      <path
        d="M36 34H114L129 82H21Z"
        fill="none"
        stroke="#85262c"
        strokeWidth="6"
      />
      <path
        d="M8 93V102M24 93V102M40 93V102M56 93V102M72 93V102M88 93V102M104 93V102M120 93V102M138 93V102"
        fill="none"
        stroke="#8a5a2c"
        strokeWidth="5"
      />
      <g fill="#4a2f1f" stroke="none">
        <ellipse cx="60" cy="50" rx="10" ry="12" />
        <ellipse cx="59" cy="70" rx="8" ry="6" />
        <ellipse cx="90" cy="46" rx="10" ry="11" />
        <ellipse cx="92" cy="65" rx="8" ry="6" />
      </g>
    </g>
  </svg>
)

/** Sheets and towels, folded one on another. */
const Linen = () => (
  <svg viewBox="0 0 150 110" aria-hidden="true">
    <g strokeLinejoin="round" strokeLinecap="round" stroke="#2b1a12">
      {(
        [
          [80, "#fff6dc"],
          [56, "#3f86ad"],
          [32, "#fff6dc"],
          [8, "#d98a7c"],
        ] as const
      ).map(([y, color]) => (
        <g key={y}>
          <path
            d={`M26 ${y}H124Q136 ${y + 12} 124 ${y + 24}H26Q14 ${y + 12} 26 ${y}Z`}
            fill={color}
            strokeWidth="5"
          />
          <path d={`M40 ${y + 12}H126`} fill="none" strokeWidth="3" />
        </g>
      ))}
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

/** A can with a long spout, and a drop of oil at its end. */
const OilCan = () => (
  <svg viewBox="0 0 150 110" aria-hidden="true">
    <g strokeLinejoin="round" strokeLinecap="round" stroke="#2b1a12">
      <path d="M30 60L74 48L132 18" fill="none" strokeWidth="13" />
      <path
        d="M30 60L74 48L132 18"
        fill="none"
        stroke="#b9b2a4"
        strokeWidth="4"
      />
      <path d="M22 104L34 58H88L100 104Z" fill="#85262c" strokeWidth="5" />
      <path d="M46 58V44H74V58Z" fill="#f0be57" strokeWidth="5" />
      <path d="M44 82H78" stroke="#fff6dc" strokeWidth="6" />
      <path
        d="M134 36Q144 52 134 58Q124 52 134 36Z"
        fill="#f0be57"
        strokeWidth="4"
      />
    </g>
  </svg>
)

/** A bend of new copper pipe, with a tap on it. */
const Pipes = () => (
  <svg viewBox="0 0 150 110" aria-hidden="true">
    <g strokeLinejoin="round" strokeLinecap="round" stroke="#2b1a12">
      <path d="M10 82H70Q92 82 92 60V8" fill="none" strokeWidth="32" />
      <path
        d="M10 82H70Q92 82 92 60V8"
        fill="none"
        stroke="#c87a45"
        strokeWidth="22"
      />
      <path
        d="M12 76H68Q85 76 86 60V10"
        fill="none"
        stroke="#e8b48a"
        strokeWidth="4"
      />
      <path d="M26 62H42V102H26Z" fill="#f0be57" strokeWidth="5" />
      <path d="M72 24H112V40H72Z" fill="#f0be57" strokeWidth="5" />
      <path d="M112 32H128" strokeWidth="9" />
      <path d="M130 16V48" stroke="#85262c" strokeWidth="11" />
    </g>
  </svg>
)

/** A sofa with two cushions. */
const Sofa = () => (
  <svg viewBox="0 0 150 110" aria-hidden="true">
    <g strokeLinejoin="round" strokeLinecap="round" stroke="#2b1a12">
      <path d="M28 98V106M122 98V106" strokeWidth="9" />
      <path
        d="M28 60V32Q28 16 46 16H104Q122 16 122 32V60Z"
        fill="#85262c"
        strokeWidth="5"
      />
      <path d="M75 18V58" fill="none" strokeWidth="4" />
      <path
        d="M30 58H75V82H30ZM75 58H120V82H75Z"
        fill="#a8434a"
        strokeWidth="5"
      />
      <path
        d="M10 52Q10 42 20 42T32 52V80H118V52Q118 42 130 42T140 52V98H10Z"
        fill="#85262c"
        strokeWidth="5"
      />
    </g>
  </svg>
)

/** Three cookies on a plate. */
const Cookies = () => (
  <svg viewBox="0 0 150 110" aria-hidden="true">
    <g strokeLinejoin="round" strokeLinecap="round" stroke="#2b1a12">
      <path
        d="M8 78H142Q132 102 104 102H46Q18 102 8 78Z"
        fill="#fff6dc"
        strokeWidth="5"
      />
      <circle cx="44" cy="58" r="24" fill="#d9a866" strokeWidth="5" />
      <circle cx="106" cy="58" r="24" fill="#d9a866" strokeWidth="5" />
      <circle cx="75" cy="38" r="26" fill="#d9a866" strokeWidth="5" />
      <path
        d="M66 28V29M84 32V33M72 48V49M36 54V55M46 68V69M104 50V51M114 62V63"
        stroke="#5a3220"
        strokeWidth="8"
      />
      <path d="M8 78H142" strokeWidth="6" />
    </g>
  </svg>
)

/** A white bathrobe on a hook, with its belt tied. */
const Bathrobe = () => (
  <svg viewBox="0 0 150 110" aria-hidden="true">
    <g strokeLinejoin="round" strokeLinecap="round" stroke="#2b1a12">
      <path d="M75 4V14" stroke="#b98a4a" strokeWidth="7" />
      <path
        d="M54 14L18 44L30 70L46 60V106H104V60L120 70L132 44L96 14Z"
        fill="#fff6dc"
        strokeWidth="5"
      />
      <path d="M56 14L75 58L94 14" fill="none" strokeWidth="4" />
      <path d="M75 72V104" fill="none" strokeWidth="4" />
      <path d="M46 66H104" stroke="#3f86ad" strokeWidth="8" />
      <path d="M75 66L64 88M75 66L88 86" stroke="#3f86ad" strokeWidth="6" />
    </g>
  </svg>
)

/** Three keys on one big ring. */
const KeyRing = () => (
  <svg viewBox="0 0 150 110" aria-hidden="true">
    <g strokeLinejoin="round" strokeLinecap="round" stroke="#2b1a12">
      <circle cx="75" cy="36" r="29" fill="none" strokeWidth="13" />
      <path
        d="M75 7A29 29 0 1 1 74 7"
        fill="none"
        stroke="#f0be57"
        strokeWidth="5"
      />
      <path
        d="M46 56L30 92M34 84L44 88M75 66V104M75 96H86M104 56L120 92M116 84L106 88"
        fill="none"
        strokeWidth="13"
      />
      <path
        d="M46 56L30 92M34 84L44 88M75 66V104M75 96H86M104 56L120 92M116 84L106 88"
        fill="none"
        stroke="#b9b2a4"
        strokeWidth="5"
      />
    </g>
  </svg>
)

/** A door with an arm at its top that pulls it shut. */
const DoorCloser = () => (
  <svg viewBox="0 0 150 110" aria-hidden="true">
    <g strokeLinejoin="round" strokeLinecap="round" stroke="#2b1a12">
      <path d="M44 26H112V106H44Z" fill="#7a4a2a" strokeWidth="5" />
      <path d="M56 54H100V96H56Z" fill="#8f5a35" strokeWidth="4" />
      <path d="M58 12H98V28H58Z" fill="#b9b2a4" strokeWidth="5" />
      <path d="M78 20L118 8L136 20" fill="none" strokeWidth="8" />
      <circle cx="102" cy="70" r="5" fill="#f0be57" strokeWidth="3" />
      <path
        d="M12 82H34M24 72L34 82L24 92"
        fill="none"
        stroke="#85262c"
        strokeWidth="6"
      />
    </g>
  </svg>
)

/** A glass jar with coins and a note in it. */
const TipJar = () => (
  <svg viewBox="0 0 150 110" aria-hidden="true">
    <g strokeLinejoin="round" strokeLinecap="round" stroke="#2b1a12">
      <path d="M58 34L66 6L98 14L92 38Z" fill="#9fb98a" strokeWidth="5" />
      <path
        d="M44 30H106V42Q116 48 116 60V94Q116 104 104 104H46Q34 104 34 94V60Q34 48 44 42Z"
        fill="#dfeaea"
        strokeWidth="5"
      />
      <circle cx="58" cy="88" r="12" fill="#f0be57" strokeWidth="4" />
      <circle cx="84" cy="90" r="12" fill="#f0be57" strokeWidth="4" />
      <circle cx="98" cy="74" r="11" fill="#f0be57" strokeWidth="4" />
      <circle cx="70" cy="70" r="12" fill="#f0be57" strokeWidth="4" />
      <path d="M42 30H108" fill="none" strokeWidth="9" />
    </g>
  </svg>
)

/** A washer that shakes. */
const Washer = () => (
  <svg viewBox="0 0 150 110" aria-hidden="true">
    <g strokeLinejoin="round" strokeLinecap="round" stroke="#2b1a12">
      <path d="M36 8H114V104H36Z" fill="#fff6dc" strokeWidth="5" />
      <path d="M36 26H114" fill="none" strokeWidth="4" />
      <path d="M46 17H62" fill="none" stroke="#3f86ad" strokeWidth="6" />
      <circle cx="102" cy="17" r="4" fill="#85262c" strokeWidth="3" />
      <circle cx="75" cy="64" r="28" fill="#b9b2a4" strokeWidth="5" />
      <circle cx="75" cy="64" r="19" fill="#3f86ad" strokeWidth="4" />
      <path
        d="M60 66Q68 56 75 66T90 66"
        fill="none"
        stroke="#fff6dc"
        strokeWidth="5"
      />
      <path
        d="M22 30Q14 40 22 50T22 70M128 30Q136 40 128 50T128 70"
        fill="none"
        stroke="#b98a4a"
        strokeWidth="5"
      />
    </g>
  </svg>
)

/** A machine with rows of snacks behind its glass. */
const VendingMachine = () => (
  <svg viewBox="0 0 150 110" aria-hidden="true">
    <g strokeLinejoin="round" strokeLinecap="round" stroke="#2b1a12">
      <path d="M34 6H116V104H34Z" fill="#85262c" strokeWidth="5" />
      <path d="M44 16H88V78H44Z" fill="#fff6dc" strokeWidth="4" />
      <path d="M44 37H88M44 58H88" fill="none" strokeWidth="4" />
      <path
        d="M54 24V31M66 24V31M78 24V31"
        fill="none"
        stroke="#f0be57"
        strokeWidth="8"
      />
      <path
        d="M54 45V52M66 45V52M78 45V52"
        fill="none"
        stroke="#3f86ad"
        strokeWidth="8"
      />
      <path
        d="M54 66V72M66 66V72M78 66V72"
        fill="none"
        stroke="#85262c"
        strokeWidth="8"
      />
      <path
        d="M97 22H107M97 32H107"
        fill="none"
        stroke="#f0be57"
        strokeWidth="6"
      />
      <path d="M44 88H88V97H44Z" fill="#2b1a12" strokeWidth="4" />
    </g>
  </svg>
)

/** Two foam plugs on a string. */
const Earplugs = () => (
  <svg viewBox="0 0 150 110" aria-hidden="true">
    <g strokeLinejoin="round" strokeLinecap="round" stroke="#2b1a12">
      <path
        d="M36 66Q30 108 75 100T114 66"
        fill="none"
        stroke="#3f86ad"
        strokeWidth="5"
      />
      <path
        d="M22 34Q22 12 38 12T54 34L50 66H26Z"
        fill="#f0be57"
        strokeWidth="5"
      />
      <path
        d="M96 34Q96 12 112 12T128 34L124 66H100Z"
        fill="#f0be57"
        strokeWidth="5"
      />
      <path d="M28 52H48M102 52H122" fill="none" strokeWidth="4" />
    </g>
  </svg>
)

/** Somebody in uniform in a heavy gilded frame. */
const Portrait = () => (
  <svg viewBox="0 0 150 110" aria-hidden="true">
    <g strokeLinejoin="round" strokeLinecap="round" stroke="#2b1a12">
      <path d="M30 4H120V106H30Z" fill="#f0be57" strokeWidth="5" />
      <path d="M43 16H107V94H43Z" fill="#5d6b52" strokeWidth="4" />
      <path d="M50 94Q50 70 75 70T100 94Z" fill="#85262c" strokeWidth="4" />
      <circle cx="75" cy="50" r="16" fill="#e8b48a" strokeWidth="4" />
      <path
        d="M59 48Q58 30 75 30T91 48Q75 38 59 48Z"
        fill="#5a3220"
        strokeWidth="4"
      />
      <path d="M68 60Q75 65 82 60" fill="none" strokeWidth="3" />
      <path
        d="M75 78V79M75 87V88"
        fill="none"
        stroke="#f0be57"
        strokeWidth="5"
      />
    </g>
  </svg>
)

/** A parrot on its perch. */
const Parrot = () => (
  <svg viewBox="0 0 150 110" aria-hidden="true">
    <g strokeLinejoin="round" strokeLinecap="round" stroke="#2b1a12">
      <path d="M24 88H126" fill="none" strokeWidth="10" />
      <path d="M24 88H126" fill="none" stroke="#b98a4a" strokeWidth="4" />
      <path d="M66 76L46 108L78 90Z" fill="#3f86ad" strokeWidth="5" />
      <path
        d="M88 10Q54 8 52 46T82 86Q108 76 106 40Q106 14 88 10Z"
        fill="#4f9a5b"
        strokeWidth="5"
      />
      <path
        d="M56 42Q48 74 78 82Q88 60 56 42Z"
        fill="#3f86ad"
        strokeWidth="4"
      />
      <path
        d="M100 22Q126 24 116 48Q108 38 98 40Z"
        fill="#f0be57"
        strokeWidth="5"
      />
      <circle cx="90" cy="28" r="4" fill="#2b1a12" strokeWidth="2" />
      <path d="M78 86V94M90 84V94" fill="none" strokeWidth="5" />
    </g>
  </svg>
)

/** A cat asleep, curled up. */
const Cat = () => (
  <svg viewBox="0 0 150 110" aria-hidden="true">
    <g strokeLinejoin="round" strokeLinecap="round" stroke="#2b1a12">
      <path
        d="M22 78Q22 36 74 36T130 78Q130 102 76 102T22 78Z"
        fill="#d98a45"
        strokeWidth="5"
      />
      <path
        d="M70 38Q74 50 70 58M88 38Q94 50 90 60M106 46Q112 54 108 64"
        fill="none"
        stroke="#8a4a22"
        strokeWidth="5"
      />
      <path d="M126 82Q112 104 62 96" fill="none" strokeWidth="15" />
      <path
        d="M126 82Q112 104 62 96"
        fill="none"
        stroke="#d98a45"
        strokeWidth="6"
      />
      <path
        d="M18 62L20 38L34 48H48L62 38L64 62Q62 82 41 82T18 62Z"
        fill="#d98a45"
        strokeWidth="5"
      />
      <path
        d="M27 62Q31 67 35 62M47 62Q51 67 55 62M38 71H44"
        fill="none"
        strokeWidth="4"
      />
      <path
        d="M76 6H90L76 22H90M100 12H110L100 24H110"
        fill="none"
        strokeWidth="4"
      />
    </g>
  </svg>
)

/** A microphone, with notes about it. */
const Microphone = () => (
  <svg viewBox="0 0 150 110" aria-hidden="true">
    <g strokeLinejoin="round" strokeLinecap="round" stroke="#2b1a12">
      <path d="M64 50L26 100L38 108L80 62Z" fill="#4a4a52" strokeWidth="5" />
      <circle cx="84" cy="38" r="25" fill="#b9b2a4" strokeWidth="5" />
      <path
        d="M68 22L102 54M62 38L84 62M84 14L108 38"
        fill="none"
        strokeWidth="3"
      />
      <path d="M66 52L74 60" fill="none" stroke="#f0be57" strokeWidth="9" />
      <path d="M122 58V88M122 58L138 54V80" fill="none" strokeWidth="5" />
      <circle cx="116" cy="90" r="6" fill="#85262c" strokeWidth="4" />
      <circle cx="132" cy="82" r="6" fill="#85262c" strokeWidth="4" />
      <path d="M32 8V32" fill="none" strokeWidth="5" />
      <circle cx="26" cy="34" r="6" fill="#85262c" strokeWidth="4" />
    </g>
  </svg>
)

/** A bed with a crown over it, and drapes. */
const FineBed = () => (
  <svg viewBox="0 0 150 110" aria-hidden="true">
    <g strokeLinejoin="round" strokeLinecap="round" stroke="#2b1a12">
      <path
        d="M18 82Q36 56 58 18H92Q114 56 132 82"
        fill="none"
        strokeWidth="17"
      />
      <path
        d="M18 82Q36 56 58 18H92Q114 56 132 82"
        fill="none"
        stroke="#85262c"
        strokeWidth="8"
      />
      <path
        d="M56 22L52 4L66 12L75 2L84 12L98 4L94 22Z"
        fill="#f0be57"
        strokeWidth="4"
      />
      <path d="M46 74V46Q75 34 104 46V74Z" fill="#7a4a2a" strokeWidth="5" />
      <path d="M54 74V60H96V74Z" fill="#fff6dc" strokeWidth="4" />
      <path d="M34 72H116V100H34Z" fill="#3f86ad" strokeWidth="5" />
      <path d="M34 82H116" fill="none" stroke="#fff6dc" strokeWidth="5" />
      <path d="M38 100V107M112 100V107" fill="none" strokeWidth="7" />
    </g>
  </svg>
)

/** A stick of gum half out of its paper, and a bubble. */
const Gum = () => (
  <svg viewBox="0 0 150 110" aria-hidden="true">
    <g strokeLinejoin="round" strokeLinecap="round" stroke="#2b1a12">
      <path d="M20 62L74 24L90 46L36 84Z" fill="#e59aa8" strokeWidth="5" />
      <path d="M12 68L52 40L68 62L28 90Z" fill="#b9b2a4" strokeWidth="5" />
      <path d="M24 72L52 52" fill="none" stroke="#85262c" strokeWidth="6" />
      <circle cx="106" cy="72" r="30" fill="#e59aa8" strokeWidth="5" />
      <path
        d="M90 66Q94 54 106 52"
        fill="none"
        stroke="#fff6dc"
        strokeWidth="6"
      />
    </g>
  </svg>
)

/** A green lamp that is lit, over a key. */
const KeyLamp = () => (
  <svg viewBox="0 0 150 110" aria-hidden="true">
    <g strokeLinejoin="round" strokeLinecap="round" stroke="#2b1a12">
      <path
        d="M22 34L36 36M30 10L42 18M75 2V4M120 10L108 18M128 34L114 36"
        stroke="#5f9a63"
        strokeWidth="6"
      />
      <path d="M52 44A23 23 0 0 1 98 44Z" fill="#7fe08a" strokeWidth="5" />
      <path d="M44 44H106V56H44Z" fill="#b98a4a" strokeWidth="5" />
      <circle cx="44" cy="84" r="14" fill="none" strokeWidth="14" />
      <circle
        cx="44"
        cy="84"
        r="14"
        fill="none"
        stroke="#f0be57"
        strokeWidth="6"
      />
      <path d="M58 84H112M94 84V98M108 84V98" strokeWidth="13" />
      <path
        d="M58 84H112M94 84V98M108 84V98"
        stroke="#f0be57"
        strokeWidth="5"
      />
    </g>
  </svg>
)

type Picture = () => ReactElement

/** A mug of beer with a thick head, and a glass with an olive in it beside that. */
const Drinks = () => (
  <svg viewBox="0 0 150 110" aria-hidden="true">
    <g strokeLinejoin="round" strokeLinecap="round" stroke="#2b1a12">
      <path d="M74 46Q98 42 96 64Q95 84 72 82" fill="none" strokeWidth="15" />
      <path
        d="M74 46Q98 42 96 64Q95 84 72 82"
        fill="none"
        stroke="#d9e4e2"
        strokeWidth="6"
      />
      <path d="M20 32H76L72 104H24Z" fill="#f0a83a" strokeWidth="5" />
      <path d="M36 50V90M50 50V92M62 50V88" stroke="#fbd27a" strokeWidth="5" />
      <path
        d="M16 34Q10 20 26 18Q32 4 48 10Q64 2 70 16Q88 18 80 34Q72 46 62 38Q50 50 40 39Q26 46 16 34Z"
        fill="#fff6dc"
        strokeWidth="5"
      />
      <path d="M118 74V98M104 102H132" fill="none" strokeWidth="6" />
      <path d="M96 40H142L119 74Z" fill="#d9e4e2" strokeWidth="5" />
      <path d="M105 50H133L119 70Z" fill="#c8404a" strokeWidth="0" />
      <path d="M112 56L136 28" stroke="#b98a4a" strokeWidth="4" />
      <circle cx="119" cy="50" r="7" fill="#7f9a3c" strokeWidth="4" />
    </g>
  </svg>
)

/** Of all that is for sale but repairs and better beds. */
/** A pan with a fried egg in it, seen from above. */
const Pan = () => (
  <svg viewBox="0 0 150 110" aria-hidden="true">
    <g strokeLinejoin="round" strokeLinecap="round" stroke="#2b1a12">
      <path d="M96 44L142 18" strokeWidth="17" />
      <path d="M106 38L141 19" stroke="#85262c" strokeWidth="8" />
      <circle cx="58" cy="62" r="42" fill="#6b6560" strokeWidth="5" />
      <circle cx="58" cy="62" r="33" fill="#3a3532" strokeWidth="0" />
      <path
        d="M40 50Q50 36 66 44Q84 44 82 60Q88 76 70 80Q56 90 44 78Q30 68 40 50Z"
        fill="#fff6dc"
        strokeWidth="4"
      />
      <circle cx="60" cy="61" r="10" fill="#f0be57" strokeWidth="4" />
    </g>
  </svg>
)

export const WARE_PICTURES: Readonly<
  Record<ItemId | InnItemId | ExtraId, Picture>
> = {
  goodBroom: Broom,
  betterMop: Mop,
  runningShoes: Shoe,
  basket: Basket,
  keyRing: KeyRing,
  longCord: LongCord,
  properPlunger: Plunger,
  fuseLabels: LabelledFuses,
  biggerBins: TrashCan,
  doormat: Doormat,
  spareLinen: Linen,
  bigCoffeeMachine: CoffeeMachine,
  goodHammer: Hammer,
  oiledHinges: OilCan,
  betterPipes: Pipes,
  lobbySofa: Sofa,
  deskCookies: Cookies,
  bathrobes: Bathrobe,
  doorClosers: DoorCloser,
  tipJar: TipJar,
  fasterWasher: Washer,
  vendingMachine: VendingMachine,
  earplugs: Earplugs,
  portrait: Portrait,
  parrot: Parrot,
  cat: Cat,
  karaoke: Microphone,
  kitchen: Pan,
  bar: Drinks,
  readyLights: KeyLamp,
  fullDays: LongDay,
  coffeeBreaks: QuickCup,
  gum: Gum,
}
/** A broom across a hammer. */
const Tools = () => (
  <svg viewBox="0 0 110 110" aria-hidden="true">
    <g strokeLinejoin="round" strokeLinecap="round" stroke="#2b1a12">
      <path d="M94 12L46 66" stroke="#2b1a12" strokeWidth="13" />
      <path d="M94 12L46 66" stroke="#c08a4a" strokeWidth="6" />
      <path d="M52 56L64 68L36 102L10 80Z" fill="#f0be57" strokeWidth="5" />
      <path d="M44 72L24 90M52 78L36 96" stroke="#b97a26" strokeWidth="4" />
      <path d="M28 30L88 94" stroke="#2b1a12" strokeWidth="15" />
      <path d="M28 30L88 94" stroke="#85262c" strokeWidth="7" />
      <path d="M8 34L36 8L48 20L22 46Z" fill="#b9b2a4" strokeWidth="5" />
    </g>
  </svg>
)

/** Boards with a nail in one, and a piece of pipe across them. */
const Scrap = () => (
  <svg viewBox="0 0 150 110" aria-hidden="true">
    <g strokeLinejoin="round" strokeLinecap="round" stroke="#2b1a12">
      <path d="M8 84L132 70L134 90L10 104Z" fill="#8a5a2a" strokeWidth="5" />
      <path d="M14 58L140 62L139 82L13 78Z" fill="#c08a4a" strokeWidth="5" />
      <path
        d="M28 67L74 69M92 71L124 72M28 94L66 90"
        stroke="#6b431f"
        strokeWidth="4"
      />
      <path d="M30 60V40M22 40H38" fill="none" strokeWidth="7" />
      <path d="M52 62L108 14" stroke="#2b1a12" strokeWidth="22" />
      <path d="M52 62L108 14" stroke="#b9b2a4" strokeWidth="12" />
      <path d="M96 8L118 32L128 23L106 0Z" fill="#8f897d" strokeWidth="5" />
    </g>
  </svg>
)

export const SalePicture = Scrap
export const RepairPicture = Hammer
export const WingPicture = Inn
export const BedPicture = FineBed
export const LylePicture = Tools
export const CleanerPicture = Broom

/** A tall hat with folds, over a mustache with waxed ends. */
export const ChefPicture = () => (
  <svg viewBox="0 0 150 110" aria-hidden="true">
    <g strokeLinejoin="round" strokeLinecap="round" stroke="#2b1a12">
      <path
        d="M50 48Q28 44 34 26Q42 10 58 18Q74 0 92 18Q110 10 117 27Q121 44 100 48L98 72H52Z"
        fill="#fdf8ec"
        strokeWidth="5"
      />
      <path
        d="M65 28L66 52M84 28L83 52"
        fill="none"
        stroke="#c9bfa8"
        strokeWidth="4"
      />
      <path d="M50 56H100V74H50Z" fill="#fdf8ec" strokeWidth="5" />
      <path
        d="M75 88Q62 80 52 92Q42 101 32 90Q34 107 52 105Q68 104 75 95Q82 104 98 105Q116 107 118 90Q108 101 98 92Q88 80 75 88Z"
        fill="#3a2418"
        strokeWidth="4"
      />
    </g>
  </svg>
)

export const SHELF_PICTURES: Readonly<Record<ShelfId, Picture>> = {
  own: Manager,
  inn: Inn,
  menu: MenuCard,
  extra: Sally,
  repair: Hammer,
}
