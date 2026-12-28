import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/check"
import { RESIDENT_TRIALS } from "@/src/game/sim/tryResidents"
import { NO_INPUT } from "@/src/shared/sim/input"
import { innWorld } from "@/src/sim/rooms"
import { offersOf } from "@/src/game/sim/bench"
import { actOf, canBuy } from "@/src/game/sim/acts"
import { TOWN_CONFIG as CONFIG } from "@/src/game/sim/config"
import { isAtIt, nextToFind } from "@/src/game/sim/residents"
import { MADE_BY_ARMORER } from "@/src/outside/town/sim/gives"
import { RESCUED } from "@/src/outside/town/sim/place"
import type { WholeState } from "@/src/game/sim/state"
import { after, until } from "./days"

/* The games that begin next to what those who live at the inn are about. */

/** Who has a room for good. */
const housedIn = ({ livedIn = {} }: WholeState): readonly string[] =>
  Object.values(livedIn)
const holds = { ...NO_INPUT, interactPressed: true, interactHeld: true }

describe.each([[["ann"]], [["ann", "bob"]]])("for %j", (players) => {
  it.each(
    (["armorer", "sally"] as const).flatMap((who) =>
      ([undefined, "old"] as const).map((map) => [who, map] as const),
    ),
  )(
    "has everybody beside the %s, who can be freed at once (%s)",
    (who, map) => {
      const begins = RESIDENT_TRIALS[`town-${who}`](innWorld, {
        ...{ seed: 5, players, ...(map && { map }) },
      })
      expect(stateOf(begins, innWorld)).not.toBeNull()
      expect(begins.town!.night!.captive).toMatchObject({
        ...{ who, does: "waits" },
      })
      for (const id of players)
        until(
          begins,
          ({ town }) => town!.night!.captive!.does === "follows",
          { [id]: holds },
          200,
        )
    },
  )

  it("has all whom one can find live at the inn, with their work before them", () => {
    const begins = RESIDENT_TRIALS["town-staff"](innWorld, {
      ...{ seed: 5, players },
    })
    expect(stateOf(begins, innWorld)).not.toBeNull()
    expect(nextToFind(begins.town!)).toBeUndefined()
    expect(housedIn(begins).toSorted()).toEqual(RESCUED.toSorted())
    // For two guests at least
    const left = Object.keys(begins.keys).filter(
      (room) => !begins.closedRooms.includes(room) && !begins.livedIn?.[room],
    )
    expect(left.length).toBeGreaterThan(1)
    expect(begins.guests.some(({ room }) => room !== null)).toBe(true)
    for (const who of RESCUED) expect(isAtIt(begins, who, CONFIG)).toBe(true)
    const seen = new Set<string>()
    const all = until(
      begins,
      ({ maid, handyman, cleaners, town }) => {
        if (maid.here?.busy) seen.add("sally")
        if (handyman?.here?.busy) seen.add("lyle")
        if (cleaners?.ramona?.here?.busy) seen.add("ramona")
        if (town!.breakfast?.set) seen.add("auguste")
        return seen.size === 4
      },
      ...([{}, 3000] as const),
    )
    expect(stateOf(all, innWorld)).not.toBeNull()
  })

  it("has both live at the inn, at work, and what they make at hand", () => {
    const begins = RESIDENT_TRIALS["town-residents"](innWorld, {
      ...{ seed: 5, players },
    })
    expect(stateOf(begins, innWorld)).not.toBeNull()
    for (const who of ["armorer", "baker"] as const)
      expect(isAtIt(begins, who, CONFIG)).toBe(true)
    expect(canBuy(begins, MADE_BY_ARMORER[0])).toBe(true)
    // A broken one, to have it mended
    for (const id of players) expect(begins.town!.people[id].blue).toBe(0)
    const later = after(begins, 200)
    expect(stateOf(later, innWorld)).not.toBeNull()
    expect(later.town!.bread?.loaves).toBeGreaterThan(0)
  })

  it("has the armorer make all kinds of things for whoever begins there", () => {
    const begins = RESIDENT_TRIALS["town-guns"](innWorld, {
      ...{ seed: 5, players },
    })
    expect(stateOf(begins, innWorld)).not.toBeNull()
    const both = Object.fromEntries(players.map((id) => [id, holds]))
    const open = after(begins, 1, both)
    for (const id of players) {
      expect(open.town!.looks?.[id]?.maker).toBe("armorer")
      const offers = offersOf(innWorld, open, id, CONFIG)
      expect(offers[0].kind).toBe("mend")
      const guns = offers.flatMap((each) =>
        each.kind === "step" ? [each.gun] : [],
      )
      expect(guns).toEqual(["pistol", "knife", "shotgun", "nailer"])
      for (const { kind, lacks } of offers)
        if (kind !== "rounds") expect(lacks).toBeNull()
      expect(offers.some(({ isAgain }) => isAgain)).toBe(true)
    }
  })

  it("has nothing lie about there that E would be for", () => {
    for (let seed = 1; seed <= 15; seed += 1) {
      const begins = RESIDENT_TRIALS["town-guns"](innWorld, { seed, players })
      for (const player of begins.players)
        expect(actOf(innWorld, begins, player, CONFIG)?.kind).toBe("bench")
    }
  })
})
