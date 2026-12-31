import { useSyncExternalStore } from "react"
import type { RefugeControls } from "@/src/game/session/refuge/refugeControls"
import {
  canMake,
  LASTING,
  levelOf,
  MAKE_IDS,
  MAKES,
  recipeFor,
  tornOf,
  type LastingId,
  type MakeId,
} from "@/src/game/sim/refuge/making"
import type { Refuge, Thing } from "@/src/game/sim/refuge/state"
import type { Said } from "@/src/game/sim/refuge/talk"
import { LOOT_PICTURES } from "@/src/outside/town/ui/lootPictures"
import { PICTURE_OF } from "./Exchange"
import {
  answerOf,
  doesText,
  HELPS,
  lineOf,
  MADE_NAMES,
  TEXT,
  thingOf,
} from "./words"

/* The workbench: a card for each thing that can be made there, with what it does and what it takes. */

type Controls = Pick<
  RefugeControls,
  "choose" | "cursor" | "watchCursor" | "pointAt"
>
type CardProps = Readonly<{
  refuge: Refuge
  id: MakeId
  cursor: string | null
  controls: Controls
}>

const isLasting = (id: MakeId): id is LastingId =>
  LASTING.some((each) => each === id)

/** How far it has come, as so many lights. */
const Level = ({ now, most }: Readonly<{ now: number; most: number }>) => (
  <p className="bench-level">
    {Array.from({ length: most }, (_, i) => (
      <i key={i} data-is-lit={i < now} />
    ))}
    {TEXT.level(now, most)}
  </p>
)

const Costs = ({
  of,
  bag,
}: Readonly<{ of: Partial<Refuge["bag"]>; bag: Refuge["bag"] }>) => (
  <ul className="bench-costs">
    {(Object.entries(of) as [Thing, number][]).map(([what, many]) => (
      <li key={what} data-is-short={bag[what] < many}>
        <img src={LOOT_PICTURES[PICTURE_OF[what]]} alt="" />
        {thingOf(what)}{" "}
        <b>
          {bag[what]}/{many}
        </b>
      </li>
    ))}
  </ul>
)

/** How many there are already, of what is used up. */
const hasOf = ({ rounds, smokes }: Refuge["made"], id: MakeId) =>
  id === "rounds" ? rounds : smokes

const Card = ({ refuge, id, cursor, controls }: CardProps) => {
  const { bag, made } = refuge
  const level = isLasting(id) ? levelOf(refuge, id) : 0
  const of = recipeFor(refuge, id)
  const isAble = canMake(refuge, id)
  const isShort =
    of !== null &&
    (Object.entries(of) as [Thing, number][]).some(
      ([what, many]) => bag[what] < many,
    )
  const torn = id === "vest" ? tornOf(refuge) : 0
  // Everybody has a backpack and boots from the start, and the drone is there.
  const isNew = !isLasting(id) || (id === "vest" && level === 0)
  const does = torn > 0 ? TEXT.mend : isNew ? TEXT.build : TEXT.upgrade
  const choice = `make:${id}`
  return (
    <li
      className="bench-card"
      aria-label={MADE_NAMES[id]}
      data-is-marked={cursor === choice}
    >
      <h4>{MADE_NAMES[id]}</h4>
      {isLasting(id) ? (
        <Level now={level} most={MAKES[id].of.length} />
      ) : (
        <p className="bench-level">
          {TEXT.has} {hasOf(made, id)}
        </p>
      )}
      {torn > 0 && <p className="bench-torn">{TEXT.torn(torn, level)}</p>}
      <p className="bench-does">
        {torn > 0 ? TEXT.mends : doesText(id, of ? level : level - 1)}
      </p>
      {of ? (
        <>
          <Costs {...{ of, bag }} />
          <button
            type="button"
            aria-disabled={!isAble}
            data-is-marked={cursor === choice}
            onMouseDown={(event) => event.preventDefault()}
            onMouseEnter={() => controls.pointAt(choice)}
            onClick={() => isAble && controls.choose(choice)}
          >
            {isAble ? does : isShort ? TEXT.short : TEXT.full}
          </button>
        </>
      ) : (
        <p className="bench-best">{TEXT.best}</p>
      )}
    </li>
  )
}

const GROUPS = ["walker", "drone", "trip"] as const

export const Bench = ({
  refuge,
  said,
  controls,
}: Readonly<{ refuge: Refuge; said: Said; controls: Controls }>) => {
  const cursor = useSyncExternalStore(controls.watchCursor, controls.cursor)
  return (
    <section className="refuge-talk refuge-bench" aria-label={TEXT.bench}>
      <h2>{TEXT.bench}</h2>
      <p className="bench-says">{lineOf(said.line)}</p>
      <div className="bench-groups">
        {GROUPS.map((helps) => (
          <div key={helps} data-helps={helps}>
            <h3>{HELPS[helps]}</h3>
            <ul>
              {MAKE_IDS.filter((id) => MAKES[id].helps === helps).map((id) => (
                <Card key={id} {...{ refuge, id, cursor, controls }} />
              ))}
            </ul>
          </div>
        ))}
      </div>
      <button
        type="button"
        className="bench-leave"
        data-is-marked={cursor === "bye"}
        onMouseDown={(event) => event.preventDefault()}
        onMouseEnter={() => controls.pointAt("bye")}
        onClick={() => controls.choose("bye")}
      >
        {answerOf("bench", "bye")} <kbd>Esc</kbd>
      </button>
    </section>
  )
}
