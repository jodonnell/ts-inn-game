import { useEffect, useRef, type ReactNode } from "react"
import { PEOPLE, type PersonId, type Refuge } from "@/src/game/sim/refuge/state"
import { Hearts } from "./Hearts"
import { endOf, endText, gladOf, reportOf, TEXT } from "./words"

/* What is told on a black page: what became of the night, and of all of them at the end. */

/** Each comes so long after the one before, in seconds. */
const PACE = 0.4
const comes = (i: number) => ({
  style: { animationDelay: `${0.4 + i * PACE}s` },
})

const Page = ({
  title,
  children,
}: Readonly<{ title: string; children: ReactNode }>) => (
  <section className="refuge-black" role="dialog" aria-label={title}>
    <h1>{title}</h1>
    {children}
  </section>
)

/** What the night did with who is still there, or has just left. */
const NightOf = ({
  who,
  refuge: { report, wishes },
}: Readonly<{ who: PersonId; refuge: Refuge }>) => {
  const { hearts } = wishes[who]
  const tells = (what: string) => report.includes(`${who}.${what}`)
  if (tells("left"))
    return <span className="alone">{reportOf(`${who}.left`)}</span>
  const isSad = tells("sad")
  const line = tells("gives")
    ? reportOf(`${who}.gives`)
    : isSad
      ? reportOf(`${who}.sad`)
      : gladOf(who)
  return (
    <>
      <span className="likes">
        <Hearts many={hearts} />
        {isSad && <small>−1</small>}
      </span>
      <span>{line}</span>
    </>
  )
}

const Night = ({ refuge }: Readonly<{ refuge: Refuge }>) => {
  const { people, report, wishes } = refuge
  const stay = PEOPLE.filter((who) => people[who].alive)
  const told = PEOPLE.filter(
    (who) => people[who].alive || report.includes(`${who}.left`),
  )
  return (
    <>
      <ul className="refuge-told">
        {told.map((who, i) => (
          <li key={who} {...comes(i)}>
            <NightOf {...{ who, refuge }} />
          </li>
        ))}
      </ul>
      {report.includes("you.hungry") && (
        <p {...comes(told.length)}>{reportOf("you.hungry")}</p>
      )}
      {stay.some((who) => wishes[who].hearts === 1) && (
        <p className="warns" {...comes(told.length + 1)}>
          {TEXT.lastHeart}
        </p>
      )}
    </>
  )
}

export const Morning = ({
  refuge,
  onWake,
}: Readonly<{ refuge: Refuge; onWake: () => void }>) => (
  <Page title={TEXT.morning}>
    <Night refuge={refuge} />
    <button type="button" onClick={onWake}>
      <kbd>E</kbd> {TEXT.wake}
    </button>
  </Page>
)

/** So long nobody can have read it, in milliseconds. */
const READS = 1500
/** With E, but not with one that was meant for the page before. */
const useAgain = (again: (() => void) | null) => {
  const latest = useRef(again)
  useEffect(() => {
    latest.current = again
  })
  useEffect(() => {
    let isRead = false
    const timer = setTimeout(() => (isRead = true), READS)
    const onKey = ({ code, repeat }: KeyboardEvent) => {
      if (code === "KeyE" && !repeat && isRead) latest.current?.()
    }
    window.addEventListener("keydown", onKey)
    return () => {
      clearTimeout(timer)
      window.removeEventListener("keydown", onKey)
    }
  }, [])
}

const titleOf = ({ people }: Refuge) => {
  const isAlone = PEOPLE.every((who) => !people[who].alive)
  return isAlone ? TEXT.endAlone : TEXT.endOfTrips
}

export const End = ({
  refuge,
  again,
  isGuest = false,
  friend = "",
}: Readonly<{
  refuge: Refuge
  again: () => void
  /** The game runs in the friend's window, so only they can begin another. */
  isGuest?: boolean
  friend?: string
}>) => {
  const { wishes, people } = refuge
  useAgain(isGuest ? null : again)
  return (
    <Page title={titleOf(refuge)}>
      <p className="sums-up">{endText(refuge)}</p>
      <ul className="refuge-told">
        {PEOPLE.map((who, i) => (
          <li key={who} {...comes(i + 1)}>
            {people[who].alive && (
              <span className="likes">
                <Hearts many={wishes[who].hearts} />
              </span>
            )}
            <span className="alone">{endOf(who, refuge)}</span>
          </li>
        ))}
      </ul>
      {isGuest ? (
        <p className="waits">{TEXT.againBy(friend)}</p>
      ) : (
        <button type="button" onClick={again}>
          <kbd>E</kbd> {TEXT.again}
        </button>
      )}
    </Page>
  )
}
