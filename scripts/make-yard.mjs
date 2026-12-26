/*
 * Makes all that is heard of the fight in the yard:
 *
 *   node scripts/make-yard.mjs
 *
 * It writes assets/sfx/yard-*.wav, the same every time. Change the numbers here, run it
 * again, and test/outside/combat/ui/yard/yardNoises.test.ts checks them.
 */
import { finished, pressed, put, struck } from "./things.mjs"
import {
  createLowPass,
  createNoise,
  RATE,
  samplesOf,
  smooth,
  swell,
  write,
} from "./wav.mjs"

const PEAK = 0.85

/** A tone whose pitch goes from one to another, and how far it is in its turn. */
const sliding = (hertzAt) => {
  let turn = 0
  return (time) => Math.sin((turn += (2 * Math.PI * hertzAt(time)) / RATE))
}
/** How high something is that falls from one pitch to another, quickly at first. */
const falling = (from, to, quick) => (time) =>
  to + (from - to) * Math.exp(-time / quick)
/** Noise between two pitches */
const band = (seed) => {
  const noise = createNoise(seed)
  const [low, high] = [createLowPass(), createLowPass()]
  return (from, to) => {
    const each = high(noise(), to)
    return each - low(each, from)
  }
}
const make = (name, samples, peak = PEAK) =>
  write(`yard-${name}`, finished(samples, peak))

/** A crack, a thump under it, and the yard that answers. */
const shot = () => {
  const crack = band(3)
  const tail = band(4)
  const thump = sliding(falling(310, 62, 0.022))
  return pressed(
    samplesOf(0.34, (time) => {
      const sharp = swell(time, 0, 0.0008, 0.014) * crack(700, 9000) * 2.1
      const body = swell(time, 0, 0.001, 0.045) * thump(time) * 1.25
      const air = swell(time, 0.004, 0.006, 0.075) * tail(180, 2400) * 0.7
      return sharp + body + air
    }),
    2.4,
  )
}

/** Into a dressing gown: a soft slap */
const hit = () => {
  const slap = band(11)
  const thud = sliding(falling(240, 95, 0.03))
  return samplesOf(0.16, (time) => {
    const cloth = swell(time, 0, 0.0015, 0.02) * slap(250, 2100) * 1.7
    return cloth + swell(time, 0, 0.002, 0.036) * thud(time)
  })
}

const knock = () => {
  const out = samplesOf(0.2, () => 0)
  const wood = [
    [310, 0.022, 1],
    [730, 0.012, 0.6],
    [1480, 0.007, 0.4],
  ]
  put(out, 0.001, struck(wood, 0.001, 21))
  const chips = band(22)
  return out.map(
    (each, i) =>
      each + swell(i / RATE, 0, 0.001, 0.02) * chips(1500, 6000) * 0.6,
  )
}

/** A pillow that bursts: a pop, all the air of it, and a slipper that comes down. */
const burst = () => {
  const pop = sliding(falling(520, 70, 0.035))
  const puff = band(31)
  const flutter = band(32)
  const out = samplesOf(0.72, (time) => {
    const air = swell(time, 0.004, 0.012, 0.1) * puff(260, 3400) * 1.5
    const wings = 0.5 + 0.5 * Math.sin(2 * Math.PI * 23 * time)
    const down = swell(time, 0.08, 0.06, 0.14) * wings * flutter(900, 4200)
    return swell(time, 0, 0.001, 0.06) * pop(time) * 1.3 + air + down * 0.5
  })
  const slipper = [
    [190, 0.02, 0.35],
    [420, 0.01, 0.2],
  ]
  put(out, 0.42, struck(slipper, 0.002, 33))
  put(out, 0.52, struck(slipper, 0.002, 34), 0.6)
  return pressed(out, 1.6)
}

/** The one who had been there since 1974 */
const crash = () => {
  const out = samplesOf(2.4, () => 0)
  const one = burst()
  for (const [at, loud] of [
    [0, 1.3],
    [0.13, 0.9],
    [0.24, 1],
    [0.42, 0.7],
    [0.63, 0.6],
    [0.95, 0.4],
  ])
    put(out, at, one, loud)
  const deep = sliding(falling(130, 34, 0.25))
  return pressed(
    out.map(
      (each, i) => each + swell(i / RATE, 0, 0.003, 0.5) * deep(i / RATE) * 1.2,
    ),
    1.8,
  )
}

/** A voice that goes up: who runs is about to. It is a formant or two, and no words. */
const shout = () => {
  const [low, high] = [band(41), band(42)]
  let turn = 0
  return samplesOf(0.42, (time) => {
    const share = time / 0.42
    turn += (190 + 150 * share + 14 * Math.sin(time * 60)) / RATE
    const buzz = 2 * (turn % 1) - 1
    const mouth = 1 + 0.6 * Math.sin(2 * Math.PI * 640 * time)
    const rasp = low(300, 900) * 0.6 + high(900, 2300) * 0.35
    return (
      smooth(share / 0.15) *
      smooth((1 - share) / 0.3) *
      (buzz * 0.55 * mouth + rasp)
    )
  })
}

