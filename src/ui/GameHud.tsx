import { useLayoutEffect, useMemo, useRef, useSyncExternalStore } from "react"
import type { Frame } from "@/src/render/frame"
import type { Controls } from "@/src/session/controls"
import type { FriendNews } from "@/src/session/room"
import { workOn } from "@/src/sim/jobs"
import type { World } from "@/src/sim/world"
import { Conversation } from "./Conversation"
import {
  atBite,
  Floating,
  overManager,
  overMark,
  overPerson,
  underJob,
} from "./Floating"
import { GameMenu, useGameMenu, type GameMenuOptions } from "./GameMenu"
import { Evening } from "./Evening"
import { createHud, type Hud, type StartedJob } from "./hud"
import { News } from "./News"
import { Night } from "./Night"
import { useEachPicture, type Pictures } from "./pictures"
import { Plaque } from "./Plaque"
import { Said } from "./Said"
import type { Sounds } from "./sounds"
import { SkipScene } from "./SkipScene"
import { StaffTexts } from "./StaffTexts"
import { Title } from "./Title"
import type { Words } from "./words"

/** A game as one player sees and plays it. */
export type Playing = Readonly<{
  world: World
  playerId: string
  pictures: Pictures
  controls: Controls
  /** The other player's name, if they gave one. */
  friend?: string | null
  /** What became of them, for the host. */
  news?: FriendNews | null
  menu?: GameMenuOptions
  /** Plays a sound, such as a guest's voice. Without it, nothing is heard. */
  play?: Sounds["play"]
  /** Breaks one off. */
  cut?: Sounds["cut"]
}>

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

/** What E does here, which only screen readers tell: on screen it distracts. */
const Hint = ({
  hud: { tap, hold },
  words,
}: Readonly<{ hud: Hud; words: Words }>) => (
  <div className="hint" aria-live="polite">
    {tap && <p>{`E ${words.tap(tap)}`}</p>}
    {hold && <p>{`${words.hold()} E ${words.job(hold)}`}</p>}
  </div>
)

type GameHudProps = Readonly<{
  words: Words
  playing: Playing
  /** Whether the game has stopped, as nothing comes from the other player. */
  isLost?: boolean
  /** Called as the menu over the game opens and closes. */
  onMenu?: (isOpen: boolean) => void
}>

/** Everything over the game: the plaque, progress and conversations. */
export const GameHud = ({
  words,
  playing,
  isLost = false,
  onMenu,
}: GameHudProps) => {
  const { world, playerId, pictures, controls, friend, news, menu } = playing
  const getHud = useMemo(
    () => createHud(world, pictures, playerId),
    [world, pictures, playerId],
  )
  const overShout = useMemo(() => overManager(world), [world])
  const hud = useSyncExternalStore(pictures.watch, getHud)
  // The scene ends by itself, a conversation with its last line, and what comes at
  // the end of the day with Escape too.
  const isReading = Boolean(hud?.report ?? hud?.mortgage ?? hud?.shop)
  const looksOn = Boolean(hud?.ending)
  const canOpen = Boolean(
    menu && hud && !hud.scene && !hud.told && !isReading && !looksOn,
  )
  const { isOpen, open, close } = useGameMenu(menu, controls, canOpen)
  // With a friend the game goes on under the menu, and nobody is to miss this.
  useLayoutEffect(() => {
    if (looksOn) close()
  }, [looksOn, close])
  useLayoutEffect(() => {
    if (!isOpen) return
    onMenu?.(true)
    return () => onMenu?.(false)
  }, [isOpen, onMenu])
  if (!hud) return null
  const sayings = (
    <div className="sayings" aria-live="polite">
      {hud.saying.map((said) => (
        <Said
          // Its own for each line, so that each is said from its start.
          key={`${said.by.kind} ${said.by.id} ${"line" in said ? said.line : said.choice} ${said.since}`}
          said={said}
          world={playing.world}
          playerId={playing.playerId}
          words={words}
          pictures={pictures}
          play={playing.play}
          cut={playing.cut}
        />
      ))}
    </div>
  )
  if (hud.ending) {
    const { title } = hud.ending
    return (
      <div className="hud">
        <Night hud={hud} words={words} friend={friend ?? ""} />
        {sayings}
        {title !== null && <Title come={title} />}
      </div>
    )
  }
  const over = (
    <div className="hud" inert={isOpen || isReading}>
      <Night hud={hud} words={words} friend={friend ?? ""} />
      {hud.clock && !hud.inBed && (
        <Plaque
          clock={hud.clock}
          money={hud.money}
          isBellShaking={hud.isBellShaking}
          words={words}
        />
      )}
      {/* Under the report too, for the focus to go back to it. */}
      {(canOpen || isOpen || (menu && isReading)) && (
        <button
          type="button"
          className="open-menu"
          // So that a click never gives it focus.
          onMouseDown={(event) => event.preventDefault()}
          onClick={open}
        >
          {words.menu("menu")}
        </button>
      )}
      <News
        news={news ?? null}
        friend={friend ?? ""}
        checkingOut={hud.checkingOut}
        isNewAtDesk={hud.isNewAtDesk}
        checkedOut={hud.checkedOut}
        isLate={hud.isLate}
        words={words}
      />
      {hud.scene && (
        <SkipScene
          scene={hud.scene}
          words={words}
          friend={friend ?? ""}
          onSkip={controls.skip}
        />
      )}
      <div className="shouts" aria-live="polite">
        {hud.shout && (
          <Floating pictures={pictures} by={overShout}>
            <p className="shout note">{words.shout()}</p>
          </Floating>
        )}
      </div>
      <StaffTexts texts={hud.texts} words={words} />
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
      {sayings}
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
      <Hint hud={hud} words={words} />
      <div aria-live="polite">
        {hud.told && hud.told.choices.length > 0 && (
          // Its own for each line, so no button keeps focus for the next one.
          <Conversation
            key={hud.told.line}
            told={hud.told}
            words={words}
            controls={controls}
            playerId={playerId}
            pictures={pictures}
          />
        )}
      </div>
    </div>
  )
  return (
    <>
      {over}
      {isReading && !isOpen && (
        <Evening hud={hud} words={words} controls={controls} />
      )}
      {menu && isOpen && (
        <GameMenu
          words={words}
          controls={controls}
          menu={menu}
          isLost={isLost}
          onClose={close}
        />
      )}
    </>
  )
}
