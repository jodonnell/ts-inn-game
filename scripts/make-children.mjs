/*
 * Makes a busload of children who burst in, out of 25 single voices and their feet:
 *
 *   node scripts/make-children.mjs
 *
 * It writes two files, the same every time:
 *
 * - assets/sfx/children-burst.wav, 3.6 s: they are heard through the door until it opens
 *   at 0.15, and then all shriek at once. From 1.6 on it fades into what comes next:
 *   start the other at 1.6, and let it come up over about 1.5 s.
 * - assets/sfx/children.wav, 8 s, which plays over and over, as its end goes on into its
 *   start: they laugh, shout, squeal, tease each other and run about.
 *
 * Nobody says a word that is one: only syllables, as in the babble of the grown-ups.
 */
import { createResonance, lineOf, speak } from "./throat.mjs"
import { ended, loudest, pressed, roomOf, struck } from "./things.mjs"
import {
  createLowPass,
  createNoise,
  RATE,
  smooth,
  swell,
  write,
} from "./wav.mjs"

const LOOP = 8
const BURST = 3.6
const PEAK = 0.85

// Of the first 16 seeds, the one whose loop stays most evenly loud
const noise = createNoise(7)
const chance = () => (noise() + 1) / 2
const between = (low, high) => low + (high - low) * chance()
const oneOf = (list) => list[Math.floor(chance() * list.length * 0.99999)]

/** The formants of a child of about seven: its mouth and throat are short. */
const VOWELS = {
  a: [1020, 1560, 3300],
  A: [980, 2250, 3400],
  e: [690, 2520, 3500],
  i: [400, 3150, 3750],
  o: [660, 1080, 3200],
  u: [450, 1250, 3100],
  U: [790, 1620, 3300],
  // What a mouth does before a vowel, for "n", "w" and "y"
  n: [300, 1500, 2700],
  w: [380, 820, 2700],
  y: [360, 2900, 3500],
}
const WIDTHS = [130, 170, 240, 330, 450]
const SIZES = [1, 0.9, 0.62, 0.4, 0.22]
/** "n" goes through the nose, which swallows most. */
const NASAL = [1, 0.12, 0.1, 0.06, 0.03]

/** Everybody: how high the voice is, how small the mouth, and how far off they are. */
const CHILDREN = Array.from({ length: 25 }, (_, i) => ({
  hertz: 285 * 1.62 ** ((i * 0.618) % 1),
  small: 0.94 + 0.24 * ((i * 0.414) % 1),
  near: 0.2 + 0.8 * ((i * 0.732) % 1) ** 1.6,
}))

/**
 * Says syllables one after another. Each: how its mouth starts ("h", "n", "w", "y",
 * "t" or nothing), its vowel, how many seconds it takes, how many times the child's
 * pitch it goes from and to, and how loud it is.
 */
