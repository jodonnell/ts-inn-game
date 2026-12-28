import { useEffect, useMemo, useState, useSyncExternalStore } from "react"
import { CAMERAS, type Camera } from "@/src/game/sim/spotter/cameras"
import { PHONES } from "@/src/game/sim/spotter/layouts"
import { HUNT } from "@/src/game/sim/spotter/numbers"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import {
  StreetYardHud,
  type StreetPlaying,
} from "@/src/outside/town/ui/StreetYardHud"
import { STEPS_PER_SECOND } from "@/src/shared/sim/pace"
import { createWords } from "@/src/ui/words"
import "@/src/ui/ui.css"
import "./spotter.css"

export type SpotterPlaying = Readonly<{
  yard: StreetPlaying
  now: () => SpotterState
  watch: (listener: (state: SpotterState) => void) => () => void
  /** What who watches does. It is missing for who walks. */
  desk?: Readonly<{
    look: (camera: Camera) => void
    ring: (id: string) => void
  }>
  again: () => void
}>

const Desk = ({
  desk,
  wait,
}: Readonly<{ desk: NonNullable<SpotterPlaying["desk"]>; wait: number }>) => {
  const [camera, setCamera] = useState(CAMERAS[0])
  const look = (next: Camera | undefined) => {
    if (!next) return
    setCamera(next)
    desk.look(next)
  }
  const hasPhone = PHONES.some((id) => id === camera.id)
  const ring = () => hasPhone && wait === 0 && desk.ring(camera.id)
  useEffect(() => {
    const onKey = ({ key, repeat }: KeyboardEvent) => {
      if (repeat) return
      if (key === " ") ring()
      else look(CAMERAS[Number(key) - 1])
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  })
  return (
    <div className="spotter-desk">
      <i className="lines" key={camera.id} />
      <h1>
        <b>● REC</b> {camera.name}
      </h1>
      <nav aria-label="Cameras">
        {CAMERAS.map((each, i) => (
          <button
            type="button"
            key={each.id}
            aria-pressed={each === camera}
            onClick={() => look(each)}
          >
            <kbd>{i + 1}</kbd> {each.name}
          </button>
        ))}
      </nav>
      {hasPhone && (
        <button
          type="button"
          className="ring"
          disabled={wait > 0}
          onClick={ring}
        >
          {wait > 0 ? `Line dead for ${wait} s` : "Ring the phone here (Space)"}
        </button>
      )}
    </div>
  )
}

type Shown = Readonly<{ phase: string; left: number; wait: number }>
const createShown = (now: () => SpotterState) => {
  let last: Shown | null = null
  return (): Shown => {
    const { hunt, step } = now()
    const { phase, loot, quietUntil } = hunt
    const wait = Math.ceil(Math.max(0, quietUntil - step) / STEPS_PER_SECOND)
    const next = { phase, left: loot.length, wait }
    const isSame =
      last?.phase === phase && last.left === next.left && last.wait === wait
    return (last = isSame && last ? last : next)
  }
}

export const SpotterApp = ({
  playing: { yard, now, watch, desk, again },
}: Readonly<{ playing: SpotterPlaying }>) => {
  const words = useMemo(() => createWords("en"), [])
  const getShown = useMemo(() => createShown(now), [now])
  const { phase, left, wait } = useSyncExternalStore(watch, getShown)
  return (
    <div className="ui spotter" lang="en">
      {desk ? (
        <Desk {...{ desk, wait }} />
      ) : (
        <StreetYardHud locale="en" words={words} playing={yard} />
      )}
      <p className="spotter-left" role="status">
        {left > 0
          ? `Suitcases: ${HUNT.loot - left} of ${HUNT.loot}`
          : desk
            ? "Get them home"
            : "Get home"}
      </p>
      {phase !== "out" && (
        <section className="spotter-end" role="dialog" aria-label="The end">
          <h1>{phase === "home" ? "Home." : "It got you."}</h1>
          <button type="button" onClick={again}>
            Again
          </button>
        </section>
      )}
    </div>
  )
}
