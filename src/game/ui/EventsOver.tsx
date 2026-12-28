import { useMemo, useSyncExternalStore } from "react"
import type { WholeState } from "@/src/game/sim/state"
import { townWordsOf } from "@/src/outside/town/ui/townWords"
import type { Locale } from "@/src/shared/ui/locale"
import type { World } from "@/src/sim/world"
import { Floating, overPerson } from "@/src/ui/Floating"
import type { Pictures } from "@/src/ui/pictures"
import { eventsHudOf, type EventsHud, type Saying } from "./eventsHud"
import { EVENT_WORDS, eventWordsOf, type EventWords } from "./eventWords"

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
    case "sentAway":
      return pick(words.sentAway, saying.number)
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

type Shown = Readonly<{
  locale: Locale
  world: World
  playerId: string
  pictures: Pictures
}>

const useHud = ({ world, playerId, pictures }: Shown) => {
  const getShown = useMemo(
    () => createShown(world, pictures, playerId),
    [world, pictures, playerId],
  )
  return useSyncExternalStore(pictures.watch, getShown)
}

/** What is on the slip of what the day brought. */
export const EventsOnSlip = (shown: Shown) => {
  const { missing, filter, fever, reminders = [] } = useHud(shown) ?? {}
  const { locale } = shown
  const words = EVENT_WORDS[locale]
  const { places } = townWordsOf(locale)
  const { room, place } = missing ?? {}
  return (
    <>
      {room && (
        <p className="lacks">
          {words.missing(room, (place && places[place]) || null)}
        </p>
      )}
      {reminders.map((each) => (
        <p key={each.id} className="lacks">
          {words.reminders[each.id](each.room)}
        </p>
      ))}
      {filter && <p className="lacks">{words.filter[filter.is]}</p>}
      {fever && (
        <p className="lacks">
          {!fever.isTold
            ? words.fever.coughs(fever.room)
            : `${
                fever.isHere
                  ? words.fever.isHere(fever.room)
                  : words.fever.needs(
                      fever.room,
                      (fever.place && places[fever.place]) || null,
                    )
              } ${words.fever.until(fever.until)}`}
        </p>
      )}
    </>
  )
}

export const EventsOver = (shown: Shown) => {
  const { locale, pictures } = shown
  const hud = useHud(shown)
  if (!hud) return null
  const state: WholeState | undefined = pictures.latest()?.frame.current
  const words = eventWordsOf(locale, state?.town?.map)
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
      {!talk && act && act.does !== "goOn" && (
        <p className="town-prompt" aria-live="polite">
          <kbd>E</kbd>{" "}
          <span>
            {act.does === "clean"
              ? words.does.clean(hud.filter?.clean ?? 0)
              : words.does[act.does]}
          </span>
        </p>
      )}
      {note && (
        <div className="event-note note" role="status">
          {words.notes[note.id](
            note.room ?? (note.what && townWordsOf(locale).loot[note.what]),
          )}
        </div>
      )}
    </>
  )
}
