/*
 * Stands in for the browser's AudioContext, as far as the music needs one. Time goes by
 * only as a test says.
 */

class FakeParam {
  value = 1
  /** What it was last told to become, however slowly. */
  goal = 1
  /** What it was told to go to little by little, and from when on. */
  readonly told: { value: number; when: number }[] = []
  setTargetAtTime(value: number, when: number) {
    this.goal = value
    this.told.push({ value, when })
  }
  setValueAtTime(value: number) {
    this.goal = value
  }
  linearRampToValueAtTime(value: number) {
    this.goal = value
  }
  cancelScheduledValues() {}
}

class FakeNode {
  readonly outputs: FakeNode[] = []
  readonly gain = new FakeParam()
  readonly pan = new FakeParam()
  readonly frequency = new FakeParam()
  readonly Q = new FakeParam()
  readonly threshold = new FakeParam()
  readonly knee = new FakeParam()
  readonly ratio = new FakeParam()
  readonly attack = new FakeParam()
  readonly release = new FakeParam()
  type = ""
  normalize = true
  buffer: unknown = null
  isDisconnected = false
  connect<T extends FakeNode>(node: T): T {
    this.outputs.push(node)
    return node
  }
  disconnect() {
    this.isDisconnected = true
  }
}

/** A note that was put in line, and when it is stopped early, if it is. */
export class FakeSource extends FakeNode {
  when = Infinity
  /** From where in its file. */
  offset = 0
  stopsAt = Infinity
  onended: (() => void) | null = null
  constructor(private readonly context: FakeAudio) {
    super()
  }
  start(when: number, offset = 0) {
    this.when = when
    this.offset = offset
    this.context.started.push(this)
  }
  stop(when = this.context.currentTime) {
    this.stopsAt = when
  }
}

export class FakeAudio {
  currentTime = 0
  sampleRate = 1000
  state = "running"
  readonly started: FakeSource[] = []
  readonly destination = new FakeNode()
  createGain = () => new FakeNode()
  createStereoPanner = () => new FakeNode()
  createBiquadFilter = () => new FakeNode()
  createConvolver = () => new FakeNode()
  createDynamicsCompressor = () => new FakeNode()
  createBufferSource = () => new FakeSource(this)
  createBuffer = (channels: number, length: number) => {
    const sides = Array.from(
      { length: channels },
      () => new Float32Array(length),
    )
    return { getChannelData: (side: number) => sides[side] }
  }
}

/** All that a sound goes through before it is heard. */
export const wayOf = (node: FakeNode): readonly FakeNode[] => [
  ...new Set(node.outputs.flatMap((next) => [next, ...wayOf(next)])),
]

/** How loud something is by the time it is heard, by what all on its way is told. */
export const loudnessAt = (node: FakeNode, end: FakeNode): number =>
  node === end
    ? 1
    : node.outputs.reduce(
        (sum, next) => sum + node.gain.goal * loudnessAt(next, end),
        0,
      )
