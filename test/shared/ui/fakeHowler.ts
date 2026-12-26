/*
 * Stands in for the howler package, which needs a browser that plays sound:
 * vi.mock("howler", () => import("./fakeHowler"))
 */

type Options = {
  src: string[]
  volume?: number
  preload?: boolean
  loop?: boolean
  onload?: () => void
  /** Called when a fade has ended, or was broken off by another. */
  onfade?: (id: number) => void
  /** Parts of the file, by name: where each starts and how long it is, in ms. */
  sprite?: Record<string, [number, number]>
}

/** A sound as it was started, and as it was set straight after. */
type Played = {
  name: string
  sprite?: string
  rate: number
  volume: number
  /** From -1 on the left to 1 on the right, if it was set. */
  pan?: number
}

/** One sound file. A test says when it has loaded, if it ever does. */
export class Howl {
  static all: Howl[] = []
  static loadsAtOnce = true
  static lastId = 0
  /** The last one made for a file. */
  static of = (name: string) =>
    Howl.all.findLast(({ options }) => options.src[0].includes(name))!
  /** Every sound that started, in order, by the name of its file. */
  static started: string[] = []
  /** The same, with the part of the file, its rate and its loudness. */
  static played: Played[] = []

  isLoaded = false
  isUnloaded = false
  /** Those that haven't ended, by their ids, as a file can play over itself. */
  private readonly sounds = new Map<number, "playing" | "paused">()

  constructor(readonly options: Options) {
    Howl.all.push(this)
    if (Howl.loadsAtOnce && options.preload !== false) this.isLoaded = true
    Howler.setUp()
  }
  finishLoading() {
    this.isLoaded = true
    this.options.onload?.()
  }
  state = () =>
    this.isUnloaded ? "unloaded" : this.isLoaded ? "loaded" : "loading"
  /** What the last one is doing, or null if it has ended or never started. */
  get sound() {
    return [...this.sounds.values()].at(-1) ?? null
  }
  playing = (id?: number) =>
    id === undefined
      ? [...this.sounds.values()].includes("playing")
      : this.sounds.get(id) === "playing"
  /**
   * Without an id it goes on with a paused one, but only if that is the only
   * one. With the name of a part of the file, it starts that part.
   */
  play(spriteOrId?: string | number) {
    const id = typeof spriteOrId === "number" ? spriteOrId : undefined
    const sprite = typeof spriteOrId === "string" ? spriteOrId : undefined
    if (sprite !== undefined && !this.options.sprite?.[sprite]) {
      throw new Error(`No part ${sprite}`)
    }
    const paused = [...this.sounds].filter(([, state]) => state === "paused")
    const which =
      id ?? (!sprite && paused.length === 1 ? paused[0][0] : undefined)
    if (which !== undefined) {
      if (this.sounds.has(which)) this.sounds.set(which, "playing")
      return which
    }
    const name = /(\w+)\.\w+$/.exec(this.options.src[0])![1]
    Howl.started.push(name)
    const volume = this.options.volume ?? 1
    Howl.played.push({ name, sprite, rate: 1, volume })
    this.sounds.set((Howl.lastId += 1), "playing")
    this.playedAs.set(Howl.lastId, Howl.played.at(-1)!)
    return Howl.lastId
  }
  private readonly playedAs = new Map<number, Played>()
  rate(rate: number, id: number) {
    const played = this.playedAs.get(id)
    if (played) played.rate = rate
    return this
  }
  stereo(pan: number, id: number) {
    const played = this.playedAs.get(id)
    if (played) played.pan = pan
    return this
  }
  /** With only an id, it tells how loud that is: while it fades, as at first. */
  volume(id: number): number
  volume(volume: number, id: number): this
  volume(volumeOrId: number, id?: number) {
    if (id === undefined) return this.playedAs.get(volumeOrId)?.volume ?? 0
    const played = this.playedAs.get(id)
    if (played) played.volume = volumeOrId
    this.endFade(id)
    return this
  }
  private idsOf = (id?: number) =>
    id === undefined ? [...this.sounds.keys()] : [id]
  pause(id?: number) {
    for (const each of this.idsOf(id)) {
      if (!this.sounds.has(each)) continue
      this.sounds.set(each, "paused")
      // Its fade jumps to its end.
      const fade = this.fades.get(each)
      if (fade) this.volume(fade.to, each)
    }
  }
  stop(id?: number) {
    this.idsOf(id).forEach((each) => this.sounds.delete(each))
  }
  private readonly onFaded = new Map<number | undefined, () => void>()
  once(event: "fade", listener: () => void, id?: number) {
    if (event === "fade") this.onFaded.set(id, listener)
  }
  /** Those going on, by the ids of what fades. */
  private readonly fades = new Map<
    number,
    { to: number; timer: ReturnType<typeof setTimeout> }
  >()
  fade(from: number, to: number, ms: number, id: number) {
    this.volume(from, id)
    const end = () => void this.volume(to, id)
    this.fades.set(id, { to, timer: setTimeout(end, ms) })
  }
  /** Tells of it a moment later, as the real one does. */
  private endFade(id: number) {
    const fade = this.fades.get(id)
    if (!fade) return
    clearTimeout(fade.timer)
    this.fades.delete(id)
    const listener = this.onFaded.get(id)
    this.onFaded.delete(id)
    setTimeout(() => {
      listener?.()
      this.options.onfade?.(id)
    })
  }
  /** As when all of it has played to its end. */
  end() {
    this.sounds.clear()
  }
  unload() {
    this.sounds.clear()
    this.isUnloaded = true
  }
}

/** A browser's way to play sound, which it may block until a key is pressed. */
export class FakeContext {
  state = "suspended"
  private readonly waiting: (() => void)[] = []
  constructor(
    private isBlocked = false,
    readonly sampleRate = 44100,
  ) {}

  resume() {
    return new Promise<void>((resolve) => {
      this.waiting.push(resolve)
      if (!this.isBlocked) this.run()
    })
  }
  /** As when a key is pressed. */
  unblock() {
    this.isBlocked = false
    this.run()
  }
  private run() {
    this.state = "running"
    this.waiting.splice(0).forEach((resolve) => resolve())
  }
}

export const Howler = {
  ctx: null as FakeContext | null,
  hasRenewed: false,
  /**
   * The real one makes its context with the first sound, and then replaces it if
   * it doesn't run at 44100 Hz. What a press has allowed is lost with the old one.
   */
  setUp() {
    if (Howler.hasRenewed || !Howler.ctx) return
    Howler.hasRenewed = true
    const { sampleRate } = Howler.ctx
    if (sampleRate === 44100) return
    Howler.ctx = new FakeContext(true, sampleRate)
  },
}

export const resetHowler = () => {
  Howl.all = []
  Howl.started = []
  Howl.played = []
  Howl.loadsAtOnce = true
  Howler.ctx = new FakeContext()
  Howler.hasRenewed = false
}
