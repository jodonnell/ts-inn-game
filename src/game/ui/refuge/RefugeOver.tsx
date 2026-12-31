import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react"
import { Over } from "@/src/outside/combat/ui/yard/Over"
import type { StreetPicture } from "@/src/outside/town/render/yardView"
import { mapOf } from "@/src/outside/town/sim/theMap"
import type { Box } from "@/src/outside/town/ui/edge"
import { EdgeMark } from "@/src/outside/town/ui/StreetHud"
import type { StreetPlaying } from "@/src/outside/town/ui/StreetYardHud"
import type { PicturesSeen } from "@/src/shared/ui/pictures"
import type { RefugeControls } from "@/src/game/session/refuge/refugeControls"
import { canMake, isMakeId } from "@/src/game/sim/refuge/making"
import { MEETING, SHOT } from "@/src/game/sim/refuge/numbers"
import {
  PEOPLE,
  THINGS,
  type PersonId,
  type Refuge,
  type RefugeState,
  type With,
} from "@/src/game/sim/refuge/state"
import { isGiving, nearOf, talkOf, type Said } from "@/src/game/sim/refuge/talk"
import type { Wishes } from "@/src/game/sim/refuge/wishes"
import { Belongings, Exchange, OnShelf, Ready } from "./Exchange"
import { nextOf, signsOf, stillFor } from "./guide"
import { Hearts } from "./Hearts"
import { Guide, Signs } from "./Signs"
import { End, Morning } from "./Told"
import {
  answerOf,
  BARKS,
  countedOf,
  lineOf,
  NAMES,
  recipeOf,
  SIGNS,
  stillText,
  TEXT,
  wishOf,
} from "./words"
import "./refuge.css"

/* All that is written over the diner: what is said and needed in there, and what became of the night. */

type Answering = Pick<
  RefugeControls,
  "choose" | "cursor" | "watchCursor" | "pointAt"
>

export type RefugeShown = Readonly<{
  pictures: StreetPlaying["pictures"]
  controls: Answering
  now: () => RefugeState
  watch: (listener: (state: RefugeState) => void) => () => void
  /** Whether a friend who lives there too has eaten. It is missing for who is alone. */
  friendAte?: boolean
  /** Begins the whole thing again. */
  again: () => void
  /** Only the friend can do that. */
  isGuest?: boolean
}>

/** What it takes, beside what one would make. */
const Recipe = ({
  refuge,
  choice,
}: Readonly<{ refuge: Refuge; choice: string }>) => {
  const [does, what] = choice.split(":")
  if (does !== "make" || !isMakeId(what)) return null
  return (
    <small className="recipe" data-is-short={!canMake(refuge, what)}>
      {recipeOf(what)}
    </small>
  )
}

/** Whether there is too little to make it, or too much of it already. */
const isShort = (refuge: Refuge, choice: string) => {
  const [does, what] = choice.split(":")
  return does === "make" && isMakeId(what) && !canMake(refuge, what)
}

const Answers = ({
  refuge,
  said: { with: who, choices },
  controls,
}: Readonly<{ refuge: Refuge; said: Said; controls: Answering }>) => {
  const cursor = useSyncExternalStore(controls.watchCursor, controls.cursor)
  return (
    <ol>
      {choices
        .filter((each) => !isGiving(each))
        .map((choice, i) => (
          <li key={choice}>
            <button
              type="button"
              data-is-marked={choice === cursor}
              data-is-short={isShort(refuge, choice)}
              onMouseDown={(event) => event.preventDefault()}
              onMouseEnter={() => controls.pointAt(choice)}
              onClick={() => controls.choose(choice)}
            >
              <kbd>{i < 4 ? i + 1 : "·"}</kbd> {answerOf(who, choice)}
              <Recipe {...{ refuge, choice }} />
            </button>
          </li>
        ))}
    </ol>
  )
}

/** Escape goes the way out of a talk, and no menu hears of that press. One that is open already has it first. */
const useWayOut = ({ choices }: Said, choose: Answering["choose"]) => {
  const canLeave = choices.includes("bye")
  useEffect(() => {
    if (!canLeave) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.isComposing) return
      if (document.querySelector('[aria-modal="true"]')) return
      event.preventDefault()
      event.stopImmediatePropagation()
      if (!event.repeat) choose("bye")
    }
    // Before the menu, which listens there too
    window.addEventListener("keydown", onKey, true)
    return () => window.removeEventListener("keydown", onKey, true)
  }, [canLeave, choose])
}

type NeedsProps = Readonly<{ refuge: Refuge; friendAte?: boolean }>

/** What can't be done any more once one lies down, for both of them. */
const Undone = ({ refuge, friendAte }: NeedsProps) => {
  const still = stillFor(refuge)
  return (
    <ul className="refuge-undone">
      {friendAte !== undefined && <li>{TEXT.forBoth}</li>}
      {still.length > 0 && <li className="warns">{stillText(still)}</li>}
      {friendAte === false && (
        <li className="warns">{TEXT.ate(false, false)}.</li>
      )}
    </ul>
  )
}

