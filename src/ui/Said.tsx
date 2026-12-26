import { useEffect, useMemo, useRef, useState } from "react"
import type { Frame } from "@/src/render/frame"
import { placeBetween } from "@/src/render/smoothing"
import { CONFIG } from "@/src/sim/config"
import { DIALOGUE } from "@/src/sim/dialogue"
import { worldOf } from "@/src/sim/wings"
import type { World } from "@/src/sim/world"
import { middleOf } from "@/src/shared/sim/places"
import {
  Floating,
  overDoor,
  overPerson,
  overPhone,
  overPlace,
} from "./Floating"
import { placeOf, type Person } from "./hud/places"
import type { SaidHud } from "./hud/saying"
import type { Pictures } from "./pictures"
import { useEachPicture } from "@/src/shared/ui/pictures"
import { lookHeard, sayingAt, typedAt } from "./saying"
import type { Sounds } from "./sounds"
import { blipHeard, noteHeard, pitchOf, tuneOf, type Tune } from "./voice"
import type { Words } from "./words"
import { heardAt } from "@/src/sim/hearing"

/** The step that is drawn, between the last two. */
const stepOf = ({ previous, current, alpha }: Frame) =>
  previous.step + (current.step - previous.step) * alpha

/** How far a sentence rises as it fades, in em. */
const RISE = 0.8

/**
 * How finely how much is heard is told apart for the words, of 1. Finer would
 * change their look, and draw it anew, on every picture while anyone walks.
 */
const HEARD_STEPS = 20

/** What is shown for words too far away to be made out. */
const DOTS = "· · ·"

/** Where someone is drawn, or nowhere if they aren't in the game. */
const drawnAt = ({ previous, current, alpha }: Frame, person: Person) => {
  const place = placeOf(current, person)
  return place && placeBetween(placeOf(previous, person), place, alpha)
}

/** The letters of a sentence, which bounce one after another. */
const bouncing = (sentence: string): HTMLElement[] =>
  [...sentence].map((each, turn) => {
    const letter = document.createElement("span")
    letter.className = "letter"
    letter.textContent = each
    letter.style.setProperty("--turn", String(turn))
    return letter
  })

type SaidProps = Readonly<{
  said: SaidHud
  world: World
  /** Who hears it: how much comes from how far they are. */
  playerId: string
  words: Words
  pictures: Pictures
  /** For their voice. */
  play?: Sounds["play"]
  /** For who stops in the middle of a song. */
  cut?: Sounds["cut"]
}>

/** What is said, a sentence at a time: a guest's line, or a player's answer. */
const sentencesOf = (said: SaidHud, words: Words) =>
  "line" in said
    ? words.sentences(said.line, said.about)
    : [words.choice(said.choice, said.other)]

/**
 * What a guest or a player says, over their head, or over the shut door that it is
 * heard through, or the phone that it comes out of: a sentence types out, and
 * rises and fades as the next comes. How far it is comes from the step it
 * began, so all see the same. Screen readers are told each sentence once,
 * whole. Their voice babbles as each types out, and only a little with reduced
 * motion. A tune that is hummed or sung is heard as such instead, and who stops
 * singing is silent at once. For the player who
 * looks, it is smaller, fainter and quieter the further they are from who says
 * it, down to only "· · ·", which screen readers aren't told.
 */
