import bucket from "@/assets/music/bucket.mp3"
import caprice from "@/assets/music/caprice.mp3"
import cellar from "@/assets/music/cellar.mp3"
import corridor from "@/assets/music/corridor.mp3"
import disturb from "@/assets/music/disturb.mp3"
import dustsheets from "@/assets/music/dustsheets.mp3"
import everybody from "@/assets/music/everybody.mp3"
import folly from "@/assets/music/folly.mp3"
import funeral from "@/assets/music/funeral.mp3"
import lake from "@/assets/music/lake.mp3"
import latecheckout from "@/assets/music/latecheckout.mp3"
import laundry from "@/assets/music/laundry.mp3"
import longwinter from "@/assets/music/longwinter.mp3"
import lullaby from "@/assets/music/lullaby.mp3"
import nocturne from "@/assets/music/nocturne.mp3"
import rainrecord from "@/assets/music/rainrecord.mp3"
import remember from "@/assets/music/remember.mp3"
import serenade from "@/assets/music/serenade.mp3"
import stairs from "@/assets/music/stairs.mp3"
import wayhome from "@/assets/music/wayhome.mp3"
import type { Playing, RecordName } from "@/src/session/records"
import { createLoader } from "./recordings"

/*
 * Plays the music of every day but the first: see src/session/records.ts for what, and when.
 */

const FILES: Readonly<Record<RecordName, string>> = {
  ...{
    bucket,
    caprice,
    cellar,
    corridor,
    disturb,
    dustsheets,
    everybody,
    folly,
    funeral,
    lake,
    latecheckout,
    laundry,
    longwinter,
    lullaby,
    nocturne,
    rainrecord,
    remember,
    serenade,
    stairs,
    wayhome,
  },
}
/** One at a time, and none is kept here: each is some 60 MB once it is decoded. */
const loadRecord = async (name: RecordName): Promise<AudioBuffer> =>
  (await createLoader({ record: FILES[name] })()).record

/** Under what guests say, and softer than the first day at its worst */
const LOUDNESS = 0.6

/** In seconds: it starts this long after it is told to, for nothing of it to be late. */
const LEAD = 0.05
/** How fast loudness changes, how fast it comes in midway, and how fast it is gone or hushed. */
const EASE = 0.06
const COMES_IN = 1
const GONE = 0.8
const HUSHED = 0.1
/** Two states agree on where the game is if they are no further apart than this. */
const AGREE = 0.1
/** Off by more than this, it goes on from the right place instead. */
const OFF = 0.5

export type Jukebox = Readonly<{
  /** What is played, or null for silence. Call it with every state. */
  follow: (playing: Playing | null) => void
  /** Silences it until it is told of again: for a game that stands still. */
  pause: () => void
  /** As a share of its usual loudness. */
  setVolume: (share: number) => void
  dispose: () => void
}>

type JukeboxOptions = Readonly<{
  context: AudioContext
  load?: (name: RecordName) => Promise<AudioBuffer>
}>

export const createJukebox = ({
  context,
  load = loadRecord,
}: JukeboxOptions): Jukebox => {
  const out = context.createGain()
  out.gain.value = LOUDNESS
  out.connect(context.destination)

  /** The piece that was asked for last, and its sound once that has loaded. */
  let record: { name: RecordName; sound: AudioBuffer | null } | null = null
  let going: Readonly<{
    source: AudioBufferSourceNode
    own: GainNode
    began: number
  }> | null = null
  /** When the piece began by the last state it was told of. */
  let expected: number | null = null

  const stop = (within = GONE) => {
    expected = null
    if (!going) return
    const { source, own } = going
    const now = context.currentTime
    own.gain.cancelScheduledValues(now)
    own.gain.setValueAtTime(own.gain.value, now)
    own.gain.linearRampToValueAtTime(0, now + within)
    source.stop(now + within)
    going = null
  }

  const fetchRecord = (name: RecordName) => {
    const asked = { name, sound: null as AudioBuffer | null }
    record = asked
    load(name).then(
      (sound) => (asked.sound = sound),
      () => {}, // The game does without.
    )
  }

  const play = (sound: AudioBuffer, began: number) => {
    const soon = context.currentTime + LEAD
    const source = context.createBufferSource()
    const own = context.createGain()
    source.buffer = sound
    source.connect(own).connect(out)
    if (began < soon) {
      own.gain.setValueAtTime(0, soon)
      own.gain.linearRampToValueAtTime(1, soon + COMES_IN)
    }
    source.start(Math.max(began, soon), Math.max(0, soon - began))
    source.onended = () => own.disconnect()
    going = { source, own, began }
  }

  const isHidden = () => document.visibilityState === "hidden"
  const onHide = () => {
    if (isHidden()) stop()
  }
  document.addEventListener("visibilitychange", onHide)

  return {
    follow(playing) {
      if (!playing || isHidden()) {
        stop()
        // Its sound is large, and the next piece is another one.
        if (!playing) record = null
        return
      }
      if (record?.name !== playing.name) {
        stop()
        fetchRecord(playing.name)
      }
      if (playing.isHushed) return stop(HUSHED)
      if (!record?.sound || context.state !== "running") return
      const began = context.currentTime - playing.since
      const before = expected
      expected = began
      // One state may be late, and a game that begins isn't going yet at its first.
      if (before === null || Math.abs(began - before) > AGREE) return
      if (going && Math.abs(began - going.began) <= OFF) return
      stop()
      expected = began
      play(record.sound, began)
    },
    pause: () => stop(),
    setVolume(share) {
      out.gain.cancelScheduledValues(context.currentTime)
      out.gain.setTargetAtTime(LOUDNESS * share, context.currentTime, EASE)
    },
    dispose() {
      document.removeEventListener("visibilitychange", onHide)
      stop()
      setTimeout(() => out.disconnect(), 1000 * GONE)
    },
  }
}
