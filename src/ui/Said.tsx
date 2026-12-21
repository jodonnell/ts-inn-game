import { useMemo, useRef, useState } from "react"
import type { Frame } from "@/src/render/frame"
import { CONFIG } from "@/src/sim/config"
import { Floating, overPerson } from "./Floating"
import type { SaidHud } from "./hud"
import { useEachPicture, type Pictures } from "./pictures"
import { sayingAt, typedAt } from "./saying"
import type { Sounds } from "./sounds"
import { blipHeard, pitchOf } from "./voice"
import type { Words } from "./words"

/** The step that is drawn, between the last two. */
const stepOf = ({ previous, current, alpha }: Frame) =>
  previous.step + (current.step - previous.step) * alpha

/** How far a sentence rises as it fades, in em. */
const RISE = 0.8

type SaidProps = Readonly<{
  said: SaidHud
  words: Words
  pictures: Pictures
  /** For their voice. */
  play?: Sounds["play"]
}>

/**
 * What a guest says, over their head: a sentence types out, and rises and fades
 * as the next comes. How far it is comes from the step the line began, so all
 * see the same. Screen readers are told each sentence once, whole. Their voice
 * babbles as each types out, and only a little with reduced motion.
 */
export const Said = ({
  said: { guest, line, since, about },
  words,
  pictures,
  play,
}: SaidProps) => {
  const sentences = words.sentences(line, about)
  const lengths = sentences.map(({ length }) => length)
  const by = useMemo(() => overPerson({ kind: "guest", id: guest }), [guest])
  const motion = useMemo(
    () => window.matchMedia?.("(prefers-reduced-motion: reduce)"),
    [],
  )
  const sayingIn = (frame: Frame) =>
    sayingAt(lengths, stepOf(frame) - since, CONFIG, motion?.matches ?? false)
  // From the start as it is now, so that nothing else is read out first.
  const [index, setIndex] = useState(() => {
    const latest = pictures.latest()
    return latest ? sayingIn(latest.frame).index : 0
  })
  const pitch = pitchOf({ kind: "guest", id: guest })
  /** How far the voice has gone: which sentence, and to which character. */
  const heard = useRef({ index: -1, typed: 0 })
  const typed = useRef<HTMLSpanElement>(null)
  const unsaid = useRef<HTMLSpanElement>(null)
  const going = useRef<HTMLParagraphElement>(null)
  /** What is written now, so that a picture that changes nothing writes nothing. */
  const written = useRef({ index: -1, shown: -1, going: -1, look: "" })
  useEachPicture(pictures, ({ frame }) => {
    const isStill = motion?.matches ?? false
    const now = sayingIn(frame)
    if (now.index !== index) setIndex(now.index)
    const voiced = typedAt(lengths, stepOf(frame) - since, CONFIG)
    const { index: wasVoiced, typed: wasTyped } = heard.current
    const from = voiced.index === wasVoiced ? wasTyped : 0
    const voicing = sentences[voiced.index] ?? ""
    // Once all of it has been heard, as the question stays, there is no more.
    if (from < voicing.length && voiced.typed > from) {
      const blip = blipHeard(voicing, from, voiced.typed, isStill)
      if (blip) play?.("voice", { pitch, loudness: 1, syllable: blip.syllable })
      heard.current = voiced
    }
    const was = written.current
    if (now.index !== was.index || now.shown !== was.shown) {
      const sentence = sentences[now.index] ?? ""
      if (typed.current)
        typed.current.textContent = sentence.slice(0, now.shown)
      if (unsaid.current) unsaid.current.textContent = sentence.slice(now.shown)
    }
    const before = going.current
    const goingIndex = now.going?.index ?? -1
    const gone = now.going?.gone ?? 0
    const look = `${1 - gone} ${isStill ? "" : `0 ${-gone * RISE}em`}`
    if (before && goingIndex !== was.going) {
      before.hidden = now.going === null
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
    }
  })
  return (
    <>
      <Floating pictures={pictures} by={by}>
        <div className="said" aria-hidden="true">
          <p ref={going} className="sentence going" hidden />
          <p className="sentence">
            <span ref={typed} className="typed" />
            <span ref={unsaid} className="unsaid" />
          </p>
        </div>
      </Floating>
      <p className="aloud">{sentences[index]}</p>
    </>
  )
}
