import { useEffect, useMemo, useState, useSyncExternalStore } from "react"
import { Over } from "@/src/outside/combat/ui/yard/Over"
import type { StreetPicture } from "@/src/outside/town/render/yardView"
import type { StreetPlaying } from "@/src/outside/town/ui/StreetYardHud"
import type { PicturesSeen } from "@/src/shared/ui/pictures"
import type { RefugeControls } from "@/src/game/session/refuge/refugeControls"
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
import { Bench } from "./Bench"
import { Belongings, Exchange, OnShelf, Ready } from "./Exchange"
import { nextOf, signsOf, stillFor } from "./guide"
import { Hearts } from "./Hearts"
import { Guide, Signs } from "./Signs"
import { End, Morning } from "./Told"
import {
  answerOf,
  BARKS,
  lineOf,
  NAMES,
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
  /** What they are called. */
  friend?: string
  /** Begins the whole thing again. */
  again: () => void
  /** Only the friend can do that. */
  isGuest?: boolean
}>

const Answers = ({
  said: { with: who, choices },
  controls,
}: Readonly<{ said: Said; controls: Answering }>) => {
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
              onMouseDown={(event) => event.preventDefault()}
              onMouseEnter={() => controls.pointAt(choice)}
              onClick={() => controls.choose(choice)}
            >
              <kbd>{i < 4 ? i + 1 : "·"}</kbd> {answerOf(who, choice)}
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

type NeedsProps = Readonly<{
  refuge: Refuge
  friendAte?: boolean
  friend?: string
}>

/** What can't be done any more once one lies down, for both of them. */
const Undone = ({ refuge, friendAte, friend = "" }: NeedsProps) => {
  const still = stillFor(refuge)
  return (
    <ul className="refuge-undone">
      {friendAte !== undefined && <li>{TEXT.forBoth(friend)}</li>}
      {still.length > 0 && <li className="warns">{stillText(still)}</li>}
      {friendAte === false && (
        <li className="warns">{TEXT.ate(false, friend)}.</li>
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
  friend,
}: NeedsProps & Readonly<{ said: Said; controls: Answering }>) => {
  const { with: who, line } = said
  useWayOut(said, controls.choose)
  if (who === "bench") return <Bench {...{ refuge, said, controls }} />
  const name = who in NAMES ? NAMES[who as keyof typeof NAMES] : null
  return (
    <section className="refuge-talk" aria-label={name ?? TEXT.prompt[who]}>
      {name && (
        <h2>
          {name}
          <Hearts many={refuge.wishes[who as PersonId].hearts} />
        </h2>
      )}
      <p key={line} className="says" aria-live="polite">
        {lineOf(line)}
      </p>
      {name && refuge.phase === "evening" && (
        <Exchange key={who} {...{ refuge, said, controls }} />
      )}
      {line === "shelf.has" && <OnShelf bag={refuge.bag} />}
      {said.choices.includes("sleep") && (
        <Undone {...{ refuge, friendAte, friend }} />
      )}
      {(who === "door" || who === "station") && <Ready made={refuge.made} />}
      <Answers {...{ said, controls }} />
    </section>
  )
}

/** The one thing that each asks for, and how much they like the two, on a page torn from the diner's pad. */
export const Needs = ({ refuge, friendAte, friend }: NeedsProps) => (
  <aside className="refuge-needs paper-tag">
    <h2>{TEXT.day(refuge.day)}</h2>
    <ul>
      {PEOPLE.filter((who) => refuge.people[who].alive).map((who) => (
        <li key={who} className="asks">
          <Hearts many={refuge.wishes[who].hearts} />
          <span data-is-met={refuge.wishes[who].met === true}>
            {NAMES[who]}: {wishOf(who, refuge.wishes[who].wants)}
          </span>
        </li>
      ))}
    </ul>
    {refuge.phase === "evening" && (
      <ul className="eaten-too">
        <li data-is-met={refuge.ate}>{TEXT.ate(refuge.ate)}</li>
        {friendAte !== undefined && (
          <li data-is-met={friendAte}>{TEXT.ate(friendAte, friend)}</li>
        )}
      </ul>
    )}
  </aside>
)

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
  friend,
  isGuest,
}: RefugeShown) => {
  const getShown = useMemo(() => createShown(now), [now])
  const { refuge, said, near, isMet } = useSyncExternalStore(watch, getShown)
  const { phase, shot } = refuge
  const isHome = phase === "leaving" || phase === "evening"
  const isFree = isHome && !said && !shot
  const [isOpen, open] = useOpened(isFree)
  const next = isFree ? nextOf(refuge) : null
  const signs = next ? signsOf(now()) : []
  const isAt = signs.find(({ id }) => id === near)
  return (
    <>
      {isHome && <Needs {...{ refuge, friendAte, friend }} />}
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
      {next && !isOpen && (
        <>
          <Signs {...{ pictures, near }} signs={signs} />
          <Guide next={next} isHelped={friendAte === undefined} />
        </>
      )}
      {said && (
        <TalkWindow {...{ refuge, said, controls, friendAte, friend }} />
      )}
      {shot && <Needle {...shot} />}
      {phase === "morning" && (
        <Morning refuge={refuge} onWake={() => controls.choose("wake")} />
      )}
      {phase === "over" && <End {...{ refuge, again, isGuest, friend }} />}
    </>
  )
}
