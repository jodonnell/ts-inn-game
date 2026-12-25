import i18next from "i18next"
import type { Seat } from "@/src/session/claimSeat"
import type { DoorCards } from "@/src/render/innScene"
import type { Clock } from "@/src/sim/clock"
import {
  CONFIG,
  type ExtraId,
  type InnItemId,
  type ItemId,
} from "@/src/sim/config"
import type { LineId, SaidId } from "@/src/sim/dialogue"
import type { Job } from "@/src/sim/jobs"
import type { Finding } from "@/src/sim/state"
import type { Reason } from "@/src/sim/stays"
import type { SaveProblem } from "@/src/save/format"
import type { BringInProblem } from "@/src/session/menu"
import type { RoomProblem } from "@/src/session/room"
import { en } from "./words/en"
import { es } from "./words/es"
import {
  SAVED_GAME_IDS,
  type TapHint,
  type AboutGuest,
  type OtherRoom,
  type CheckedOut,
  type Inspected,
  type Inspecting,
  type RoomName,
  type Undone,
  type ReportId,
  type MortgageId,
  type ShopId,
  type TextId,
  type MenuId,
  type FriendId,
  type Sentences,
  type Language,
} from "./words/language"

export {
  MENU_IDS,
  PROBLEM_IDS,
  SAVE_PROBLEM_IDS,
  CODE_PROBLEM_IDS,
  FRIEND_IDS,
  LONGEST_LETTER,
  LONGEST_SENTENCE,
} from "./words/language"
export type {
  TapHint,
  AboutGuest,
  OtherRoom,
  CheckedOut,
  Inspected,
  Inspecting,
  RoomName,
  Undone,
  TextId,
  MenuId,
} from "./words/language"

export const LOCALES = ["en", "es"] as const
export type Locale = (typeof LOCALES)[number]

const LANGUAGES: Readonly<Record<Locale, Language>> = { en, es }

/** The language to use for one like "es-MX": Spanish, or English for the rest. */
export const localeOf = (language: string | null | undefined): Locale =>
  language?.split("-")[0] === "es" ? "es" : "en"

const twoDigits = (value: number) => String(value).padStart(2, "0")

