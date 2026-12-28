import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/check"
import { goOut } from "@/src/game/sim/leaving"
import { HEARTS } from "@/src/game/sim/people"
import type { WholeState } from "@/src/game/sim/state"
import { NO_ROUNDS, roundsOf } from "@/src/outside/combat/sim/raid/kit"
import { DAY } from "@/src/outside/town/sim/hours"
import { NIGHT } from "@/src/outside/town/sim/numbers"
import { packOf } from "@/src/outside/town/sim/packing"
import { innWorld } from "@/src/sim/rooms"
import { doing } from "../../outside/combat/sim/yard/play"
import { after, atTime, begun, hidden, until, withTown } from "./days"

/* What is true of each player on both sides of the front door is in one place. */

const PLAYERS = ["ann", "bob"]
const evening = atTime(begun(PLAYERS), DAY.evening)
const out = hidden(evening)
const sent = (state: WholeState) =>
  stateOf(JSON.parse(JSON.stringify(state)), innWorld)

describe("what is known of each player", () => {
  it("is where they are, their hearts, and what they have to fight with", () => {
    const { people } = evening.town!
    expect(Object.keys(people)).toEqual(PLAYERS)
    for (const id of PLAYERS)
      expect(people[id]).toEqual({
        ...{ at: "inn", hearts: HEARTS },
        ...{ arms: [], rounds: NO_ROUNDS },
      })
  })

  it("is in the street what they have there", () => {
    const armed = withTown(evening, { packs: { ann: packOf(["shotgun"]) } })
    const { yard, town } = goOut(armed, armed.town!)
    for (const id of PLAYERS) {
      const fighter = yard!.fighters[id]
      expect(town!.people[id]).toEqual({
        ...{ at: "street", hearts: fighter.hearts },
        ...{ arms: id === "ann" ? ["shotgun"] : [], rounds: roundsOf(fighter) },
      })
    }
  })

  it("goes along with what becomes of them there", () => {
    const { ann } = out.yard!.fighters
    const shot = after(out, 10, { ann: doing({ aim: ann.aim, fires: true }) })
    const rounds = roundsOf(shot.yard!.fighters.ann)
    expect(rounds.cartridges).toBeLessThan(roundsOf(ann).cartridges)
    expect(shot.town!.people.ann.rounds).toEqual(rounds)
    // Of who does nothing, nothing is new.
    expect(shot.town!.people.bob).toBe(out.town!.people.bob)
  })

  it("has their hearts go out with them", () => {
    const { people } = evening.town!
    const ann = { ...people.ann, hearts: HEARTS + 1 }
    const { yard } = goOut(evening, {
      ...evening.town!,
      people: { ...people, ann },
    })
    expect(yard!.fighters.ann.hearts).toBe(HEARTS + 1)
  })

  it("is that they are home again and well, whatever became of them", () => {
    const down = { since: out.step, helped: 0 }
    const { fighters } = out.yard!
    const fallen: WholeState = {
      ...out,
      yard: {
        ...out.yard!,
        fighters: {
          ann: { ...fighters.ann, hearts: 0, down },
          bob: { ...fighters.bob, hearts: 0, down },
        },
      },
    }
    const home = until(fallen, ({ yard }) => !yard, {}, NIGHT.lost + 5)
    expect(home.town!.people).toEqual(evening.town!.people)
  })
})

describe("the state of it", () => {
  const { yard, town } = out
  const without = <T>(all: Readonly<Record<string, T>>, id: string) =>
    Object.fromEntries(Object.entries(all).filter(([each]) => each !== id))
  /** With only one of them out there. */
  const one: WholeState = {
    ...out,
    yard: { ...yard!, fighters: without(yard!.fighters, "bob") },
    town: {
      ...town!,
      people: { ...town!.people, bob: evening.town!.people.bob },
      night: { ...town!.night!, packs: without(town!.night!.packs, "bob") },
    },
  }

  it("can be that one is out and the other isn't", () => {
    expect(sent(out)).toEqual(out)
    expect(sent(one)).toEqual(one)
  })

  it("is wrong if somebody is in two places, or in none", () => {
    const { people } = town!
    // At the inn by what is known of them, but out there too
    const inn = { ...people, bob: { ...people.bob, at: "inn" as const } }
    expect(sent(withTown(out, { people: inn }))).toBeNull()
    // The other way round
    expect(sent(withTown(one, { people }))).toBeNull()
    expect(sent(withTown(out, { people: without(people, "bob") }))).toBeNull()
    const { night } = one.town!
    expect(sent(withTown(out, { night }))).toBeNull()
    // Nobody is out there, but there is a night.
    const nobody = { ...yard!, fighters: {} }
    const all = { ...evening.town!, night: { ...night!, packs: {} } }
    expect(sent({ ...out, yard: nobody, town: all })).toBeNull()
  })
})
