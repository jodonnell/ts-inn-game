import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react"
import { createPortal } from "react-dom"
import type { RefugeControls } from "@/src/game/session/refuge/refugeControls"
import {
  THINGS,
  type PersonId,
  type Refuge,
  type Thing,
} from "@/src/game/sim/refuge/state"
import { isGiving, whyNot, type Said } from "@/src/game/sim/refuge/talk"
import type { LootId } from "@/src/outside/town/sim/place"
import { LOOT_PICTURES } from "@/src/outside/town/ui/lootPictures"
import { townWordsOf } from "@/src/outside/town/ui/townWords"
import {
  answerOf,
  askedText,
  madeText,
  NAMES,
  refusalOf,
  TEXT,
  thingOf,
} from "./words"

/* What one has at home, and what one gives of it: dragged over to whoever one talks to. */

const LOOT_WORDS = townWordsOf("en").loot
const PICTURE_OF: Readonly<Record<Thing, LootId>> = {
  ...{ food: "tins", bowl: "pots", medicine: "medicine", battery: "battery" },
  ...{ metal: "metal", fuel: "littleFuel", wood: "wood", treat: "book" },
}
/** A press that moves less than this is a click, in pixels. */
const STILL = 6

type Counted = Readonly<Partial<Record<string, number>>>
const countOf = (all: readonly string[]): Counted => {
  const many: Record<string, number> = {}
  for (const each of all) many[each] = (many[each] ?? 0) + 1
  return many
}

const Inside = ({
  picture,
  name,
  many,
}: Readonly<{ picture: LootId; name: string; many: number }>) => (
  <>
    <img src={LOOT_PICTURES[picture]} alt="" draggable={false} />
    <span>{name}</span>
    {many > 1 && <b>×{many}</b>}
  </>
)

/** What stays with one for the next time out there. */
const Kept = ({ pack }: Pick<Refuge, "pack">) =>
  Object.entries(countOf(pack.map(({ what }) => what))).map(([what, many]) => (
    <li key={what} className="kept">
      <Inside
        picture={what as LootId}
        name={LOOT_WORDS[what as LootId]}
        many={many!}
      />
    </li>
  ))

const Side = ({
  name,
  side,
  look,
  children,
}: Readonly<{
  name: string
  side: "own" | "theirs"
  /** What it says of the thing that is held over it. */
  look?: "takes" | "refuses" | "waits"
  children: ReactNode
}>) => (
  <div className="refuge-side" data-side={side} data-look={look}>
    <h3>{name}</h3>
    <ul aria-label={name}>{children}</ul>
  </div>
)

const ownOf = ({ bag }: Refuge) => THINGS.filter((each) => bag[each] > 0)

/** What was made for out there, and is still to be used. */
export const Ready = ({ made }: Pick<Refuge, "made">) => {
  const all = made ? madeText(made) : ""
  return (
    all !== "" && (
      <p className="refuge-ready">
        {TEXT.ready} {all}
      </p>
    )
  )
}

const Stored = ({ bag }: Pick<Refuge, "bag">) =>
  THINGS.filter((each) => bag[each] > 0).map((each) => (
    <li key={each}>
      <Inside
        picture={PICTURE_OF[each]}
        name={thingOf(each)}
        many={bag[each]}
      />
    </li>
  ))

/** What lies on the shelf. */
export const OnShelf = ({ bag }: Pick<Refuge, "bag">) => (
  <Side name={TEXT.belongings} side="own">
    <Stored bag={bag} />
  </Side>
)

/** All that one has at home. */
export const Belongings = ({ refuge }: Readonly<{ refuge: Refuge }>) => {
  const own = ownOf(refuge)
  return (
    <section
      className="refuge-belongings"
      role="dialog"
      aria-label={TEXT.belongings}
    >
      <Side name={TEXT.belongings} side="own">
        {own.length + refuge.pack.length === 0 && (
          <li className="none">{TEXT.nothing}</li>
        )}
        <Stored bag={refuge.bag} />
        <Kept pack={refuge.pack} />
      </Side>
      <Ready made={refuge.made} />
      <p>
        <kbd>Tab</kbd> {TEXT.close}
      </p>
    </section>
  )
}

type Held = Readonly<{
  thing: Thing
  /** Where the mouse is. */
  at: Readonly<{ x: number; y: number }>
  isOver: boolean
}>