/** They clear their throat, bubbling, and higher and higher. */
const gargle = () => {
  const wet = band(51)
  const tone = sliding((time) => 260 + 420 * time + 90 * Math.sin(time * 130))
  return samplesOf(0.6, (time) => {
    const bubbles = 0.5 + 0.5 * Math.sin(2 * Math.PI * (17 + 18 * time) * time)
    const all = smooth(time / 0.12) * smooth((0.6 - time) / 0.1)
    return all * bubbles * (tone(time) * 0.6 + wet(300, 1500) * 0.7)
  })
}

const spit = () => {
  const lips = band(61)
  const drop = sliding((time) => 1500 - 1000 * smooth(time / 0.11))
  return samplesOf(0.24, (time) => {
    const puff = swell(time, 0, 0.004, 0.026) * lips(1400, 7000) * 1.9
    return puff + swell(time, 0.012, 0.012, 0.05) * drop(time) * 0.6
  })
}

/** It lands, and hisses a little. */
const splash = () => {
  const [wet, hiss] = [band(71), band(72)]
  const plop = sliding((time) => 260 + 620 * smooth(time / 0.07))
  return samplesOf(0.5, (time) => {
    const slap = swell(time, 0, 0.002, 0.03) * wet(300, 2600) * 1.4
    const acid = swell(time, 0.03, 0.05, 0.13) * hiss(3000, 8500) * 0.7
    return slap + swell(time, 0.004, 0.006, 0.03) * plop(time) * 0.7 + acid
  })
}

/** A coat that goes round in the air, and lands on its feet. */
const roll = () => {
  const cloth = band(81)
  const thud = sliding(falling(130, 60, 0.03))
  return samplesOf(0.42, (time) => {
    const way = Math.sin(Math.PI * Math.min(1, time / 0.3))
    const air = way ** 2 * cloth(250 + 500 * way, 900 + 2300 * way) * 1.2
    return air + swell(time, 0.3, 0.003, 0.03) * thud(time) * 0.8
  })
}

const hurt = () => {
  const blow = band(91)
  const falls = sliding((time) => 520 - 330 * smooth(time / 0.24))
  const low = sliding(falling(170, 55, 0.05))
  return pressed(
    samplesOf(0.42, (time) => {
      const hard = swell(time, 0, 0.001, 0.03) * blow(200, 3000) * 1.6
      const deep = swell(time, 0, 0.002, 0.09) * low(time) * 1.4
      return hard + deep + swell(time, 0.01, 0.01, 0.11) * falls(time) * 0.75
    }),
    1.7,
  )
}

/** Metal that clicks, at these moments and heights. */
const clicks = (seconds, all, seed) => {
  const out = samplesOf(seconds, () => 0)
  all.forEach(([at, hertz, loud], i) =>
    put(
      out,
      ...[
        at,
        struck(
          [
            [hertz, 0.014, 1],
            [hertz * 1.62, 0.009, 0.7],
            [hertz * 2.71, 0.005, 0.5],
          ],
          0.0006,
          seed + i,
        ),
        loud,
      ],
    ),
  )
  return out
}
const reload = () =>
  clicks(
    0.34,
    [
      [0.005, 1350, 1],
      [0.16, 720, 0.6],
      [0.2, 860, 0.4],
    ],
    101,
  )
const loaded = () =>
  clicks(
    0.2,
    [
      [0.003, 980, 0.8],
      [0.065, 1650, 1],
    ],
    111,
  )

/** The bell of a desk, or some notes of it, one after another. */
const bells = (seconds, notes, dies = 0.42) => {
  const out = samplesOf(seconds, () => 0)
  notes.forEach(([at, hertz, loud = 1], i) =>
    put(
      out,
      at,
      struck(
        [
          [hertz, dies, 0.8],
          [hertz * 2.76, dies * 0.45, 0.35],
          [hertz * 5.4, dies * 0.16, 0.18],
        ],
        0.001,
        121 + i,
      ),
      loud,
    ),
  )
  return out
}
const wave = () =>
  bells(1.5, [
    [0.002, 392],
    [0.2, 392, 0.8],
    [0.4, 523],
  ])
const breath = () =>
  bells(1.5, [
    [0.002, 659],
    [0.13, 784],
    [0.26, 1047],
  ])
const won = () =>
  bells(2.5, [
    [0.002, 523],
    [0.15, 659],
    [0.3, 784],
    [0.45, 1047],
    [0.75, 784, 0.7],
    [0.9, 1047],
    [0.9, 1319, 0.8],
  ])
const lost = () =>
  bells(
    2.5,
    [
      [0.002, 392],
      [0.3, 370],
      [0.6, 349],
      [0.95, 262],
      [0.95, 131, 0.8],
    ],
    0.5,
  )
const up = () =>
  bells(1.1, [
    [0.002, 523],
    [0.1, 784],
  ])

make("shot", shot())
make("hit", hit())
make("knock", knock(), 0.7)
make("burst", burst())
make("crash", crash(), 0.9)
make("shout", shout(), 0.7)
make("gargle", gargle(), 0.7)
make("spit", spit(), 0.75)
make("splash", splash(), 0.7)
make("roll", roll(), 0.7)
make("hurt", hurt(), 0.9)
make("reload", reload(), 0.6)
make("loaded", loaded(), 0.65)
make("wave", wave(), 0.7)
make("breath", breath(), 0.7)
make("won", won(), 0.75)
make("lost", lost(), 0.75)
make("up", up(), 0.65)