export const Said = ({
  said,
  world,
  playerId,
  words,
  pictures,
  play,
  cut,
}: SaidProps) => {
  const { by: speaker, since } = said
  const line = "line" in said ? said.line : undefined
  const sentences = sentencesOf(said, words)
  const lengths = sentences.map(({ length }) => length)
  const { kind, id } = speaker
  const { door, phone, at, isLoud } = said
  const by = useMemo(
    () =>
      door
        ? overDoor(door)
        : phone
          ? overPhone(phone)
          : at
            ? overPlace(at)
            : overPerson({ kind, id } as Person),
    [door, phone, at, kind, id],
  )
  const motion = useMemo(
    () => window.matchMedia?.("(prefers-reduced-motion: reduce)"),
    [],
  )
  const sayingIn = (frame: Frame) =>
    sayingAt(lengths, stepOf(frame) - since, CONFIG, motion?.matches ?? false)
  /** How it looks and sounds, as far as the player is from who says it. */
  const lookIn = (frame: Frame) => {
    const ears = drawnAt(frame, { kind: "player", id: playerId })
    const mouth = phone
      ? middleOf(phone)
      : (at ?? drawnAt(frame, speaker as Person))
    const heard = isLoud
      ? 1
      : ears && mouth
        ? heardAt(
            worldOf(world, frame.current),
            ...([frame.current.doors, ears, mouth, CONFIG, line] as const),
          )
        : 0
    // The voice costs nothing to change, and needs no steps.
    // Up, so that "· · ·" comes with a fifth left, not before.
    const look = lookHeard(Math.ceil(heard * HEARD_STEPS) / HEARD_STEPS)
    return { ...look, loudness: heard }
  }
  /**
   * The last sentence screen readers were told, or -1 for none: each once, as
   * it can be read. From the start as it is now, so that nothing else is read
   * out first.
   */
  const [told, setTold] = useState(() => {
    const latest = pictures.latest()
    if (!latest || lookIn(latest.frame).isDots) return -1
    return sayingIn(latest.frame).index
  })
  const pitch = pitchOf(speaker)
  /** How far the voice has gone: which sentence, and to which character. */
  const heard = useRef({ index: -1, typed: 0 })
  /** How many milliseconds of a tune have been hummed. */
  const hummed = useRef(-1)
  const typed = useRef<HTMLSpanElement>(null)
  const unsaid = useRef<HTMLSpanElement>(null)
  const going = useRef<HTMLParagraphElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const saying = useRef<HTMLParagraphElement>(null)
  const dots = useRef<HTMLParagraphElement>(null)
  /** What is written now, so that a picture that changes nothing writes nothing. */
  const written = useRef({
    ...{ index: -1, shown: -1, going: -1, look: "" },
    ...{ heard: "", isDots: false },
  })
  const isPanicked = line !== undefined && DIALOGUE[line].isPanicked === true
  const tune = line === undefined ? null : tuneOf(DIALOGUE[line])
  /** Who sings, if they do: only their song is cut off as they stop. */
  const singer = tune?.sound === "song" ? `${kind} ${id}` : undefined
  const hum = (tune: Tune, frame: Frame, loudness: number) => {
    const now = (1000 * (stepOf(frame) - since)) / CONFIG.stepsPerSecond
    const note = noteHeard(tune, hummed.current, now)
    hummed.current = Math.max(hummed.current, now)
    if (note !== null && loudness > 0)
      play?.(tune.sound, { pitch, loudness, syllable: note, by: singer })
  }
  useEffect(
    () => (singer ? () => cut?.("song", singer) : undefined),
    [singer, cut],
  )
  const babble = (frame: Frame, loudness: number, isStill: boolean) => {
    const voiced = typedAt(lengths, stepOf(frame) - since, CONFIG)
    const { index: wasVoiced, typed: wasTyped } = heard.current
    const from = voiced.index === wasVoiced ? wasTyped : 0
    const voicing = sentences[voiced.index] ?? ""
    // Once all of it has been heard, as the question stays, there is no more.
    if (from >= voicing.length || voiced.typed <= from) return
    const blip = blipHeard(voicing, from, voiced.typed, isStill)
    if (blip && loudness > 0)
      play?.("voice", { pitch, loudness, syllable: blip.syllable })
    heard.current = voiced
  }
  useEachPicture(pictures, ({ frame }) => {
    const isStill = motion?.matches ?? false
    const now = sayingIn(frame)
    const far = lookIn(frame)
    if (!far.isDots && now.index !== told) setTold(now.index)
    if (tune) hum(tune, frame, far.loudness)
    else babble(frame, far.loudness, isStill)
    const was = written.current
    const heardLook = `${far.scale} ${far.opacity} ${far.blur}`
    if (box.current && heardLook !== was.heard) {
      const { style } = box.current
      style.scale = far.scale === 1 ? "" : String(far.scale)
      style.opacity = far.opacity === 1 ? "" : String(far.opacity)
      style.filter = far.blur === 0 ? "" : `blur(${far.blur}px)`
    }
    if (far.isDots !== was.isDots || was.index === -1) {
      if (saying.current) saying.current.hidden = far.isDots
      if (dots.current) dots.current.hidden = !far.isDots
    }
    if (now.index !== was.index || now.shown !== was.shown) {
      const sentence = sentences[now.index] ?? ""
      if (isPanicked && !isStill && typed.current) {
        if (now.index !== was.index || !typed.current.childElementCount)
          typed.current.replaceChildren(...bouncing(sentence))
        typed.current
          .querySelectorAll(".letter")
          .forEach((letter, i) =>
            letter.classList.toggle("unsaid", i >= now.shown),
          )
      } else {
        if (typed.current)
          typed.current.textContent = sentence.slice(0, now.shown)
        if (unsaid.current)
          unsaid.current.textContent = sentence.slice(now.shown)
      }
    }
    const before = going.current
    const goingIndex = now.going?.index ?? -1
    const gone = now.going?.gone ?? 0
    const look = `${1 - gone} ${isStill ? "" : `0 ${-gone * RISE}em`}`
    if (before && (goingIndex !== was.going || far.isDots !== was.isDots)) {
      before.hidden = now.going === null || far.isDots
      if (now.going) before.textContent = sentences[now.going.index]
    }
    if (before && now.going && look !== was.look) {
      before.style.opacity = String(1 - gone)
      before.style.translate = isStill ? "" : `0 ${-gone * RISE}em`
    }
    written.current = {
      index: now.index,
      shown: now.shown,
      going: goingIndex,
      look,
      heard: heardLook,
      isDots: far.isDots,
    }
  })
  return (
    <>
      <Floating pictures={pictures} by={by} clearOfClock>
        <div ref={box} className="said" aria-hidden="true">
          <p ref={going} className="sentence going" hidden />
          <p ref={saying} className="sentence">
            <span
              ref={typed}
              className={isPanicked ? "typed bouncing" : "typed"}
            />
            <span ref={unsaid} className="unsaid" />
          </p>
          <p ref={dots} className="sentence" hidden>
            {DOTS}
          </p>
        </div>
      </Floating>
      <p className="aloud">{sentences[told] ?? ""}</p>
    </>
  )
}