const say = (child, syllables, { tilt, rough, breathy = 0.05, slur = 0.6 }) => {
  const mouths = []
  const [pitches, louds, breaths] = [[], [[0, 0]], [[0, 0]]]
  let now = 0
  const mouthOf = (name) => {
    const [first, second, third] = VOWELS[name]
    const sizes = name === "n" ? NASAL : SIZES
    return [first, second, third, 4400, 5600].map((hertz, k) => [
      hertz * child.small,
      WIDTHS[k],
      sizes[k],
    ])
  }
  for (const [onset, vowel, long, from, to, loud] of syllables) {
    const starts = {
      h: 0.045,
      n: 0.05,
      w: 0.045,
      y: 0.045,
      t: 0.05,
      "": 0.012,
    }[onset]
    const open = now + starts
    const end = open + long
    if (onset === "n" || onset === "w" || onset === "y") {
      mouths.push(
        [now + 0.3 * starts, mouthOf(onset)],
        [open + 0.03, mouthOf(vowel)],
      )
      louds.push([now + 0.3 * starts, 0.4 * loud], [open + 0.02, loud])
      breaths.push([open, breathy * loud])
    } else if (onset === "h") {
      mouths.push([now, mouthOf(vowel)])
      louds.push([now + 0.7 * starts, 0.03 * loud], [open + 0.02, loud])
      breaths.push(
        [now + 0.4 * starts, 0.17 * loud],
        [open + 0.03, breathy * loud],
      )
    } else if (onset === "t") {
      mouths.push([now, mouthOf("e")], [open + 0.03, mouthOf(vowel)])
      louds.push([now + 0.012, 0], [open - 0.004, 0], [open + 0.014, loud])
      breaths.push(
        ...[
          [now + 0.01, 0],
          [open - 0.018, 0],
          [open - 0.013, 0.35 * loud],
        ],
        [open + 0.012, breathy * loud],
      )
    } else {
      mouths.push([now, mouthOf(vowel)])
      louds.push([open + 0.015, loud])
      breaths.push([open, breathy * loud])
    }
    mouths.push([end - 0.02, mouthOf(vowel)])
    louds.push(
      [open + 0.6 * long, 0.85 * loud],
      [end, (onset === "h" ? 0.1 : slur) * loud * 0.6],
    )
    breaths.push([end, 1.4 * breathy * loud])
    // A voice bows up a little in the middle of each syllable.
    pitches.push(
      [open, from],
      [open + 0.4 * long, 1.04 * Math.max(from, to)],
      [end, to],
    )
    now = end
  }
  const seconds = now + 0.07
  louds.push([seconds - 0.005, 0])
  breaths.push([seconds - 0.005, 0])
  const [pitchAt, loudAt, breathAt] = [pitches, louds, breaths].map(lineOf)
  const mouthAt = (time) => {
    const next = mouths.findIndex(([at]) => at > time)
    if (next === 0) return mouths[0][1]
    if (next === -1) return mouths.at(-1)[1]
    const [[from, one], [to, other]] = [mouths[next - 1], mouths[next]]
    const turn = smooth((time - from) / Math.max(0.001, to - from))
    return one.map((formant, k) =>
      formant.map((each, j) => each + (other[k][j] - each) * turn),
    )
  }
  const [speed, late] = [between(5, 6.5), between(0, 6)]
  return speak({
    seconds,
    tilt,
    seed: Math.floor(1e6 * chance()),
    pitch: (time) =>
      child.hertz *
      pitchAt(time) *
      (1 + 0.012 * Math.sin(2 * Math.PI * speed * time + late)),
    mouth: (time) => {
      // Whoever shouts higher than their mouth is tuned opens it further.
      const lowest = 1.02 * child.hertz * pitchAt(time)
      return mouthAt(time).map(([hertz, ...rest], k) => [
        k === 0 ? Math.max(hertz, Math.min(lowest, 1500)) : hertz,
        ...rest,
      ])
    },
    loud: loudAt,
    breath: breathAt,
    rough: () => rough,
  })
}

/** "Ha-ha-ha": quick breaths that sink and get softer, and at times a gasp after it */
const laugh = (child) => {
  const [count, high, vowel] = [
    Math.round(between(4, 9)),
    between(1.25, 1.8),
    oneOf("aaAUe"),
  ]
  return say(
    child,
    Array.from({ length: count }, (_, i) => {
      const left = 1 - i / count
      const height = high * (0.72 + 0.32 * left ** 0.8) * between(0.96, 1.04)
      return [
        "h",
        vowel,
        between(0.075, 0.1) + (i === 0 ? 0.05 : 0),
        height,
        0.86 * height,
        0.35 + 0.65 * left,
      ]
    }),
    { tilt: 0.85, rough: 0.12, breathy: 0.14 },
  )
}
/** "Hihihi": higher, quicker and softer */
const giggle = (child) => {
  const [count, high] = [Math.round(between(5, 10)), between(1.7, 2.3)]
  return say(
    child,
    Array.from({ length: count }, (_, i) => {
      const height = high * (1 - 0.03 * i) * between(0.94, 1.06)
      return [
        "h",
        oneOf("iie"),
        between(0.05, 0.07),
        height,
        0.92 * height,
        between(0.6, 1) * (1 - 0.05 * i),
      ]
    }),
    { tilt: 1.05, rough: 0.05, breathy: 0.2 },
  )
}
/** A squeal: up over 1 kHz, held there while it shakes, and down */
const squeal = (child) => {
  const top = between(1050, 1900) / child.hertz
  const long = between(0.22, 0.6)
  return say(
    child,
    [
      ["", oneOf("iAe"), 0.1, 0.55 * top, 0.92 * top, 0.7],
      ["", oneOf("iA"), long, 0.95 * top, between(0.85, 1.12) * top, 1],
      ["", "e", between(0.08, 0.2), 0.95 * top, 0.55 * top, 0.7],
    ],
    { tilt: 0.9, rough: between(0.1, 0.4), slur: 1.6 },
  )
}
/** Calls over all the others: two or three syllables, the first of them the highest */
const shout = (child) => {
  const high = between(1.35, 1.85)
  const ways = [
    [
      ["n", "a", 0.16, high, 1.05 * high, 1],
      ["n", "i", 0.32, 0.86 * high, 0.8 * high, 0.9],
    ],
    [["h", "e", 0.3, 0.9 * high, 1.15 * high, 1]],
    [
      ["w", "a", 0.14, 0.95 * high, 1.1 * high, 0.9],
      ["t", "U", 0.1, 1.1 * high, high, 0.9],
      ["y", "o", 0.34, 1.12 * high, 0.75 * high, 1],
    ],
    [
      ["n", "o", 0.17, 1.1 * high, 0.95 * high, 1],
      ["n", "o", 0.17, 1.12 * high, 0.95 * high, 1],
      ["n", "o", 0.36, 1.15 * high, 0.7 * high, 1],
    ],
    [
      ["t", "A", 0.12, high, high, 1],
      ["", "i", 0.3, 1.1 * high, 0.85 * high, 0.9],
    ],
  ]
  return say(child, oneOf(ways), {
    tilt: 0.6,
    rough: between(0.08, 0.3),
    slur: 1.1,
  })
}
/** "Wheee" and "yaaay" */
const cheer = (child) => {
  const [high, long] = [between(1.7, 2.6), between(0.5, 0.95)]
  const [onset, vowel, after] = oneOf([
    ["w", "i", "i"],
    ["y", "A", "e"],
    ["y", "e", "i"],
  ])
  return say(
    child,
    [
      [onset, vowel, 0.4 * long, 0.75 * high, high, 0.9],
      ["", after, 0.6 * long, 1.03 * high, 0.72 * high, 1],
    ],
    { tilt: 0.65, rough: between(0.08, 0.25), slur: 1.6 },
  )
}
/** Tells somebody all about it, quickly */
const chatter = (child) =>
  say(
    child,
    Array.from({ length: Math.round(between(4, 9)) }, () => {
      const height = between(0.95, 1.35)
      return [
        oneOf(["n", "w", "y", "t", "t", "h", ""]),
        oneOf("aAeioU"),
        between(0.06, 0.15),
        height,
        height * between(0.85, 1.12),
        between(0.6, 1),
      ]
    }),
    { tilt: 0.9, rough: 0.08 },
  )