/** What is said, and all that can be answered. */
const TalkWindow = ({
  refuge,
  said,
  controls,
  friendAte,
}: NeedsProps & Readonly<{ said: Said; controls: Answering }>) => {
  const { with: who, line } = said
  useWayOut(said, controls.choose)
  const name = who in NAMES ? NAMES[who as keyof typeof NAMES] : null
  return (
    <section className="refuge-talk" aria-label={name ?? TEXT.prompt[who]}>
      {name && (
        <h2>
          {name}
          {refuge.wishes && (
            <Hearts many={refuge.wishes[who as PersonId].hearts} />
          )}
        </h2>
      )}
      <p key={line} className="says" aria-live="polite">
        {lineOf(line)}
      </p>
      {name && refuge.phase === "evening" && (
        <Exchange key={who} {...{ refuge, said, controls }} />
      )}
      {line === "shelf.has" && <OnShelf bag={refuge.bag} />}
      {said.choices.some((each) => each.startsWith("make:")) && (
        <p className="refuge-has">
          {TEXT.has} {countedOf(refuge.bag) || TEXT.nothing}
        </p>
      )}
      {refuge.wishes && said.choices.includes("sleep") && (
        <Undone {...{ refuge, friendAte }} />
      )}
      {(who === "door" || who === "station") && <Ready made={refuge.made} />}
      <Answers {...{ refuge, said, controls }} />
    </section>
  )
}

const Eaten = ({
  refuge: { ate, phase },
  friendAte,
  children,
}: NeedsProps & Readonly<{ children?: ReactNode }>) =>
  phase === "evening" && (
    <>
      <h3>{TEXT.eaten}</h3>
      <p className="eaten">
        {children}
        <span data-is-met={ate}>{TEXT.you}</span>
        {friendAte !== undefined && (
          <span data-is-met={friendAte}>{TEXT.friend}</span>
        )}
      </p>
    </>
  )

/** The one thing that each asks for, and how much they like the two. */
const Asked = ({
  refuge,
  friendAte,
  wishes,
}: NeedsProps & Readonly<{ wishes: Wishes }>) => (
  <aside className="refuge-needs paper-tag">
    <h2>{TEXT.day(refuge.day)}</h2>
    <ul>
      {PEOPLE.filter((who) => refuge.people[who].alive).map((who) => (
        <li key={who} className="asks">
          <Hearts many={wishes[who].hearts} />
          <span data-is-met={wishes[who].met === true}>
            {NAMES[who]}: {wishOf(who, wishes[who].wants)}
          </span>
        </li>
      ))}
    </ul>
    {refuge.phase === "evening" && (
      <ul className="eaten-too">
        <li data-is-met={refuge.ate}>{TEXT.ate(true, refuge.ate)}</li>
        {friendAte !== undefined && (
          <li data-is-met={friendAte}>{TEXT.ate(false, friendAte)}</li>
        )}
      </ul>
    )}
  </aside>
)

/** What everybody needs, on a page torn from the diner's pad. */
export const Needs = ({ refuge, friendAte }: NeedsProps) =>
  refuge.wishes ? (
    <Asked {...{ refuge, friendAte, wishes: refuge.wishes }} />
  ) : (
    <AllNeeds {...{ refuge, friendAte }} />
  )

const AllNeeds = ({ refuge, friendAte }: NeedsProps) => {
  const { people, dosed, warm, machine, day } = refuge
  const { needs } = TEXT
  const rows: readonly (readonly [text: string, isMet: boolean])[] = [
    ...(people.son.alive
      ? [
          [
            dosed ? needs.medicineKept : warm ? needs.warm : needs.medicine,
            Boolean(dosed),
          ] as const,
        ]
      : []),
    [machine === "dead" ? needs.air : needs.airKept, machine !== "dead"],
    [needs.food, false],
  ]
  return (
    <aside className="refuge-needs paper-tag">
      <h2>{TEXT.day(day)}</h2>
      <ul>
        {rows.map(([text, isMet]) => (
          <li key={text} data-is-met={isMet}>
            {text}
          </li>
        ))}
      </ul>
      <Eaten {...{ refuge, friendAte }}>
        {PEOPLE.filter((who) => people[who].alive).map((who) => (
          <span key={who} data-is-met={people[who].fed === true}>
            {NAMES[who]}
          </span>
        ))}
      </Eaten>
    </aside>
  )
}

/** The needle: how far in it is, and where it has to stop. */
const Needle = ({ held, misses }: NonNullable<Refuge["shot"]>) => {
  const share = (steps: number) => `${(steps / SHOT.lasts) * 100}%`
  return (
    <section className="refuge-needle" role="status">
      <p>{misses > 0 ? TEXT.shotMissed : TEXT.shot}</p>
      <div>
        <i
          className="right"
          style={{ left: share(SHOT.from), width: share(SHOT.to - SHOT.from) }}
        />
        <i
          className="in"
          style={{ width: share(Math.min(held, SHOT.lasts)) }}
        />
      </div>
    </section>
  )
}

type Shown = Readonly<{
  refuge: Refuge
  said: Said | null
  near: With | null
  isMet: boolean
}>

