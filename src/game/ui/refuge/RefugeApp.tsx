import { useMemo, useRef, useSyncExternalStore } from "react"
import { Over } from "@/src/outside/combat/ui/yard/Over"
import type { StreetPicture } from "@/src/outside/town/render/yardView"
import type { LootId } from "@/src/outside/town/sim/place"
import { mapOf } from "@/src/outside/town/sim/theMap"
import type { Box } from "@/src/outside/town/ui/edge"
import { LOOT_PICTURES } from "@/src/outside/town/ui/lootPictures"
import { EdgeMark } from "@/src/outside/town/ui/StreetHud"
import {
  StreetYardHud,
  type StreetPlaying,
} from "@/src/outside/town/ui/StreetYardHud"
import type { PicturesSeen } from "@/src/shared/ui/pictures"
import { createWords } from "@/src/ui/words"
import type { RefugeControls } from "@/src/game/session/refuge/refugeControls"
import { MEETING, SHOT } from "@/src/game/sim/refuge/numbers"
import {
  PEOPLE,
  THINGS,
  type Refuge,
  type RefugeState,
  type Thing,
  type With,
} from "@/src/game/sim/refuge/state"
import { nearOf, talkOf, type Said } from "@/src/game/sim/refuge/talk"
import {
  answerOf,
  BARKS,
  endOf,
  lineOf,
  NAMES,
  reportOf,
  TEXT,
  thingOf,
} from "./words"
import "@/src/ui/ui.css"
import "./refuge.css"

export type RefugePlaying = Readonly<{
  yard: StreetPlaying
  controls: RefugeControls
  now: () => RefugeState
  watch: (listener: (state: RefugeState) => void) => () => void
  /** Begins the whole thing again. */
  again: () => void
}>

const PICTURE_OF: Readonly<Record<Thing, LootId>> = {
  ...{ food: "tins", bowl: "pots", medicine: "medicine", battery: "battery" },
  ...{ metal: "metal", fuel: "littleFuel", wood: "wood", treat: "book" },
}

/** What is said, and all that can be answered. */
const TalkWindow = ({
  said: { with: who, line, choices },
  controls,
}: Readonly<{ said: Said; controls: RefugeControls }>) => {
  const cursor = useSyncExternalStore(controls.watchCursor, controls.cursor)
  const name = who in NAMES ? NAMES[who as keyof typeof NAMES] : null
  return (
    <section className="refuge-talk" aria-label={name ?? TEXT.prompt[who]}>
      {name && <h2>{name}</h2>}
      <p key={line} className="says" aria-live="polite">
        {lineOf(line)}
      </p>
      <ol>
        {choices.map((choice, i) => (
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
    </section>
  )
}

/** What there is to give, in one's hands. */
const InHand = ({ bag }: Pick<Refuge, "bag">) => {
  const all = THINGS.filter((each) => bag[each] > 0)
  return (
    <ul className="refuge-bag" aria-label="What you have">
      {all.length === 0 && <li className="none">{TEXT.nothing}</li>}
      {all.map((each) => (
        <li key={each}>
          <img src={LOOT_PICTURES[PICTURE_OF[each]]} alt="" />
          <span>
            {thingOf(each)}
            {bag[each] > 1 && <b> ×{bag[each]}</b>}
          </span>
        </li>
      ))}
    </ul>
  )
}

/** What everybody needs, on a page torn from the diner's pad. */
const Needs = ({ refuge }: Readonly<{ refuge: Refuge }>) => {
  const { people, dosed, warm, machine, day, phase, ate } = refuge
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
      {phase === "evening" && (
        <>
          <h3>{TEXT.eaten}</h3>
          <p className="eaten">
            {PEOPLE.filter((who) => people[who].alive).map((who) => (
              <span key={who} data-is-met={people[who].fed === true}>
                {NAMES[who]}
              </span>
            ))}
            <span data-is-met={ate}>{TEXT.you}</span>
          </p>
        </>
      )}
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

const Morning = ({
  refuge,
  onWake,
}: Readonly<{ refuge: Refuge; onWake: () => void }>) => (
  <section className="refuge-black" role="dialog" aria-label={TEXT.morning}>
    <h1>{TEXT.morning}</h1>
    {refuge.report.map((each, i) => (
      <p key={each} style={{ animationDelay: `${0.6 + i * 0.9}s` }}>
        {reportOf(each)}
      </p>
    ))}
    <button type="button" onClick={onWake}>
      <kbd>E</kbd> {TEXT.wake}
    </button>
  </section>
)

const End = ({
  refuge,
  again,
}: Readonly<{ refuge: Refuge; again: () => void }>) => (
  <section className="refuge-black" role="dialog" aria-label={TEXT.end}>
    <h1>{TEXT.end}</h1>
    {PEOPLE.map((who, i) => (
      <p key={who} style={{ animationDelay: `${0.6 + i * 1.1}s` }}>
        {endOf(who, refuge.people[who], refuge)}
      </p>
    ))}
    <button type="button" onClick={again}>
      {TEXT.again}
    </button>
  </section>
)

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

export const RefugeApp = ({
  playing: { yard, controls, now, watch, again },
}: Readonly<{ playing: RefugePlaying }>) => {
  const words = useMemo(() => createWords("en"), [])
  const getShown = useMemo(() => createShown(now), [now])
  const { refuge, said, near, isMet } = useSyncExternalStore(watch, getShown)
  const writtenRef = useRef<readonly Box[]>([])
  const { phase, shot } = refuge
  const isOut = phase === "out"
  const isHome = phase === "leaving" || phase === "evening"
  const { pictures } = yard
  return (
    <div className={isOut ? "ui refuge" : "ui refuge at-home"} lang="en">
      <StreetYardHud locale="en" words={words} playing={yard} />
      <div className="yard-hud refuge-over">
        {isOut && refuge.knowsWay && refuge.people.son.alive && (
          <EdgeMark
            {...{ pictures, writtenRef, kind: "bag", at: ambulanceAt }}
            label={TEXT.ambulance}
          />
        )}
        {isHome && <Needs refuge={refuge} />}
        {isHome && phase === "evening" && <InHand bag={refuge.bag} />}
        {isMet && !said && !shot && <Barks {...{ pictures, refuge }} />}
        {isHome && near && !said && !shot && (
          <p className="town-prompt framed-sign" aria-live="polite">
            <kbd>E</kbd> {TEXT.prompt[near]}
          </p>
        )}
        {isHome &&
          !near &&
          !said &&
          phase === "leaving" &&
          refuge.day === 1 && <p className="refuge-begins">{TEXT.begins}</p>}
        {said && <TalkWindow {...{ said, controls }} />}
        {shot && <Needle {...shot} />}
        {phase === "morning" && (
          <Morning refuge={refuge} onWake={() => controls.choose("wake")} />
        )}
        {phase === "over" && <End {...{ refuge, again }} />}
      </div>
    </div>
  )
}