/** What children sing at each other everywhere: so so mi la so mi */
const tease = (child) => {
  const mi = 1.25
  const [so, la] = [mi * 2 ** (3 / 12), mi * 2 ** (5 / 12)]
  return say(
    child,
    [
      ...[
        ["n", "A", 0.17, so, so, 1],
        ["n", "A", 0.17, so, so, 0.85],
      ],
      ...[
        ["n", "A", 0.24, mi, mi, 0.95],
        ["n", "A", 0.12, la, la, 1],
      ],
      ...[
        ["n", "A", 0.17, so, so, 0.95],
        ["n", "A", 0.36, mi, 0.97 * mi, 1],
      ],
    ],
    { tilt: 0.7, rough: 0.06, slur: 1.4 },
  )
}

/** Boards that bend under running feet, and the slap of a shoe */
const BOARDS = [
  [92, 0.03, 0.9],
  [138, 0.026, 1],
  [197, 0.02, 0.8],
  [288, 0.014, 0.6],
  [463, 0.009, 0.45],
  [780, 0.006, 0.3],
]
const stepOf = (seed) => {
  const rub = createNoise(seed)
  const [one, under] = [createLowPass(), createLowPass()]
  const step = struck(BOARDS, 0.0025, seed + 1)
  return step.map((each, i) => {
    const sole = one(rub(), 2600)
    return (
      0.35 * each +
      1.3 * (sole - under(sole, 400)) * swell(i / RATE, 0, 0.002, 0.012)
    )
  })
}

/** A place where sounds are put: `round` is where what goes over its end starts again. */
const createPlace = (seconds, round) => {
  const length = Math.round(seconds * RATE)
  const [dry, wet] = [new Float64Array(length), new Float64Array(length)]
  return {
    dry,
    wet,
    /** Someone near is loud and clear; someone far is dull, and mostly heard by the room. */
    put: (at, sound, size, near) => {
      const start = Math.round((at < 0 ? at + seconds : at) * RATE)
      const [one, two] = [createLowPass(), createLowPass()]
      const hertz = 2200 + 7000 * near
      for (let i = 0; i < sound.length; i += 1) {
        if (!round && start + i >= length) break
        const heard = size * two(one(sound[i], hertz), 1.5 * hertz)
        dry[(start + i) % length] += heard * (0.12 + 0.88 * near ** 1.3)
        wet[(start + i) % length] += heard * 0.45
      }
    },
  }
}