/** The words for what is in the game's state, in one language. */
export const createWords = (locale: Locale) => {
  const i18n = i18next.createInstance()
  void i18n.init({
    initAsync: false,
    interpolation: { escapeValue: false },
    lng: locale,
    resources: { [locale]: { translation: LANGUAGES[locale] } },
  })
  /** What a guest says, a sentence at a time. */
  const sentences = (id: LineId, { wrong, bill, room }: AboutGuest) => {
    const key = id === "complaint" ? `complaint.${wrong}` : `line.${id}`
    return i18n.t(key, { bill, room, returnObjects: true }) as Sentences
  }
  const weekday = (clock: Pick<Clock, "weekday">) =>
    i18n.t(`weekday.${clock.weekday}`)
  const money = (amount: number) => `$${amount.toLocaleString(locale)}`
  /** All that the health inspector has found, with how many of each. */
  const foundIn = (found: Inspected["found"]) =>
    (Object.entries(found) as [Finding, number][])
      .map(([kind, count]) =>
        count === 1
          ? i18n.t(`finding.${kind}`)
          : i18n.t(`findings.${kind}`, { count: String(count) }),
      )
      .join(", ")
  const dayOfSeason = ({ season, day }: Pick<Clock, "season" | "day">) =>
    i18n.t("dayOfSeason", { season: i18n.t(`season.${season}`), day })
  return {
    sentences,
    /** All that a guest says at once, as the box shows it. */
    line: (id: LineId, about: AboutGuest) => sentences(id, about).join(" "),
    choice: (id: SaidId, other: OtherRoom | null) =>
      i18n.t(`choice.${id}`, { ...other }),
    report: (id: ReportId) => i18n.t(`report.${id}`),
    mortgage: (id: MortgageId) => i18n.t(`mortgage.${id}`),
    /** Money that is to be spent. */
    cost: (amount: number) => (amount > 0 ? `-${money(amount)}` : money(0)),
    /** What is left of it once all the money there is has gone into it. */
    mortgageLeft: (amount: number) =>
      i18n.t("mortgageLeft", { amount: money(amount) }),
    /** What it will be for the next day, which isn't due yet. */
    mortgageTomorrow: (amount: number) =>
      i18n.t("mortgageTomorrow", { amount: money(amount) }),
    bankWrites: () => i18n.t("bankWrites"),
    /** What the bank writes on so many evenings in a row that it isn't paid in full. */
    letter: (evenings: number) => {
      const { letters } = LANGUAGES[locale]
      return letters[Math.min(evenings, letters.length) - 1]
    },
    shop: (id: ShopId) => i18n.t(`shop.${id}`),
    item: (id: ItemId | InnItemId | ExtraId) => i18n.t(`choice.${id}`),
    aboutItem: (id: ItemId | InnItemId) =>
      i18n.t(`aboutItem.${id}`, {
        ...{ ...CONFIG.shop, ...CONFIG.innShop }[id],
        before: CONFIG.coffee.holds,
      }),
    aboutExtra: (id: ExtraId) =>
      i18n.t(`aboutItem.${id}`, { ...CONFIG.maid.extras[id] }),
    /** What is paid for something on each evening. */
    aDay: (amount: number) => i18n.t("aDay", { amount: money(amount) }),
    untilTakenBack: (amount: number) =>
      i18n.t("untilTakenBack", { amount: money(amount) }),
    repairRoom: (room: string) => i18n.t("repairRoom", { room }),
    aboutRepair: () => i18n.t("aboutRepair"),
    /** How much more money something in the shop takes. */
    missing: (amount: number) => i18n.t("missing", { amount: money(amount) }),
    payMortgage: (amount: number) =>
      i18n.t("choice.payMortgage", { amount: money(amount) }),
    reason: (reason: Reason) => i18n.t(`reason.${reason}`),
    stars: (stars: number) => i18n.t("stars", { stars }),
    checkingOut: (room: string) => i18n.t("checkingOut", { room }),
    newAtDesk: () => i18n.t("newAtDesk"),
    checkedOut: (about: CheckedOut) => i18n.t("checkedOut", about),
    inspecting: (list: Inspecting) => {
      const { next } = list
      const where =
        next === null
          ? i18n.t("inspecting.leaving")
          : "room" in next
            ? i18n.t("inspecting.nextRoom", next)
            : i18n.t("inspecting.next", {
                place: i18n.t(`inspecting.${next.place}`),
              })
      const found = foundIn(list.found) || i18n.t("inspecting.nothing")
      return `${i18n.t("inspecting.title")} ${where} ${found}`
    },
    inspected: ({ found, fine }: Inspected) =>
      i18n.t(fine > 0 ? "inspectionFailed" : "inspectionPassed", {
        ...{ found: foundIn(found), fine: money(fine) },
      }),
    stormGotInto: (room: string) => i18n.t("stormGotInto", { room }),
    repaired: (room: string) => i18n.t("repaired", { room }),
    /** By how much somebody paid more than the price, or less, below zero. */
    paidChange: (change: number) =>
      i18n.t(change > 0 ? "paidMore" : "paidLess", {
        amount: money(Math.abs(change)),
      }),
    roomNumber: (room: string) => i18n.t("roomNumber", { room }),
    notMadeUp: ({ isMaster, room, price }: Undone) =>
      i18n.t(isMaster ? "masterNotMadeUp" : "notMadeUp", {
        ...{ room, price: money(price) },
      }),
    binLeft: ({ isMaster, room }: RoomName) =>
      i18n.t(isMaster ? "masterBinLeft" : "binLeft", { room }),
    tap: (hint: TapHint) => {
      if ("thing" in hint) return i18n.t(`${hint.kind}.${hint.thing}`)
      const isOfMaster = "isMaster" in hint && hint.isMaster
      return i18n.t(`${isOfMaster ? "tapMaster" : "tap"}.${hint.kind}`, {
        ...hint,
      })
    },
    /**
     * What the signs on the doors of guest rooms say, a word to a line, and the one at
     * the key of a reserved room.
     */
    doorCards: (): DoorCards => ({
      doNotDisturb: i18n.t("doorCards.doNotDisturb"),
      reserved: i18n.t("doorCards.reserved"),
      makeUpRoom: i18n.t("doorCards.makeUpRoom"),
    }),
    job: (type: Job["type"]) => i18n.t(`job.${type}`),
    working: (type: Job["type"]) => i18n.t(`working.${type}`),
    weekday,
    dayOfSeason,
    date: (clock: Omit<Clock, "night">) =>
      `${weekday(clock)}, ${dayOfSeason(clock)}`,
    money,
    /** Like 05:32, in every language. */
    time: ({ hour, minute }: Pick<Clock, "hour" | "minute">) =>
      `${twoDigits(hour)}:${twoDigits(minute)}`,
    guest: () => i18n.t("guest"),
    /** Goes before the key that is held. */
    hold: () => i18n.t("hold"),
    /** A job with some work done that nobody is working on. */
    unfinished: () => i18n.t("unfinished"),
    talking: () => i18n.t("talking"),
    chomp: () => i18n.t("chomp"),
    bang: () => i18n.t("bang"),
    /** Over a player whose window is gone. */
    away: () => i18n.t("away"),
    /** Over a player who is in bed. */
    asleep: () => i18n.t("asleep"),
    bedtime: () => i18n.t("bedtime"),
    /** Said to who is in bed, while the other player is still up. */
    bedWaiting: (name: string) =>
      i18n.t(name ? "bedWaitingFor" : "bedWaiting", { name }),
    getUp: () => i18n.t("getUp"),
    needsWebGL: () => i18n.t("needsWebGL"),
    /** The window of the player in the other seat isn't there. */
    waitingFor: (seat: Seat) => i18n.t("waitingFor", { seat, own: 3 - seat }),
    /** Another window plays as this one's player. */
    taken: (seat: Seat) => i18n.t("taken", { seat }),
    /** The two windows have different versions of the game. */
    otherVersion: () => i18n.t("otherVersion"),
    /** Nothing has come from the window that runs the game for a while. */
    lost: () => i18n.t("lost"),
    menu: (id: MenuId) => i18n.t(`menu.${id}`),
    /** When this version of the game was made, on the player's own clock. */
    builtAt: (time: Date) =>
      i18n.t("builtAt", {
        when: time.toLocaleString(locale, {
          dateStyle: "medium",
          timeStyle: "short",
        }),
      }),
    /** `isSaved` is of the game that it ended, for who was in one. */
    problem: (problem: RoomProblem, isSaved?: boolean) => {
      const ended = SAVED_GAME_IDS.find((id) => id === problem)
      if (!ended || isSaved === undefined) return i18n.t(`problem.${problem}`)
      return i18n.t(`${isSaved ? "saved" : "unsaved"}.${ended}`)
    },
    saveProblem: (problem: SaveProblem) => i18n.t(`saveProblem.${problem}`),
    codeProblem: (problem: BringInProblem) => i18n.t(`codeProblem.${problem}`),
    /** Says it of "your friend" if they gave no name. */
    friend: (id: FriendId, name: string) =>
      i18n.t(`friend.${id}`, {
        name:
          name ||
          i18n.t(id === "waitingFor" ? "menu.yourFriend" : "menu.someone"),
      }),
    /** Skips the opening scene. */
    skip: () => i18n.t("skip"),
    /** What the manager shouts at the bell, from bed. */
    shout: () => i18n.t("shout"),
    /** What one of the staff texts them then. */
    text: (id: TextId) => i18n.t(`text.${id}`),
    /** Another player hasn't asked to skip it yet, or has when this one hasn't. */
    skipWaiting: (name: string) =>
      i18n.t(name ? "skipWaitingFor" : "skipWaiting", { name }),
    skipWaitedFor: (name: string) =>
      i18n.t(name ? "skipWaitedForBy" : "skipWaitedFor", { name }),
  }
}

export type Words = ReturnType<typeof createWords>
