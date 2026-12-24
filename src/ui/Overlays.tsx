import { useRef, type ReactNode } from "react"
import type { Frame } from "@/src/render/frame"
import { workOn } from "@/src/sim/jobs"
import { atBite, Floating, overMark, overPerson, underJob } from "./Floating"
import type { Hud, StartedJob } from "./hud"
import { useEachPicture, type Pictures } from "./pictures"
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
      <Floating
        key={`${person.kind} ${person.id}`}
        pictures={pictures}
        by={atBite(person)}
        side="right"
      >
        <p className="chomp" aria-hidden="true">
          {words.chomp()}
        </p>
      </Floating>
    ))}
    {hud.banged && (
      <Floating pictures={pictures} by={underJob(hud.banged)} side="right">
        <p className="chomp" aria-hidden="true">
          {words.bang()}
        </p>
      </Floating>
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
      <Floating key={person.id} pictures={pictures} by={overPerson(person)}>
        <p className="away note">{words.away()}</p>
      </Floating>
    ))}
    {hud.asleep.map((person) => (
      <Floating key={person.id} pictures={pictures} by={overPerson(person)}>
        <p className="away note">{words.asleep()}</p>
      </Floating>
    ))}
  </>
)