/** How often they do what, how loud it is, and how long they catch their breath after it */
const DOINGS = [
  [laugh, 0.24, 0.8, 0.5],
  [giggle, 0.13, 0.5, 0.5],
  [squeal, 0.12, 0.75, 1.3],
  [shout, 0.24, 1, 0.7],
  [cheer, 0.09, 0.85, 1],
  [chatter, 0.18, 0.6, 0.3],
]
const nextDoing = () => {
  let left = chance()
  return DOINGS.find(([, often]) => (left -= often) <= 0) ?? DOINGS[0]
}
/** A sound as loud as another by how it is heard, not by its highest peak */
const evened = (sound) => {
  const power = sound.reduce((sum, each) => sum + each * each, 0) / sound.length
  return sound.map((each) => (0.12 * each) / Math.sqrt(power))
}

const RUNS = { children: 15, perSecond: [3.6, 4.7], seconds: [1.2, 2.8] }
/** Someone runs past: louder, and softer again */
const run = (place, from, near) => {
  const [seconds, often] = [
    between(...RUNS.seconds),
    between(...RUNS.perSecond),
  ]
  for (let time = 0; time < seconds; time += between(0.92, 1.08) / often) {
    const passes = Math.sin((Math.PI * (time + 0.1)) / (seconds + 0.2))
    place.put(
      from + time,
      stepOf(Math.floor(1e6 * chance())),
      0.42 * passes * between(0.6, 1),
      near,
    )
  }
  return seconds
}

const finished = (place, round, peak) => {
  const room = roomOf(place.wet, {
    seconds: 0.75,
    size: 1.35,
    dull: 3800,
    round,
  })
  const all = place.dry.map((each, i) => each + 0.5 * room[i])
  return loudest(pressed(all, 1.1), peak)
}

const crowd = () => {
  const place = createPlace(LOOP, true)
  CHILDREN.forEach((child, i) => {
    // Each goes on until it would come round to its own beginning.
    const first = between(0, LOOP)
    if (i === 6 || i === 17) return
    for (let time = 0; ;) {
      const [doing, , loud, rests] = nextDoing()
      const sound = evened(doing(child))
      const seconds = sound.length / RATE
      if (time + seconds > LOOP - 0.2) break
      place.put(
        (first + time) % LOOP,
        sound,
        loud * between(0.7, 1.15),
        child.near,
      )
      time += seconds + rests * between(0.6, 3)
    }
  })
  // Two of them tease a third, not quite together.
  for (const [i, late] of [
    [6, 0],
    [17, 0.03],
  ]) {
    const child = { ...CHILDREN[i], hertz: 335, near: 0.62 }
    place.put(4.1 + late, evened(tease(child)), 0.85, child.near)
    place.put(0.6 + 3 * late, evened(laugh(child)), 0.8, child.near)
  }
  for (let i = 0; i < RUNS.children; i += 1)
    for (let time = between(0, 1.5); time < LOOP - 1; time += between(0.4, 2))
      time += run(place, time % LOOP, between(0.3, 0.9))
  return finished(place, true, PEAK)
}

const burst = () => {
  const place = createPlace(BURST, false)
  CHILDREN.forEach((child, i) => {
    // All at once, as nearly as children ever do
    const first = [cheer, squeal, shout, cheer, squeal][i % 5]
    let time = 0.02 + 0.3 * chance() ** 1.5
    for (
      let doing = first;
      time < BURST - 0.3;
      doing = oneOf([squeal, laugh, shout, cheer])
    ) {
      const sound = evened(doing(child))
      place.put(
        time,
        sound,
        (doing === squeal ? 0.95 : 1) * between(0.75, 1.15),
        Math.min(1, child.near + 0.15),
      )
      time += sound.length / RATE + between(0.05, 0.5)
    }
  })
  for (let i = 0; i < 18; i += 1)
    run(place, 0.1 + 1.6 * chance(), between(0.4, 1))
  const [one, two] = [createLowPass(), createLowPass()]
  const opens = finished(place, false, 1).map((each, i) => {
    const time = i / RATE
    const open = smooth((time - 0.12) / 0.22)
    const hertz = 420 + 10000 * open ** 2
    return (
      two(one(each, hertz), hertz) *
      (0.5 + 0.5 * open) *
      (1 - smooth((time - 1.6) / 1.95))
    )
  })
  return loudest(ended(opens, 0.03, 0.05), PEAK)
}

write("children", crowd())
write("children-burst", burst())
