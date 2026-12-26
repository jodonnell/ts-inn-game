import { useRef, type ReactNode } from "react"
import type { Frame } from "@/src/render/frame"
import { workOn } from "@/src/sim/jobs"
import {
  atBite,
  Floating,
  overMark,
  overPerson,
  underJob,
  overPlace,
  type Anchor,
} from "./Floating"
import type { Hud, StartedJob } from "./hud"
import type { Person } from "./hud/places"
import type { Pictures } from "./pictures"
import { useEachPicture } from "@/src/shared/ui/pictures"
import type { Words } from "./words"

/** How much of a job is done in what is drawn, from 0 to 1. */
const shareDone = (
  { previous, current, alpha }: Frame,
  { id, workSteps }: StartedJob,
) => {
  const before = workOn(previous, id)
  return (before + (workOn(current, id) - before) * alpha) / workSteps
}

/** How far a job is: only a bar, as its words are for screen readers. */
const Progress = ({
  job,
  words,
  pictures,
}: Readonly<{ job: StartedJob; words: Words; pictures: Pictures }>) => {
  const bar = useRef<HTMLDivElement>(null)
  const fill = useRef<HTMLDivElement>(null)
  useEachPicture(pictures, ({ frame }) => {
    const share = shareDone(frame, job)
    if (fill.current) fill.current.style.transform = `scaleX(${share})`
    // In steps of a tenth, for a screen reader to keep up with.
    const tenths = String(Math.floor(share * 10) * 10)
    if (bar.current?.getAttribute("aria-valuenow") !== tenths) {
      bar.current?.setAttribute("aria-valuenow", tenths)
    }
  })
  return (
    <div
      ref={bar}
      className="progress"
      data-worked-on={job.isWorkedOn}
      role="progressbar"
      aria-label={job.isWorkedOn ? words.working(job.type) : words.unfinished()}
    >
      <div ref={fill} />
    </div>
  )
}

type OverProps = Readonly<{ pictures: Pictures; children: ReactNode }>

/** A word in large letters beside where it happens, which is heard as well. */
const Bang = ({ by, pictures, children }: OverProps & { by: Anchor }) => (
  <Floating pictures={pictures} by={by} side="right">
    <p className="chomp" aria-hidden="true">
      {children}
    </p>
  </Floating>
)

const NoteOver = ({
  person,
  pictures,
  children,
}: OverProps & { person: Person }) => (
  <Floating pictures={pictures} by={overPerson(person)}>
    <p className="away note">{children}</p>
  </Floating>
)

type OverlaysProps = Readonly<{
  hud: Hud
  words: Words
  pictures: Pictures
  /** What people say, which goes over the marks and the jobs, and under the rest. */
  children: ReactNode
}>

/** All that keeps by somebody or something in the game. */
export const Overlays = ({ hud, words, pictures, children }: OverlaysProps) => (
  <>
    {hud.marks.map((mark) => (
      <Floating
        key={`${mark.kind} ${mark.id}`}
        pictures={pictures}
        by={overMark(mark)}
      >
        <div className="mark" aria-hidden="true" />
      </Floating>
    ))}
    {hud.jobs.map((job) => (
      <Floating
        key={job.id}
        pictures={pictures}
        side="under"
        by={underJob(job)}
      >
        <Progress job={job} words={words} pictures={pictures} />
      </Floating>
    ))}
    {children}
    {hud.chomped.map((person) => (
      <Bang
        key={`${person.kind} ${person.id}`}
        by={atBite(person)}
        pictures={pictures}
      >
        {words.chomp()}
      </Bang>
    ))}
    {hud.banged && (
      <Bang by={underJob(hud.banged)} pictures={pictures}>
        {words.bang()}
      </Bang>
    )}
    {hud.woofs && (
      <Bang by={overPlace(hud.woofs)} pictures={pictures}>
        {words.woof()}
      </Bang>
    )}
    {hud.talking.map((person) => (
      <Floating
        key={`${person.kind} ${person.id}`}
        pictures={pictures}
        by={overPerson(person)}
      >
        <div className="talking note" role="img" aria-label={words.talking()}>
          <i />
          <i />
          <i />
        </div>
      </Floating>
    ))}
    {hud.away.map((person) => (
      <NoteOver key={person.id} {...{ person, pictures }}>
        {words.away()}
      </NoteOver>
    ))}
    {hud.asleep.map((person) => (
      <NoteOver key={person.id} {...{ person, pictures }}>
        {words.asleep()}
      </NoteOver>
    ))}
    {hud.onFloor.map((person) => (
      <NoteOver key={person.id} {...{ person, pictures }}>
        {words.asleepOnFloor()}
      </NoteOver>
    ))}
  </>
)
