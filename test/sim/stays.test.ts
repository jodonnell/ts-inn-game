import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import type { Guest } from "@/src/sim/state"
import { happinessOf, stayOf } from "@/src/sim/stays"
import { gameWith } from "../ui/inn"

/** Settled in, with nothing to tell of it. */
const guest: Guest = {
  ...{ ...gameWith({}).guests[0], plan: "stay", room: "room-3", waited: 0 },
}
/** They could choose, and this is what they chose. */
const chosen = { asked: true, room: "room-1" }

describe("how the stay of a guest went", () => {
  it("is four stars for a room that was ready", () => {
    expect(stayOf(guest)).toEqual({ stars: 4, reasons: [] })
  })

  it("isn't known before they have settled in", () => {
    const plans = ["wait", "walk", "inspect", "return", "complain"] as const
    for (const plan of plans) expect(stayOf({ ...guest, plan })).toBeNull()
  })

  it("is a star more if they could choose, and got that room", () => {
    expect(stayOf({ ...guest, ...chosen })).toEqual({
      ...{ stars: 5, reasons: ["couldChoose"] },
    })
  })

  it.each(["bed", "floor", "both"] as const)(
    "is two stars less if they had to complain of the %s",
    (wrong) => {
      expect(stayOf({ ...guest, wrong })).toEqual({
        ...{ stars: 2, reasons: [wrong] },
      })
    },
  )

  it("is a star less after a long wait, and not just short of one", () => {
    const { longWaitSteps } = CONFIG
    expect(stayOf({ ...guest, waited: longWaitSteps })).toEqual({
      ...{ stars: 3, reasons: ["longWait"] },
    })
    expect(stayOf({ ...guest, waited: longWaitSteps - 1 })?.stars).toBe(4)
  })

  it("is a star less, once, if they were ignored while they talked", () => {
    expect(stayOf({ ...guest, ignored: true })).toEqual({
      ...{ stars: 3, reasons: ["ignored"] },
    })
    const ignored = { ...CONFIG.stars, ignored: -2 }
    expect(
      stayOf({ ...guest, ignored: true }, { ...CONFIG, stars: ignored })?.stars,
    ).toBe(2)
  })

  it("has cookies make up for a star that something cost them, and no more", () => {
    const cookies = true
    const { stars } = CONFIG.innShop.deskCookies
    expect(stars).toBe(1)
    // Nobody gives more stars only for that.
    expect(stayOf({ ...guest, cookies })).toEqual({ stars: 4, reasons: [] })
    expect(stayOf({ ...guest, cookies, ignored: true })).toEqual({
      ...{ stars: 4, reasons: ["ignored", "cookies"] },
    })
    // Two small things cost one star, and are made up for by it.
    const twice = { ignored: true, sawLitter: true } as const
    expect(stayOf({ ...guest, cookies, ...twice })?.stars).toBe(4)
    const thrice = { ...twice, lateWish: true } as const
    expect(stayOf({ ...guest, cookies, ...thrice })?.stars).toBe(3)
    // What pleases them still counts in full.
    const pleased = { ignored: true, madeUp: true } as const
    expect(stayOf({ ...guest, ...pleased })?.stars).toBe(4)
    expect(stayOf({ ...guest, cookies, ...pleased })?.stars).toBe(5)
  })

  it("loses a star for every two small things that bothered them, from the first on", () => {
    const small = ["ignored", "sawLitter", "lateWish", "doorLeftOpen"] as const
    const starsAfter = (count: number) =>
      stayOf({
        ...guest,
        ...Object.fromEntries(small.slice(0, count).map((of) => [of, true])),
      })?.stars
    expect([0, 1, 2, 3, 4].map(starsAfter)).toEqual([4, 3, 3, 2, 2])
  })

  it("still tells of each small thing, also of one that cost no more", () => {
    const { reasons } = stayOf({ ...guest, ignored: true, sawLitter: true })!
    expect(reasons).toEqual(["ignored", "sawLitter"])
  })

  it("loses all that something bad costs, besides the small things", () => {
    const { ready, woken } = CONFIG.stars
    const small = { ignored: true, sawLitter: true } as const
    const bothered = { ...guest, woken: 1, ...small }
    expect(happinessOf(bothered)).toBe(ready + woken - 1)
  })

  it("minds cobwebs and broken floorboards as one thing, and tells of both", () => {
    const shabby = { ...guest, sawCobwebs: true, sawBrokenFloor: true } as const
    expect(stayOf(shabby)).toEqual({
      ...{ stars: 3, reasons: ["sawCobwebs", "sawBrokenFloor"] },
    })
    // So one more small thing doesn't cost another star yet, but two do.
    expect(stayOf({ ...shabby, ignored: true })?.stars).toBe(3)
    expect(stayOf({ ...shabby, ignored: true, lateWish: true })?.stars).toBe(2)
  })

  it("is a star less if they saw something lying on the floor", () => {
    expect(stayOf({ ...guest, sawLitter: true })).toEqual({
      ...{ stars: 4 + CONFIG.stars.sawLitter, reasons: ["sawLitter"] },
    })
    expect(CONFIG.stars.sawLitter).toBe(-1)
  })

  it("is far less if they were woken, whether or not somebody came in as well", () => {
    const { ready, woken, disturbed, least } = CONFIG.stars
    expect(woken).toBeLessThan(disturbed)
    const once = { ...guest, woken: 1 }
    expect(stayOf(once)).toEqual({ stars: ready + woken, reasons: ["woken"] })
    expect(stayOf({ ...once, disturbed: true })).toEqual(stayOf(once))
    // Each time counts, and is told once.
    expect(happinessOf({ ...guest, woken: 3 })).toBe(ready + 3 * woken)
    expect(stayOf({ ...guest, woken: 3 })).toEqual({
      ...{ stars: least, reasons: ["woken"] },
    })
  })

  it("has what each is worth in the config", () => {
    const stars = { ready: 3, couldChoose: 1.5, complained: -0.5, longWait: -1 }
    const config = { ...CONFIG, stars: { ...CONFIG.stars, ...stars } }
    const starsOf = (change: Partial<Guest>) =>
      stayOf({ ...guest, ...change }, config)?.stars
    expect([
      starsOf({}),
      starsOf(chosen),
      starsOf({ wrong: "bed" }),
      starsOf({ waited: CONFIG.longWaitSteps }),
    ]).toEqual([3, 4.5, 2.5, 2])
  })

  it("is never less than one star, or more than five", () => {
    const starsWith = (ready: number) =>
      stayOf(guest, { ...CONFIG, stars: { ...CONFIG.stars, ready } })?.stars
    expect([-3, 0, 1, 5, 6].map(starsWith)).toEqual([1, 1, 1, 5, 5])
  })

  it("tells all there is to tell, in the same order", () => {
    const { longWaitSteps } = CONFIG
    const slow = { ...guest, wrong: "both", waited: longWaitSteps } as const
    expect(stayOf(slow)).toEqual({ stars: 1, reasons: ["both", "longWait"] })
    expect(stayOf({ ...slow, ...chosen })).toEqual({
      ...{ stars: 2, reasons: ["couldChoose", "both", "longWait"] },
    })
    expect(stayOf({ ...slow, ...chosen, sawLitter: true })).toEqual({
      ...{
        // The second small thing costs no more.
        stars: 2,
        reasons: ["couldChoose", "both", "longWait", "sawLitter"],
      },
    })
  })

  it("is no better for being asked, if they got another room than they chose", () => {
    const asked = { ...guest, asked: true, room: "room-3" }
    expect(stayOf(asked)).toEqual({ stars: 4, reasons: [] })
    const moved = { ...asked, moved: true, wrong: "both" } as const
    expect(stayOf(moved)).toEqual({ stars: 2, reasons: ["both"] })
  })
})

describe("how happy a guest is", () => {
  const { ready, ignored, complained, least, longWait, most } = CONFIG.stars

  it("is one number that all that happened to them moves, also before they have a room", () => {
    const waiting = { ...guest, plan: "wait", room: null } as const
    expect(happinessOf(waiting)).toBe(ready)
    expect(happinessOf({ ...waiting, ignored: true })).toBe(ready + ignored)
    const slow = { waited: CONFIG.longWaitSteps, wrong: "bed" } as const
    expect(happinessOf({ ...guest, ...slow })).toBe(
      ready + complained + longWait,
    )
  })

  it("is what their stars come from, though it can go further", () => {
    const at = (value: number) => {
      const config = { ...CONFIG, stars: { ...CONFIG.stars, ready: value } }
      return [happinessOf(guest, config), stayOf(guest, config)?.stars]
    }
    expect(at(least - 2)).toEqual([least - 2, least])
    expect(at(most + 2)).toEqual([most + 2, most])
    expect(at(ready)).toEqual([ready, ready])
  })
})
