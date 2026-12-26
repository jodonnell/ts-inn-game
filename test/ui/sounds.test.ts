// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { CALLS } from "@/src/session/outdoors"
import { GOOSE_CALLS } from "@/src/session/sounds/animals"
import { allowSound, createSounds, type Sounds } from "@/src/ui/sounds"
import { MELODY, PHRASE_MS, SYLLABLES, TUNE } from "@/src/ui/voice"
import { listenTo, loudnessOf } from "../shared/ui/listening"
import { FakeContext, Howl, Howler, resetHowler } from "../shared/ui/fakeHowler"

vi.mock("howler", () => import("../shared/ui/fakeHowler"))

describe("createSounds", () => {
  let sounds: Sounds
  let isHidden: boolean

  beforeEach(() => {
    vi.useFakeTimers()
    resetHowler()
    isHidden = false
    vi.spyOn(document, "visibilityState", "get").mockImplementation(() =>
      isHidden ? "hidden" : "visible",
    )
  })
  afterEach(() => {
    sounds.dispose()
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  /** Lets this much time go by, and whatever was waiting happen. */
  const wait = (ms = 0) => vi.advanceTimersByTimeAsync(ms)
  const setHidden = (hidden: boolean) => {
    isHidden = hidden
    document.dispatchEvent(new Event("visibilitychange"))
    return wait()
  }

  it("plays the bell at its full loudness, and all as often as asked", async () => {
    sounds = createSounds()
    expect(Howl.of("bell").options.volume ?? 1).toBe(1)
    expect(Howl.started).toEqual([])
    for (const sound of ["bell", "rustle", "rustle"] as const) {
      sounds.play(sound)
      await wait()
    }
    expect(Howl.started).toEqual(["bell", "rustle", "rustle"])
  })

  it("plays thunder, the far quieter than the near", async () => {
    sounds = createSounds()
    for (const sound of ["thunderclap", "rumble"] as const) {
      sounds.play(sound)
      await wait()
    }
    expect(Howl.started).toEqual(["thunderclap", "rumble"])
    const [near, far] = ["thunderclap", "rumble"].map(
      (name) => Howl.of(name).options.volume!,
    )
    expect(near).toBeLessThan(1)
    expect(far).toBeLessThan(near)
  })

  it("buzzes softly for a text, and never for one from long ago", async () => {
    sounds = createSounds()
    sounds.play("buzz")
    await wait()
    expect(Howl.started).toEqual(["buzz"])
    const { volume } = Howl.of("buzz").options
    expect(volume).toBeLessThan(Howl.of("thunderclap").options.volume!)

    sounds.dispose()
    Howl.loadsAtOnce = false
    sounds = createSounds()
    sounds.play("buzz")
    await wait(1000)
    Howl.of("buzz").finishLoading()
    await wait()
    expect(Howl.started).toEqual(["buzz"])
  })

  it("rustles softly for what is picked up", async () => {
    sounds = createSounds()
    sounds.play("rustle")
    await wait()
    expect(Howl.started).toEqual(["rustle"])
    const { volume } = Howl.of("rustle").options
    expect(volume).toBeLessThan(Howl.of("thunderclap").options.volume!)
  })

  it.each(["unlatch", "latch"] as const)(
    "plays a door that %ses softly",
    async (sound) => {
      sounds = createSounds()
      sounds.play(sound)
      await wait()
      expect(Howl.started).toEqual([sound])
      const { volume } = Howl.of(sound).options
      expect(volume).toBeLessThan(Howl.of("thunderclap").options.volume!)
    },
  )

  it.each(["unlatch", "latch"] as const)(
    "never plays a door that %ses quite the same twice in a row",
    async (sound) => {
      sounds = createSounds()
      for (let i = 0; i < 20; i += 1) {
        sounds.play(sound)
        await wait()
      }
      const full = Howl.of(sound).options.volume!
      Howl.played.forEach(({ rate, volume }, i) => {
        // Still the same door, and never louder than it should be
        expect(Math.abs(rate - 1)).toBeLessThan(0.06)
        expect(volume).toBeLessThanOrEqual(full)
        expect(volume).toBeGreaterThan(0.7 * full)
        if (i === 0) return
        const before = Howl.played[i - 1]
        expect(Math.abs(rate - before.rate)).toBeGreaterThan(0.01)
        expect(volume).not.toBe(before.volume)
      })
      expect(Howl.played).toHaveLength(20)
    },
  )

  it.each(["squeak", "patter", "cluck", "latch"] as const)(
    "varies a %s also when told how loud and high it is",
    async (sound) => {
      sounds = createSounds()
      const how = { pitch: 1.5, loudness: 0.5 }
      for (let i = 0; i < 5; i += 1) {
        sounds.play(sound, how)
        await wait()
      }
      const most = how.loudness * Howl.of(sound).options.volume!
      expect(Howl.played).toHaveLength(5)
      for (const { rate, volume } of Howl.played) {
        expect(Math.abs(rate / how.pitch - 1)).toBeLessThan(0.06)
        expect(volume).toBeLessThanOrEqual(most)
        expect(volume).toBeGreaterThan(0.7 * most)
      }
      expect(new Set(Howl.played.map(({ rate }) => rate)).size).toBe(5)
      expect(new Set(Howl.played.map(({ volume }) => volume)).size).toBe(5)
    },
  )

  it("speaks a syllable of a voice, at a pitch and a loudness, softly", async () => {
    sounds = createSounds()
    const { every, length } = SYLLABLES
    const { sprite, volume } = Howl.of("voice").options
    expect(sprite?.["2"]).toEqual([2 * every, length])
    expect(volume).toBeLessThan(Howl.of("buzz").options.volume!)
    sounds.play("voice", { syllable: 2, pitch: 1.2, loudness: 0.5 })
    await wait()
    sounds.play("voice", { syllable: 0, pitch: 0.9, loudness: 1 })
    await wait()
    expect(Howl.played).toEqual([
      { name: "voice", sprite: "2", rate: 1.2, volume: volume! * 0.5 },
      { name: "voice", sprite: "0", rate: 0.9, volume },
    ])
  })

  it("hums a note of a tune, softer than a bell or a phone", async () => {
    sounds = createSounds()
    const { sprite, volume } = Howl.of("hum").options
    TUNE.forEach(({ at, length }, i) =>
      expect(sprite?.[String(i)]).toEqual([at, length]),
    )
    expect(volume).toBeLessThan(Howl.of("buzz").options.volume!)
    sounds.play("hum", { syllable: 1, pitch: 1.2, loudness: 0.5 })
    await wait()
    expect(Howl.played).toEqual([
      { name: "hum", sprite: "1", rate: 1.2, volume: volume! * 0.5 },
    ])
  })

  it("sings a note of a song, and cuts it off as it is over", async () => {
    sounds = createSounds()
    const { sprite, volume } = Howl.of("song").options
    const [first, second] = MELODY
    expect(sprite?.["0"]).toEqual([0, first[0].length])
    expect(sprite?.[String(first.length)]).toEqual([
      PHRASE_MS + second[0].at,
      second[0].length,
    ])
    expect(volume).toBeGreaterThan(Howl.of("hum").options.volume!)
    expect(volume).toBeLessThan(Howl.of("rumble").options.volume!)
    const [by, other] = ["guest pat", "guest sam"]
    sounds.play("song", { by: other, syllable: 1 })
    await wait()
    Howl.played.length = 0
    sounds.play("song", { by, syllable: 3, pitch: 1.2, loudness: 0.5 })
    await wait()
    expect(Howl.played).toEqual([
      { name: "song", sprite: "3", rate: 1.2, volume: volume! * 0.5 },
    ])
    const id = Howl.lastId
    const fade = vi.spyOn(Howl.of("song"), "fade")
    // Another who sings goes on.
    sounds.cut("song", by)
    expect(fade).toHaveBeenCalledExactlyOnceWith(
      ...([volume! * 0.5, 0, expect.any(Number), id] as const),
    )
    expect(fade.mock.calls[0][2]).toBeLessThan(150)
    // One that still waits to start never does.
    Howl.played.length = 0
    isHidden = true
    sounds.play("song", { by, syllable: 4 })
    sounds.cut("song", by)
    await setHidden(false)
    expect(Howl.played).toEqual([])
    // But that of another does.
    await setHidden(true)
    sounds.play("song", { by: other, syllable: 5 })
    sounds.cut("song", by)
    await setHidden(false)
    expect(Howl.played).toMatchObject([{ sprite: "5" }])
  })

  it("plays the others as before, whole and at their own loudness", async () => {
    sounds = createSounds()
    sounds.play("rustle")
    await wait()
    const { volume } = Howl.of("rustle").options
    expect(Howl.played).toEqual([{ name: "rustle", rate: 1, volume }])
  })

  it("still pauses and hushes a long sound after a babble of many blips", async () => {
    sounds = createSounds()
    sounds.play("rumble")
    await wait()
    const rumble = Howl.lastId
    for (let i = 0; i < 30; i += 1) {
      sounds.play("voice", { syllable: i % SYLLABLES.count, pitch: 1 })
      await wait()
      Howl.of("voice").end()
    }
    await setHidden(true)
    expect(Howl.of("rumble").sound).toBe("paused")
    await setHidden(false)
    const fade = vi.spyOn(Howl.of("rumble"), "fade")
    sounds.hush()
    const { volume } = Howl.of("rumble").options
    expect(fade).toHaveBeenCalledWith(volume, 0, expect.any(Number), rumble)
  })

  it("says nothing that would come late", async () => {
    const context = (Howler.ctx = new FakeContext(true))
    sounds = createSounds()
    sounds.play("voice", { syllable: 1, pitch: 1, loudness: 1 })
    await wait(300)
    context.unblock()
    await wait(150)
    expect(Howl.started).toEqual([])
  })

  it("rustles for nothing that was picked up a while ago", async () => {
    const context = (Howler.ctx = new FakeContext(true))
    sounds = createSounds()
    sounds.play("rustle")
    await wait(300)
    context.unblock()
    await wait(150)
    expect(Howl.started).toEqual([])
  })

  it("plays no thunder long after its flash", async () => {
    const context = (Howler.ctx = new FakeContext(true))
    sounds = createSounds()
    sounds.play("thunderclap")
    await wait(1000)
    context.unblock()
    await wait(150)
    expect(Howl.started).toEqual([])
  })

  it("plays where a browser has no Web Audio", async () => {
    Howler.ctx = null
    sounds = createSounds()
    sounds.play("bell")
    await wait()
    expect(Howl.started).toEqual(["bell"])
  })

  describe("while the browser blocks sound", () => {
    let context: FakeContext
    beforeEach(() => {
      context = Howler.ctx = new FakeContext(true)
      sounds = createSounds()
    })

    it("rings the bell once the player presses something", async () => {
      sounds.play("bell")
      await wait(9000)
      expect(Howl.started).toEqual([])
      context.unblock()
      await wait(150)
      expect(Howl.started).toEqual(["bell"])
    })

    it("starts no bell if the press that allows sound has it hushed", async () => {
      sounds.play("bell")
      await wait(1000)
      context.unblock()
      // The game takes the press in its next step.
      await wait(50)
      sounds.hush()
      await wait(1000)
      expect(Howl.started).toEqual([])
    })

    it("starts no bell with the rain, before that press can hush it", async () => {
      sounds.play("bell")
      sounds.loop("rain", 1)
      await wait(1000)
      context.unblock()
      await wait(50)
      // As it is told in every step
      sounds.loop("rain", 1)
      sounds.hush()
      await wait(1000)
      expect(Howl.started).toEqual(["rain"])
    })

    it("forgets a bell that would come too late", async () => {
      sounds.play("bell")
      await wait(11000)
      context.unblock()
      await wait()
      expect(Howl.started).toEqual([])
    })

    it("saves up no rustles, and plays those from then on", async () => {
      for (let i = 0; i < 5; i += 1) {
        sounds.play("rustle")
        await wait(1200)
      }
      context.unblock()
      await wait()
      expect(Howl.started).toEqual([])
      sounds.play("rustle")
      await wait()
      expect(Howl.started).toEqual(["rustle"])
    })

    it("carries on if the browser refuses", async () => {
      vi.spyOn(context, "resume").mockRejectedValueOnce(new Error("No"))
      sounds.play("rustle")
      await wait(1200)
      sounds.play("rustle")
      context.unblock()
      await wait()
      expect(Howl.started).toEqual(["rustle"])
    })
  })

  it("plays a sound once its file has loaded, unless it is too late", async () => {
    Howl.loadsAtOnce = false
    sounds = createSounds()
    sounds.play("bell")
    sounds.play("rustle")
    await wait(1000)
    expect(Howl.started).toEqual([])
    Howl.of("rustle").finishLoading()
    Howl.of("bell").finishLoading()
    await wait()
    expect(Howl.started).toEqual(["bell"])
  })

  it("plays the others when one file never loads", async () => {
    Howl.loadsAtOnce = false
    sounds = createSounds()
    Howl.of("rustle").finishLoading()
    sounds.play("bell")
    sounds.play("rustle")
    await wait()
    expect(Howl.started).toEqual(["rustle"])
  })

  it("pauses in a hidden tab, and plays nothing new there", async () => {
    sounds = createSounds()
    sounds.play("bell")
    await wait()
    await setHidden(true)
    expect(Howl.of("bell").sound).toBe("paused")
    sounds.play("rustle")
    await wait(5000)
    await setHidden(false)
    expect(Howl.of("bell").sound).toBe("playing")
    expect(Howl.started).toEqual(["bell"])
  })

  it("goes on with each of two bells that overlap, and starts no other", async () => {
    sounds = createSounds()
    const { play } = Howl.of("bell")
    const ids: number[] = []
    vi.spyOn(Howl.of("bell"), "play").mockImplementation((id) => {
      ids.push(play.call(Howl.of("bell"), id))
      return ids.at(-1)!
    })
    sounds.play("bell")
    await wait(700)
    sounds.play("bell")
    await wait()
    await setHidden(true)
    expect(Howl.of("bell").playing()).toBe(false)
    await setHidden(false)
    expect(Howl.started).toEqual(["bell", "bell"])
    for (const id of ids) expect(Howl.of("bell").playing(id)).toBe(true)
  })

  it("drops what is left of thunder from before the tab was hidden", async () => {
    sounds = createSounds()
    sounds.play("thunderclap")
    await wait()
    await setHidden(true)
    await wait(60_000)
    await setHidden(false)
    expect(Howl.of("thunderclap").playing()).toBe(false)
    // The next one is heard from its start.
    sounds.play("thunderclap")
    await wait()
    expect(Howl.started).toEqual(["thunderclap", "thunderclap"])
  })

  it("goes on with thunder in a tab that was hidden for a moment", async () => {
    sounds = createSounds()
    sounds.play("thunderclap")
    await wait()
    await setHidden(true)
    await wait(200)
    await setHidden(false)
    expect(Howl.of("thunderclap").playing()).toBe(true)
    expect(Howl.started).toEqual(["thunderclap"])
  })

  it("rings the bell no more in a tab that is hidden again later", async () => {
    sounds = createSounds()
    sounds.play("bell")
    await wait()
    await setHidden(true)
    await setHidden(false)
    Howl.of("bell").end()
    await setHidden(true)
    await setHidden(false)
    expect(Howl.started).toEqual(["bell"])
    expect(Howl.of("bell").playing()).toBe(false)
  })

  it("rings a bell from while it was hidden, unless it is too late", async () => {
    for (const [hiddenFor, heard] of [
      [9000, ["bell"]],
      [11000, []],
    ] as const) {
      resetHowler()
      sounds = createSounds()
      await setHidden(true)
      sounds.play("bell")
      sounds.play("rustle")
      await wait(hiddenFor)
      expect(Howl.started).toEqual([])
      await setHidden(false)
      expect(Howl.started).toEqual(heard)
      sounds.dispose()
    }
  })

  it("starts nothing in a tab hidden while the sound was waiting", async () => {
    const context = (Howler.ctx = new FakeContext(true))
    sounds = createSounds()
    sounds.play("bell")
    await setHidden(true)
    context.unblock()
    await wait()
    expect(Howl.started).toEqual([])
    await setHidden(false)
    expect(Howl.started).toEqual(["bell"])
  })

  it("asks at once to be heard, as Safari allows it only during a press", () => {
    const resume = vi.spyOn(Howler.ctx!, "resume")
    sounds = createSounds()
    expect(resume).toHaveBeenCalledTimes(1)
  })

  it("can be asked for before the game, in the press that leads to it", () => {
    const context = Howler.ctx!
    const resume = vi.spyOn(context, "resume")
    // The browser has nothing to play sound with until it is first asked.
    Howler.ctx = null
    vi.spyOn(Howler, "setUp").mockImplementation(() => {
      Howler.ctx = context
    })
    allowSound()
    expect(resume).toHaveBeenCalledTimes(1)
    expect(Howl.all.filter(({ isUnloaded }) => !isUnloaded)).toEqual([])
  })

  it("has the press allow the context that the game will use", () => {
    Howler.ctx = new FakeContext(false, 48000)
    allowSound()
    const allowed = Howler.ctx
    const resume = vi.spyOn(allowed, "resume")
    allowSound()
    expect(resume).toHaveBeenCalledOnce()
    sounds = createSounds()
    expect(Howler.ctx).toBe(allowed)
    // It was only there for that.
    const [first] = Howl.all
    expect(first).toMatchObject({ isLoaded: false, isUnloaded: true })
  })

  it("can be hushed, with nothing that was waiting left to start", async () => {
    const context = (Howler.ctx = new FakeContext(true))
    sounds = createSounds()
    sounds.play("bell")
    sounds.hush()
    context.unblock()
    await wait()
    expect(Howl.started).toEqual([])

    sounds.play("bell")
    await wait()
    const fade = vi.spyOn(Howl.of("bell"), "fade")
    sounds.hush()
    // It fades, as the picture does.
    expect(fade).toHaveBeenCalledExactlyOnceWith(
      ...[1, 0, expect.any(Number), Howl.lastId],
    )
    expect(Howl.of("bell").playing()).toBe(true)
    await wait(400)
    expect(Howl.of("bell").playing()).toBe(false)
    // Play goes on with its own.
    sounds.play("rustle")
    await wait()
    expect(Howl.started).toEqual(["bell", "rustle"])
  })

  it("leaves a sound alone that starts while others fade", async () => {
    sounds = createSounds()
    sounds.play("thunderclap")
    await wait()
    sounds.hush()
    sounds.play("thunderclap")
    await wait(400)
    expect(Howl.of("thunderclap").playing(Howl.lastId - 1)).toBe(false)
    expect(Howl.of("thunderclap").playing(Howl.lastId)).toBe(true)
  })

  it("starts nothing again that was hushed in a hidden tab", async () => {
    sounds = createSounds()
    sounds.play("bell")
    await wait()
    await setHidden(true)
    sounds.hush()
    await setHidden(false)
    expect(Howl.of("bell").playing()).toBe(false)
  })

  describe("rain", () => {
    const rain = () => Howl.of("rain")
    /** How loud it is, once it has got there. */
    const settled = async () => {
      await wait(2000)
      return rain().volume(Howl.lastId)
    }

    it("comes up from silence, and goes on in one loop", async () => {
      sounds = createSounds()
      await wait(1000)
      expect(Howl.started).toEqual([])
      expect(rain().options.loop).toBe(true)
      sounds.loop("rain", 1)
      expect(rain().volume(Howl.lastId)).toBe(0)
      expect(await settled()).toBeGreaterThan(0)
      // As it is told in every step
      for (let i = 0; i < 50; i += 1) sounds.loop("rain", 1)
      await wait(60_000)
      expect(Howl.started).toEqual(["rain"])
      expect(rain().playing()).toBe(true)
    })

    it("fades to how loud it is now, without starting again", async () => {
      sounds = createSounds()
      sounds.loop("rain", 1)
      const street = await settled()
      const fade = vi.spyOn(rain(), "fade")
      sounds.loop("rain", 0.5)
      sounds.loop("rain", 0.5)
      const inside = await settled()
      expect(inside).toBeLessThan(street)
      expect(inside).toBeGreaterThan(0)
      expect(fade).toHaveBeenCalledExactlyOnceWith(
        ...[street, inside, expect.any(Number), Howl.lastId],
      )
      expect(Howl.started).toEqual(["rain"])
    })

    it("stops once it has faded to nothing, and can come again", async () => {
      sounds = createSounds()
      sounds.loop("rain", 1)
      await settled()
      sounds.loop("rain", 0)
      expect(rain().playing()).toBe(true)
      await settled()
      expect(rain().playing()).toBe(false)
      sounds.loop("rain", 1)
      await settled()
      expect(Howl.started).toEqual(["rain", "rain"])
    })

    it("goes on if it comes again while it fades to nothing", async () => {
      sounds = createSounds()
      sounds.loop("rain", 1)
      const loud = await settled()
      sounds.loop("rain", 0)
      await wait(50)
      sounds.loop("rain", 1)
      expect(await settled()).toBe(loud)
      expect(rain().playing()).toBe(true)
      expect(Howl.started).toEqual(["rain"])
    })

    it("ends if it is over before any of it was heard", async () => {
      sounds = createSounds()
      sounds.loop("rain", 1)
      sounds.loop("rain", 0)
      await settled()
      expect(rain().playing()).toBe(false)
    })

    it("waits for as long as the browser blocks sound", async () => {
      const context = (Howler.ctx = new FakeContext(true))
      sounds = createSounds()
      sounds.loop("rain", 1)
      await wait(60_000)
      expect(Howl.started).toEqual([])
      context.unblock()
      await wait(150)
      expect(Howl.started).toEqual(["rain"])
    })

    it("starts once its file has loaded, however late", async () => {
      Howl.loadsAtOnce = false
      sounds = createSounds()
      sounds.loop("rain", 1)
      await wait(60_000)
      expect(Howl.started).toEqual([])
      rain().finishLoading()
      await wait()
      expect(Howl.started).toEqual(["rain"])
    })

    it("pauses in a hidden tab, and goes on as loud as it is by then", async () => {
      sounds = createSounds()
      sounds.loop("rain", 1)
      const loud = await settled()
      await setHidden(true)
      expect(rain().sound).toBe("paused")
      sounds.loop("rain", 0.5)
      await wait(60_000)
      expect(rain().sound).toBe("paused")
      await setHidden(false)
      expect(rain().sound).toBe("playing")
      expect(await settled()).toBeLessThan(loud)
      expect(Howl.started).toEqual(["rain"])
    })

    it("goes on after a hidden tab if nothing has changed", async () => {
      sounds = createSounds()
      sounds.loop("rain", 1)
      await settled()
      await setHidden(true)
      await setHidden(false)
      expect(rain().sound).toBe("playing")
    })

    it("starts only once a tab is seen", async () => {
      sounds = createSounds()
      await setHidden(true)
      sounds.loop("rain", 1)
      await wait(1000)
      expect(Howl.started).toEqual([])
      await setHidden(false)
      expect(Howl.started).toEqual(["rain"])
    })

    it("isn't hushed with the opening scene, as it rains on", async () => {
      sounds = createSounds()
      sounds.loop("rain", 1)
      const loud = await settled()
      sounds.play("bell")
      await wait()
      sounds.hush()
      await settled()
      expect(rain().playing()).toBe(true)
      expect(rain().volume(Howl.lastId - 1)).toBe(loud)
    })

    it("is under the voices and the thunder, even in the street", async () => {
      sounds = createSounds()
      sounds.loop("rain", 1)
      const street = await settled()
      const loudest = (name: string, volume: number) =>
        volume * Math.max(...loudnessOf(listenTo(name)))
      for (const name of ["voice", "rumble", "thunderclap"]) {
        const { volume } = Howl.of(name).options
        expect(loudest("rain", street)).toBeLessThan(loudest(name, volume!))
      }
    })

    it("never starts after the game was left", async () => {
      const context = (Howler.ctx = new FakeContext(true))
      sounds = createSounds()
      sounds.loop("rain", 1)
      sounds.dispose()
      context.unblock()
      await wait(1000)
      sounds.loop("rain", 0.5)
      await wait(1000)
      expect(Howl.started).toEqual([])
    })
  })

  describe("the phone at the desk", () => {
    const ring = () => Howl.of("ring")

    it("rings at once and as loud as told, in one loop, until it is over", async () => {
      sounds = createSounds()
      sounds.loop("ring", 1)
      expect(Howl.started).toEqual(["ring"])
      expect(ring().options.loop).toBe(true)
      const loud = ring().volume(Howl.lastId)
      expect(loud).toBeGreaterThan(0)
      await wait(1000)
      sounds.loop("ring", 1)
      sounds.loop("ring", 0.5)
      expect(ring().volume(Howl.lastId)).toBeCloseTo(loud / 2, 1)
      expect(Howl.started).toEqual(["ring"])
      sounds.loop("ring", 0)
      expect(ring().playing()).toBe(false)
      sounds.loop("ring", 1)
      expect(Howl.started).toEqual(["ring", "ring"])
    })

    it("pauses in a hidden tab, and isn't heard after if it is over by then", async () => {
      sounds = createSounds()
      sounds.loop("ring", 1)
      await setHidden(true)
      expect(ring().sound).toBe("paused")
      await setHidden(false)
      expect(ring().sound).toBe("playing")
      await setHidden(true)
      sounds.loop("ring", 0)
      await setHidden(false)
      expect(ring().playing()).toBe(false)
      await setHidden(true)
      sounds.loop("ring", 1)
      expect(ring().playing()).toBe(false)
      sounds.loop("ring", 0)
      await setHidden(false)
      expect(Howl.started).toEqual(["ring"])
    })

    it("rings from when the browser lets it, if it still does", async () => {
      const context = (Howler.ctx = new FakeContext(true))
      sounds = createSounds()
      sounds.loop("ring", 1)
      await wait(3000)
      expect(Howl.started).toEqual([])
      context.unblock()
      await wait(150)
      expect(Howl.started).toEqual(["ring"])
    })
  })

  describe("mopping", () => {
    const mopping = () => Howl.of("mopping")

    it("goes on in one loop while somebody mops, and stops soon after", async () => {
      sounds = createSounds()
      expect(mopping().options.loop).toBe(true)
      for (let i = 0; i < 20; i += 1) {
        sounds.loop("mop", 1)
        await wait(50)
      }
      expect(Howl.started).toEqual(["mopping"])
      expect(mopping().volume(Howl.lastId)).toBeGreaterThan(0)
      sounds.loop("mop", 0)
      await wait(200)
      expect(mopping().playing()).toBe(false)
      sounds.loop("mop", 1)
      expect(Howl.started).toEqual(["mopping", "mopping"])
    })

    it("is under the voices, as people talk beside it", async () => {
      sounds = createSounds()
      sounds.loop("mop", 1)
      await wait(1000)
      const loudest = (name: string, volume: number) =>
        volume * Math.max(...loudnessOf(listenTo(name)))
      const mop = mopping().volume(Howl.lastId)
      expect(loudest("mopping", mop)).toBeLessThan(
        loudest("voice", Howl.of("voice").options.volume!),
      )
    })
  })

  describe("sparks", () => {
    const sparks = () => Howl.of("sparks")

    it("go on in one loop while somebody is at the fuse box, and stop soon after", async () => {
      sounds = createSounds()
      expect(sparks().options.loop).toBe(true)
      for (let i = 0; i < 20; i += 1) {
        sounds.loop("spark", 1)
        await wait(50)
      }
      expect(Howl.started).toEqual(["sparks"])
      expect(sparks().volume(Howl.lastId)).toBeGreaterThan(0)
      sounds.loop("spark", 0)
      await wait(200)
      expect(sparks().playing()).toBe(false)
    })

    it("are under the voices, as guests shout meanwhile", async () => {
      sounds = createSounds()
      sounds.loop("spark", 1)
      await wait(1000)
      const loudest = (name: string, volume: number) =>
        volume * Math.max(...loudnessOf(listenTo(name)))
      expect(loudest("sparks", sparks().volume(Howl.lastId))).toBeLessThan(
        loudest("voice", Howl.of("voice").options.volume!),
      )
    })
  })

  describe("a flood", () => {
    const flood = () => Howl.of("flood")
    const loudest = (name: string, volume: number) =>
      volume * Math.max(...loudnessOf(listenTo(name)))

    it("runs on in one loop, under the voices, until it is drained", async () => {
      sounds = createSounds()
      expect(flood().options.loop).toBe(true)
      sounds.loop("flood", 1)
      await wait(1000)
      expect(Howl.started).toEqual(["flood"])
      const volume = flood().volume(Howl.lastId)
      expect(volume).toBeGreaterThan(0)
      expect(loudest("flood", volume)).toBeLessThan(
        loudest("voice", Howl.of("voice").options.volume!),
      )
      sounds.loop("flood", 0)
      await wait(1000)
      expect(flood().playing()).toBe(false)
    })

    it("ends in a gurgle that is louder than the water ran", async () => {
      sounds = createSounds()
      sounds.loop("flood", 1)
      await wait(1000)
      const running = loudest("flood", flood().volume(Howl.lastId))
      sounds.play("drain")
      await wait()
      expect(Howl.started).toEqual(["flood", "drain"])
      expect(
        loudest("drain", Howl.of("drain").options.volume!),
      ).toBeGreaterThan(1.5 * running)
    })
  })

  describe("outdoors when it is dry", () => {
    /** How loud something is that goes on by itself, once it has got there. */
    const settled = async (
      name: "rain" | "air" | "crickets",
      loudness: number,
    ) => {
      sounds.loop(name, loudness)
      const id = Howl.lastId
      await wait(3000)
      const samples = listenTo(name)
      const power = samples.reduce((sum, each) => sum + each ** 2, 0)
      return Howl.of(name).volume(id) * Math.sqrt(power / samples.length)
    }

    it("has air and crickets that go on in a loop, under the rain", async () => {
      sounds = createSounds()
      const rain = await settled("rain", 1)
      for (const name of ["air", "crickets"] as const) {
        const loud = await settled(name, 1)
        expect(Howl.of(name).options.loop).toBe(true)
        expect(Howl.of(name).playing()).toBe(true)
        expect(loud).toBeLessThan(rain)
        expect(loud).toBeGreaterThan(rain / 5)
      }
    })

    it("has air that comes up gently", async () => {
      sounds = createSounds()
      sounds.loop("air", 1)
      await wait(300)
      expect(Howl.of("air").volume(Howl.lastId)).toBe(0)
      await wait(3000)
      expect(Howl.of("air").volume(Howl.lastId)).toBeGreaterThan(0)
    })

    it("plays one bird's call at a time, at its own pitch and loudness", async () => {
      sounds = createSounds()
      sounds.play("birds", { syllable: 2, pitch: 1.1, loudness: 0.5 })
      await wait()
      const { volume, sprite } = Howl.of("birds").options
      expect(Howl.played).toEqual([
        { name: "birds", sprite: "2", rate: 1.1, volume: volume! / 2 },
      ])
      expect(Object.values(sprite!)).toEqual(
        CALLS.map(({ at, length }) => [at, length]),
      )
    })

    it("plays each call of the goose as a part of its file", async () => {
      sounds = createSounds()
      sounds.play("goose", { syllable: 6 })
      await wait()
      const { sprite } = Howl.of("goose").options
      expect(Howl.played).toMatchObject([{ name: "goose", sprite: "6" }])
      expect(Object.values(sprite!)).toEqual(
        GOOSE_CALLS.map(({ at, length }) => [at, length]),
      )
    })

    it("has birds that are under the voices", () => {
      sounds = createSounds()
      const loudest = (name: string) =>
        Howl.of(name).options.volume! * Math.max(...loudnessOf(listenTo(name)))
      expect(loudest("birds")).toBeLessThan(loudest("voice"))
    })
  })

  it("quiets all that goes on by itself, until it is told of again", async () => {
    sounds = createSounds()
    sounds.loop("rain", 1)
    sounds.loop("ring", 1)
    sounds.loop("mop", 1)
    sounds.loop("spark", 1)
    sounds.loop("flood", 1)
    sounds.loop("chatter", 1)
    sounds.loop("air", 1)
    sounds.loop("crickets", 1)
    await wait(2000)
    sounds.quiet()
    await wait(2000)
    const playing = () =>
      [
        "rain",
        "ring",
        "mopping",
        "sparks",
        "flood",
        "chatter",
        "air",
        "crickets",
      ].filter((name) => Howl.of(name).playing())
    expect(playing()).toEqual([])
    sounds.loop("rain", 1)
    sounds.loop("ring", 1)
    sounds.loop("mop", 1)
    sounds.loop("spark", 1)
    sounds.loop("flood", 1)
    sounds.loop("chatter", 1)
    sounds.loop("air", 1)
    sounds.loop("crickets", 1)
    expect(playing()).toHaveLength(8)
  })

  it("stops and unloads everything when it is disposed of", async () => {
    const context = (Howler.ctx = new FakeContext(true))
    sounds = createSounds()
    sounds.play("bell")
    sounds.dispose()
    context.unblock()
    await setHidden(true)
    await setHidden(false)
    expect(Howl.started).toEqual([])
    expect(Howl.all.map(({ isUnloaded }) => isUnloaded)).toEqual(
      Array(62).fill(true),
    )
  })
})
