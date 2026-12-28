import { useMemo, useSyncExternalStore } from "react"
import type { WholeState } from "@/src/game/sim/state"
import { townWordsOf } from "@/src/outside/town/ui/townWords"
import type { Locale } from "@/src/shared/ui/locale"
import type { World } from "@/src/sim/world"
import { Floating, overPerson } from "@/src/ui/Floating"
import type { Pictures } from "@/src/ui/pictures"
import { eventsHudOf, type EventsHud, type Saying } from "./eventsHud"
import { EVENT_WORDS, type EventWords } from "./eventWords"

/** What is over the inn of what the day brought: what somebody says, and what E does there. */

const createShown = (world: World, pictures: Pictures, id: string) => {
  let last: EventsHud | null = null
  let text = ""
  return () => {
    const state: WholeState | undefined = pictures.latest()?.frame.current
    const next = state?.town?.events ? eventsHudOf(world, state, id) : null
    const nextText = JSON.stringify(next)
    if (nextText === text) return last
    text = nextText
    return (last = next)
  }
}

const textOf = (saying: Saying, words: EventWords): string => {
  const pick = (all: readonly string[], number: number) =>
    all[number % all.length]
  switch (saying.says) {
    case "knocks":
      return words.knocks
    case "counts":
      return words.counts(saying.number)
    case "names":
      return words.greets(pick(words.names, saying.number))
    case "isNamed":
      return pick(words.isNamed, saying.number)
  }
}

const Over = ({
  id,
  pictures,
  className,
  children,
}: Readonly<{
  id: string
  pictures: Pictures
  className: string
  children: React.ReactNode
}>) => {
  const over = useMemo(() => overPerson({ kind: "guest", id }), [id])
  return (
    <Floating pictures={pictures} by={over} clearOfClock>
      <div className={className}>{children}</div>
    </Floating>
  )
}

export const EventsOver = ({
  locale,
  world,
  playerId,
  pictures,
}: Readonly<{
  locale: Locale
  world: World
  playerId: string
  pictures: Pictures
}>) => {
  const getShown = useMemo(
    () => createShown(world, pictures, playerId),
    [world, pictures, playerId],
  )
  const hud = useSyncExternalStore(pictures.watch, getShown)
  if (!hud) return null
  const words = EVENT_WORDS[locale]
  const { talk, act, sayings, note } = hud
  const offer = talk?.isLast ? words.offers[talk.line] : undefined
  return (
    <>
      {talk && (
        <Over {...{ id: talk.who, pictures }} className="town-talk note">
          <p>{words.lines[talk.line][talk.page]}</p>
          <small>
            <kbd>E</kbd>{" "}
            <span>
              {offer?.yes ?? (talk.isLast ? words.does.end : words.does.goOn)}
            </span>
          </small>
          {offer && (
            <>
              <br />
              <small>{offer.no}</small>
            </>
          )}
        </Over>
      )}
      {sayings
        .filter(({ who }) => who !== talk?.who)
        .map((each) => (
          <Over
            key={each.who}
            {...{ id: each.who, pictures }}
            className="town-wants note"
          >
            {textOf(each, words)}
          </Over>
        ))}
      {!talk && act && act.does === "talk" && (
        <p className="town-prompt" aria-live="polite">
          <kbd>E</kbd> <span>{words.does.talk}</span>
        </p>
      )}
      {note && (
        <div className="event-note note" role="status">
          {words.notes[note.id](
            note.what && townWordsOf(locale).loot[note.what],
          )}
        </div>
      )}
    </>
  )
}
