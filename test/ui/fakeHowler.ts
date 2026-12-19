/*
 * Stands in for the howler package, which needs a browser that plays sound:
 * vi.mock("howler", () => import("./fakeHowler"))
 */

type Options = { src: string[]; volume?: number; onload?: () => void }

/** One sound file. A test says when it has loaded, if it ever does. */
export class Howl {
  static all: Howl[] = []
  static loadsAtOnce = true
  /** The last one made for a file. */
  static of = (name: string) =>
    Howl.all.findLast(({ options }) => options.src[0].includes(name))!
  /** Every sound that started, in order, by the name of its file. */
  static started: string[] = []

  isLoaded = false
  isUnloaded = false
  /** It is null when it has ended or never started. */
  sound: "playing" | "paused" | null = null

  constructor(readonly options: Options) {
    Howl.all.push(this)
    if (Howl.loadsAtOnce) this.isLoaded = true
  }
  finishLoading() {
    this.isLoaded = true
    this.options.onload?.()
  }
  state = () => (this.isLoaded ? "loaded" : "loading")
  playing = () => this.sound === "playing"
  play() {
    if (this.sound !== "paused") {
      Howl.started.push(/(\w+)\.\w+$/.exec(this.options.src[0])![1])
    }
    this.sound = "playing"
  }
  pause() {
    if (this.sound) this.sound = "paused"
  }
  stop() {
    this.sound = null
  }
  /** As when it has played to its end. */
  end() {
    this.sound = null
  }
  unload() {
    this.sound = null
    this.isUnloaded = true
  }
}

/** A browser's way to play sound, which it may block until a key is pressed. */
export class FakeContext {
  state = "suspended"
  private readonly waiting: (() => void)[] = []
  constructor(private isBlocked = false) {}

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

export const Howler: { ctx: FakeContext | null } = { ctx: null }

export const resetHowler = () => {
  Howl.all = []
  Howl.started = []
  Howl.loadsAtOnce = true
  Howler.ctx = new FakeContext()
}