/** One's own things beside theirs. */
export const Exchange = ({
  refuge,
  said,
  controls,
}: Readonly<{
  refuge: Refuge
  said: Said
  controls: Pick<
    RefugeControls,
    "choose" | "cursor" | "watchCursor" | "pointAt"
  >
}>) => {
  const who = said.with as PersonId
  const cursor = useSyncExternalStore(controls.watchCursor, controls.cursor)
  const ref = useRef<HTMLDivElement>(null)
  const [held, setHeld] = useState<Held | null>(null)
  const [refusal, setRefusal] = useState<string | null>(null)
  const stop = useRef<(() => void) | null>(null)
  useEffect(() => () => stop.current?.(), [])

  /** What there is to give may change on the way, as a friend gives of it too. */
  const give = useRef<(thing: Thing) => void>(() => {})
  /** For who only clicks on it. */
  const hint = useRef<(thing: Thing) => void>(() => {})
  useEffect(() => {
    give.current = (thing) => {
      const why = whyNot(refuge, who, thing)
      setRefusal(why && refusalOf(who, why))
      if (!why) controls.choose(`give:${thing}`)
    }
    hint.current = (thing) => {
      const why = whyNot(refuge, who, thing)
      setRefusal(why ? refusalOf(who, why) : TEXT.dragTo(NAMES[who]))
    }
  })

  const isTheirs = (x: number, y: number) => {
    const box = ref.current
      ?.querySelector("[data-side=theirs]")
      ?.getBoundingClientRect()
    return (
      box !== undefined &&
      x >= box.left &&
      x < box.right &&
      y >= box.top &&
      y < box.bottom
    )
  }
  const onPress = (thing: Thing) => (event: ReactPointerEvent) => {
    if (event.button !== 0) return
    stop.current?.()
    const from = { x: event.clientX, y: event.clientY }
    let isMoved = false
    const onMove = ({ clientX: x, clientY: y }: PointerEvent) => {
      isMoved ||= Math.hypot(x - from.x, y - from.y) >= STILL
      if (isMoved) setHeld({ thing, at: { x, y }, isOver: isTheirs(x, y) })
    }
    const end = () => {
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerup", onUp)
      window.removeEventListener("pointercancel", end)
      stop.current = null
      setHeld(null)
    }
    const onUp = ({ clientX, clientY }: PointerEvent) => {
      end()
      if (isMoved && isTheirs(clientX, clientY)) give.current(thing)
      if (!isMoved) hint.current(thing)
    }
    window.addEventListener("pointermove", onMove)
    window.addEventListener("pointerup", onUp)
    window.addEventListener("pointercancel", end)
    stop.current = end
    setRefusal(null)
  }

  const own = ownOf(refuge)
  const { got } = refuge.people[who]
  const look = !held
    ? undefined
    : !held.isOver
      ? "waits"
      : whyNot(refuge, who, held.thing)
        ? "refuses"
        : "takes"
  const wish = refuge.wishes?.[who]
  const wants = wish && !wish.met ? wish.wants : null
  const canGive = said.choices.some(isGiving)
  const isMarked = cursor !== null && isGiving(cursor)
  /** What one would say with it, why they won't have it, or how it is done. */
  const note =
    look === "takes" ? (
      answerOf(said.with, `give:${held!.thing}`)
    ) : isMarked ? (
      <>
        <kbd>E</kbd> {answerOf(said.with, cursor)}
      </>
    ) : (
      (refusal ?? (wants && canGive && TEXT.giveBy))
    )
  return (
    <div className="refuge-exchange" ref={ref}>
      <Side name={TEXT.belongings} side="own">
        {own.length + refuge.pack.length === 0 && (
          <li className="none">{TEXT.nothing}</li>
        )}
        {own.map((each) => (
          <li key={each}>
            <button
              type="button"
              data-is-marked={cursor === `give:${each}`}
              data-is-held={held?.thing === each}
              data-is-wanted={each === wants && canGive}
              onMouseDown={(event) => event.preventDefault()}
              onPointerDown={onPress(each)}
            >
              <Inside
                picture={PICTURE_OF[each]}
                name={thingOf(each)}
                many={refuge.bag[each]}
              />
            </button>
          </li>
        ))}
        <Kept pack={refuge.pack} />
      </Side>
      <Side name={NAMES[who]} side="theirs" look={look}>
        {got.length === 0 && (
          <li className="none">
            {wants ? askedText(who, wants, canGive) : TEXT.dragHere}
          </li>
        )}
        {Object.entries(countOf(got)).map(([what, many]) => (
          <li key={what}>
            <Inside
              picture={PICTURE_OF[what as Thing]}
              name={thingOf(what as Thing)}
              many={many!}
            />
          </li>
        ))}
      </Side>
      {/* Always there, or what one drags to would move away. */}
      <p className="refuge-with" role="status">
        {note}
      </p>
      {held &&
        // What it is in is moved itself, and would take it along.
        createPortal(
          <img
            className="refuge-held"
            src={LOOT_PICTURES[PICTURE_OF[held.thing]]}
            alt=""
            style={{ left: held.at.x, top: held.at.y }}
          />,
          document.body,
        )}
    </div>
  )
}