/** What is shown of the state, which stays the same thing while nothing of it changes. */
const createShown = (now: () => RefugeState) => {
  let last: Shown | null = null
  let text = ""
  return (): Shown => {
    const state = now()
    const { refuge, step } = state
    // Where they stand is drawn, and not written.
    const people = Object.fromEntries(
      PEOPLE.map((who) => [
        who,
        { ...refuge.people[who], x: 0, y: 0, faces: 0 },
      ]),
    ) as unknown as Refuge["people"]
    const next = {
      ...{ refuge: { ...refuge, people }, said: talkOf(refuge) },
      near: nearOf(state),
      isMet: refuge.phase === "evening" && step - refuge.since < MEETING.stays,
    }
    const nextText = JSON.stringify(next)
    if (last && nextText === text) return last
    text = nextText
    return (last = next)
  }
}

const ambulanceAt = ({ yard }: StreetPicture) => {
  const spot = mapOf(yard.map).spots.find(({ kind }) => kind === "ambulance")
  return spot
    ? { x: spot.x + spot.width / 2, y: spot.y + spot.height / 2 }
    : null
}

const Barks = ({
  pictures,
  refuge,
}: Readonly<{
  pictures: PicturesSeen<StreetPicture>
  refuge: Refuge
}>) => {
  const { bag, fell, people } = refuge
  const hasAny = THINGS.some((each) => bag[each] > 0)
  const barks = BARKS[fell ? "fell" : hasAny ? "something" : "nothing"]
  return PEOPLE.filter((who) => people[who].alive).map((who) => (
    <Over key={who} {...{ pictures, id: who }} up={who === "son" ? 1.2 : 1.85}>
      <p className="yard-line">{barks[who]}</p>
    </Over>
  ))
}

/** Where the ambulance is, for who was told to look for it. */
export const WayThere = ({
  pictures,
  now,
  watch,
}: Pick<RefugeShown, "pictures" | "now" | "watch">) => {
  const writtenRef = useRef<readonly Box[]>([])
  const getShown = useMemo(() => createShown(now), [now])
  const { refuge } = useSyncExternalStore(watch, getShown)
  if (refuge.phase !== "out" || !refuge.knowsWay || !refuge.people.son.alive)
    return null
  return (
    <EdgeMark
      {...{ pictures, writtenRef, kind: "bag", at: ambulanceAt }}
      label={TEXT.ambulance}
    />
  )
}

const OPENS: readonly string[] = ["Tab", "KeyB"]
/** Whether one looks at what one has, which the keys of the backpack open and close. */
const useOpened = (isFree: boolean) => {
  const [isOpen, setOpen] = useState(false)
  if (isOpen && !isFree) setOpen(false)
  useEffect(() => {
    if (!isFree) return
    const onKey = (event: KeyboardEvent) => {
      if (!OPENS.includes(event.code)) return
      event.preventDefault()
      if (!event.repeat) setOpen((was) => !was)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [isFree])
  return [isOpen, () => setOpen(true)] as const
}

export const RefugeOver = ({
  pictures,
  controls,
  now,
  watch,
  again,
  friendAte,
  isGuest,
}: RefugeShown) => {
  const getShown = useMemo(() => createShown(now), [now])
  const { refuge, said, near, isMet } = useSyncExternalStore(watch, getShown)
  const { phase, shot, day } = refuge
  const isHome = phase === "leaving" || phase === "evening"
  const isFree = isHome && !said && !shot
  const [isOpen, open] = useOpened(isFree)
  const next = isFree ? nextOf(refuge) : null
  const signs = next ? signsOf(now()) : []
  const isAt = signs.find(({ id }) => id === near)
  return (
    <>
      {isHome && <Needs {...{ refuge, friendAte }} />}
      {isFree && isOpen && <Belongings refuge={refuge} />}
      {isFree && !isOpen && (
        <button
          type="button"
          className="refuge-open"
          onMouseDown={(event) => event.preventDefault()}
          onClick={open}
        >
          <kbd>Tab</kbd> {TEXT.belongings}
        </button>
      )}
      {isMet && isFree && <Barks {...{ pictures, refuge }} />}
      {isFree && near && (
        <p className="town-prompt framed-sign" aria-live="polite">
          <kbd>E</kbd> {isAt ? SIGNS[isAt.id] : TEXT.prompt[near]}
        </p>
      )}
      {!refuge.wishes &&
        isFree &&
        !near &&
        phase === "leaving" &&
        day === 1 && <p className="refuge-begins">{TEXT.begins}</p>}
      {next && !isOpen && (
        <>
          <Signs {...{ pictures, near }} signs={signs} />
          <Guide next={next} isHelped={friendAte === undefined} />
        </>
      )}
      {said && <TalkWindow {...{ refuge, said, controls, friendAte }} />}
      {shot && <Needle {...shot} />}
      {phase === "morning" && (
        <Morning refuge={refuge} onWake={() => controls.choose("wake")} />
      )}
      {phase === "over" && <End {...{ refuge, again, isGuest }} />}
    </>
  )
}
