import { TOWN_CONFIG } from "@/src/game/sim/config"
import { isOut } from "@/src/game/sim/people"
import type { WholeState } from "@/src/game/sim/state"
import { putAllAway } from "@/src/game/sim/storeroom"
import { pickedOf } from "@/src/game/sim/tonight"
import { LOOT } from "@/src/outside/town/sim/gives"
import type { FightingInput } from "@/src/outside/combat/sim/yard/input"
import { NO_INPUT } from "@/src/shared/sim/input"
import { dayOf, minutesIntoDay, timeOf } from "@/src/sim/clock"
import { inputFor } from "@/test/game/sim/openingPlayer"
import { Bot, type Habits } from "./bot"
import { innkeeping, type Goes } from "./innkeeping"
import {
  canSaveOne,
  hasIn,
  knowsOfCaptive,
  lacksOf,
  toBuildWith,
} from "./lacks"
import { madeNext } from "./making"
import { Goer, type Style } from "./street"
import { surplusOf } from "./surplus"
import type { Team } from "./team"
import { actAt, dinnerOf } from "./townHelps"

/* Somebody who plays all of a game with a town: the opening, the days at the inn, and the trips. */

export type Kind = Readonly<{
  habits: Habits
  goes: Goes
  style: Style
}>

export class Keeper {
  private readonly bot: Bot
  private readonly goer: Goer
  private outOn = -1
  private times = 0
  private wasOut = false

  constructor(
    readonly id: string,
    private readonly isFirst: boolean,
    private readonly kind: Kind,
    seed: number,
    team: Team,
  ) {
    const more = innkeeping(kind.goes, () => this.times)
    this.bot = new Bot(kind.habits, seed, TOWN_CONFIG, id, team, more)
    this.goer = new Goer(id, kind.style)
  }

  get spent() {
    return this.bot.spent
  }
  set spent(all) {
    this.bot.spent = all
  }
  get failed() {
    return this.bot.failed
  }
  get isIdle() {
    return this.bot.isIdle
  }
  describe(state: WholeState): string {
    return this.bot.describe(state)
  }

  play(state: WholeState): FightingInput {
    const { id } = this
    const town = state.town!
    if (town.opening) return inputFor(state, id, this.isFirst)
    const day = dayOf(timeOf(state, TOWN_CONFIG), TOWN_CONFIG)
    if (day !== this.outOn) [this.outOn, this.times] = [day, 0]
    if (isOut(state, id)) {
      if (!this.wasOut) this.setsOut(state)
      this.wasOut = true
      return this.goer.play(state)
    }
    if (this.wasOut) this.bot.comesBack()
    this.wasOut = false
    if (town.looks?.[id]) return this.atChest(state)
    const act = actAt(state, id)
    if (act?.kind === "event" && act.act.does === "clean")
      return { ...NO_INPUT, interactHeld: true }
    return this.bot.play(state, () => null)
  }

  private setsOut(state: WholeState) {
    this.times += 1
    const { wants, isDire } = lacksOf(state, this.kind.goes)
    const minute = minutesIntoDay(timeOf(state, TOWN_CONFIG), TOWN_CONFIG)
    const town = state.town!
    const needs = toBuildWith(state)
    const { stray } = town.night!
    const freesThem =
      stray !== undefined ||
      (!isDire &&
        knowsOfCaptive(town) &&
        canSaveOne(state) &&
        this.outOn >= 1 &&
        minute > 8 * 60)
    // What matters most, and no more than fits into a short trip
    const first = [...new Set(wants)].slice(0, 3)
    this.goer.sets({
      wants: wants.filter((each) => first.includes(each)),
      ...{ freesThem, looks: isDire ? 0 : 1 },
      uses: LOOT.filter((what) => (needs[what] ?? 0) > hasIn(town, what)),
    })
  }

  /** All goes into the chest, or to a guest what the inn has no use for. The armorer makes what they lack. */
  private atChest(state: WholeState): FightingInput {
    const says = (choice: string) => ({ ...NO_INPUT, choice })
    // One press after another
    if (state.step % 5 !== 0) return NO_INPUT
    const town = state.town!
    const { buyer, maker, stove } = town.looks![this.id]
    if (stove) {
      const dish = dinnerOf(state)
      return says(
        dish === pickedOf(state, TOWN_CONFIG) ? "leave" : `dinner ${dish}`,
      )
    }
    if (maker !== undefined) return says(madeNext(state, this.id) ?? "leave")
    if (buyer === undefined)
      return putAllAway(town, this.id) === town ? says("leave") : says("all")
    return says(surplusOf(state, this.id)[0] ?? "leave")
  }
}
