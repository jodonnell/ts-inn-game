import { Howler } from "howler"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { GADGETS } from "@/src/game/sim/spotter/places"
import { HUNT } from "@/src/game/sim/spotter/numbers"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import { createSounds } from "@/src/game/ui/spotter/sounds"
import { beginOut } from "../../sim/spotter/out"

/* What of the sounds comes out of the speakers: all that is started, with a context that only takes notes. */

type Param = { value: number }
type Node = {
  kind: string
  to: Node[]
  from: Node[]
  gain: Param
  frequency: Param
  startedAt?: number
}
let all: Node[] = []
let master: Node
const time = { currentTime: 0 }

const paramOf = (value: number) => {
  const param = {
    value,
    set: (next: number) => {
      param.value = Math.max(param.value === 1 ? 0 : param.value, next)
      return param
    },
    setValueAtTime: (next: number) => param.set(next),
    linearRampToValueAtTime: (next: number) => param.set(next),
    exponentialRampToValueAtTime: (next: number) => param.set(next),
    // Where it goes to, and not the loudest that it was
    setTargetAtTime(next: number) {
      param.value = next
      return param
    },
  }
  return param
}
const nodeOf = (kind: string): Node => {
  const node = {
    ...{ kind, to: [] as Node[], from: [] as Node[] },
    ...{ gain: paramOf(1), frequency: paramOf(0), pan: paramOf(0) },
    ...{ Q: paramOf(1), playbackRate: paramOf(1) },
    connect(to: Node) {
      node.to.push(to)
      to.from.push(node)
      return to
    },
    disconnect: () => void (node.to = []),
    start: (at = time.currentTime) => void (node.startedAt = at),
    stop() {},
    startedAt: undefined as number | undefined,
  }
  all.push(node)
  return node
}
const context = {
  ...{ state: "running", sampleRate: 8000 },
  get currentTime() {
    return time.currentTime
  },
  createOscillator: () => nodeOf("tone"),
  createGain: () => nodeOf("gain"),
  createStereoPanner: () => nodeOf("pan"),
  createBiquadFilter: () => nodeOf("filter"),
  createBufferSource: () => nodeOf("noise"),
  createBuffer: (_: number, many: number) => ({
    getChannelData: () => new Float32Array(many),
  }),
}

const before = { ctx: Howler.ctx, masterGain: Howler.masterGain }
beforeEach(() => {
  time.currentTime = 100
  all = []
  master = nodeOf("master")
  Object.assign(Howler, { ctx: context, masterGain: master })
})
afterEach(() => void Object.assign(Howler, before))

/** How loud something is by the time that it comes out. */
const loudOf = (node: Node): number =>
  node === master
    ? 1
    : node.to.reduce(
        (sum, to) =>
          sum + (node.kind === "gain" ? node.gain.value : 1) * loudOf(to),
        0,
      )
const started = (kind: string) =>
  all.filter((each) => each.kind === kind && each.startedAt !== undefined)

const out = beginOut()
const ear = out.yard.fighters.p1
type Hunt = SpotterState["hunt"]
const having = (more: Partial<Hunt>, step = out.step): SpotterState => ({
  ...{ ...out, step },
  hunt: { ...out.hunt, ...more },
})
const near = (share: number) => ({
  slow: { x: ear.x + HUNT.slow.felt * share, y: ear.y },
})
const rings = (kind: string) => {
  const { id } = GADGETS.find((each) => each.kind === kind)!
  return { rang: { [id]: out.step } }
}

describe("the heart", () => {
  it("is heard from small speakers too", () => {
    createSounds().follow(having(near(0.5)), ear, true)
    // They play next to nothing below that.
    const heard = started("tone").filter((each) => each.frequency.value > 150)
    expect(heard).not.toEqual([])
    for (const each of heard) expect(loudOf(each)).toBeGreaterThan(0.08)
  })

  it("isn't drowned: while it beats, what the drone set off is turned down", () => {
    const alarm = () => Math.max(...started("tone").map((each) => loudOf(each)))
    const sounds = createSounds()
    sounds.follow(having(rings("alarm")), ear, false)
    const alone = alarm()
    all.length = 1
    const others = createSounds()
    others.follow(having({ ...rings("alarm"), ...near(0.1) }), ear, true)
    const tones = started("tone").filter(
      ({ frequency }) => frequency.value >= 640,
    )
    const under = Math.max(...tones.map((each) => loudOf(each)))
    expect(under).toBeGreaterThan(0)
    expect(under).toBeLessThan(alone * 0.6)
  })
})

describe("smoke", () => {
  const thrown = { smoke: { x: ear.x, y: ear.y, since: out.step } }

  it("hisses as it is thrown, and once", () => {
    const sounds = createSounds()
    sounds.follow(having({}), ear, true)
    expect(started("noise")).toHaveLength(0)
    sounds.follow(having(thrown), ear, true)
    expect(started("noise")).toHaveLength(1)
    expect(loudOf(started("noise")[0])).toBeGreaterThan(0.05)
    sounds.follow(having(thrown, out.step + 1), ear, true)
    expect(started("noise")).toHaveLength(1)
  })
})

describe("what boils over", () => {
  it("bubbles without a beat, as a rattle that repeats is a nuisance", () => {
    createSounds().follow(having(rings("stew")), ear, true)
    const starts = started("tone").map(({ startedAt }) => startedAt!)
    expect(starts.length).toBeGreaterThan(5)
    const gaps = starts.slice(1).map((at, i) => at - starts[i])
    // No four in a row come again.
    const rows = gaps.slice(3).map((_, i) =>
      gaps
        .slice(i, i + 4)
        .map((gap) => gap.toFixed(2))
        .join(" "),
    )
    expect(new Set(rows).size).toBe(rows.length)
  })
})

describe("the ground, as the town moves", () => {
  const moved = (state: SpotterState): SpotterState => ({
    ...state,
    yard: { ...state.yard, map: "twisted elsewhere" as typeof out.yard.map },
  })

  it("is heard from small speakers too", () => {
    const sounds = createSounds()
    sounds.follow(having({}), ear, true)
    expect(started("noise")).toHaveLength(0)
    sounds.follow(moved(having({})), ear, true)
    expect(started("noise")).toHaveLength(1)
  })
})
