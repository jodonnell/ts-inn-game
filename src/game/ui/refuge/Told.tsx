import { useEffect, useRef, type ReactNode } from "react"
import { PEOPLE, type PersonId, type Refuge } from "@/src/game/sim/refuge/state"
import type { Wishes } from "@/src/game/sim/refuge/wishes"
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
  refuge,
  wishes,
}: Readonly<{ who: PersonId; refuge: Refuge; wishes: Wishes }>) => {
  const { report } = refuge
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

const Night = ({
  refuge,
  wishes,
}: Readonly<{ refuge: Refuge; wishes: Wishes }>) => {
  const { people, report } = refuge
  const stay = PEOPLE.filter((who) => people[who].alive)
  const told = PEOPLE.filter(
    (who) => people[who].alive || report.includes(`${who}.left`),
  )
  return (
    <>
      <ul className="refuge-told">
        {told.map((who, i) => (
          <li key={who} {...comes(i)}>
            <NightOf {...{ who, refuge, wishes }} />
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
    {refuge.wishes ? (
      <Night {...{ refuge, wishes: refuge.wishes }} />
    ) : (
      refuge.report.map((each, i) => (
        <p key={each} style={{ animationDelay: `${0.6 + i * 0.9}s` }}>
          {reportOf(each)}
        </p>
      ))
    )}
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

const titleOf = ({ wishes, people }: Refuge) => {
  if (!wishes) return TEXT.end
  const isAlone = PEOPLE.every((who) => !people[who].alive)
  return isAlone ? TEXT.endAlone : TEXT.endOfTrips
}

export const End = ({
  refuge,
  again,
  isGuest = false,
}: Readonly<{
  refuge: Refuge
  again: () => void
  /** The game runs in the friend's window, so only they can begin another. */
  isGuest?: boolean
}>) => {
  const { wishes, people } = refuge
  useAgain(isGuest ? null : again)
  return (
    <Page title={titleOf(refuge)}>
      {wishes && <p className="sums-up">{endText(refuge, wishes)}</p>}
      <ul className="refuge-told">
        {PEOPLE.map((who, i) => (
          <li key={who} {...comes(i + 1)}>
            {wishes && people[who].alive && (
              <span className="likes">
                <Hearts many={wishes[who].hearts} />
              </span>
            )}
            <span className={wishes ? "alone" : "whole"}>
              {endOf(who, people[who], refuge)}
            </span>
          </li>
        ))}
      </ul>
      {isGuest ? (
        <p className="waits">{TEXT.friendAgain}</p>
      ) : (
        <button type="button" onClick={again}>
          <kbd>E</kbd> {TEXT.again}
        </button>
      )}
    </Page>
  )
}
