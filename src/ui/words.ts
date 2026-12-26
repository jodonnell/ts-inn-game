import i18next from "i18next"
import type { BankLetter, LetterId } from "@/src/sim/stories/letters"
import type { Seat } from "@/src/session/claimSeat"
import type { DoorCards } from "@/src/render/innScene"
import { weekdayOf, type Clock } from "@/src/sim/clock"
import { isBedId, roomOfBed } from "@/src/sim/betterBeds"
import {
  CONFIG,
  type BedId,
  type ExtraId,
  type InnItemId,
  type ItemId,
} from "@/src/sim/config"
import type { LineId, SaidId } from "@/src/sim/dialogue"
import type { Job } from "@/src/sim/jobs"
import type { Finding, MenuId as KitchenMenuId } from "@/src/sim/state"
import { innWith, innWorld } from "@/src/sim/rooms"
import type { Stock } from "@/src/sim/junk"
import type { Missing, ShelfId } from "@/src/sim/shop"
import type { Reason } from "@/src/sim/stays"
import type { Forecast } from "@/src/sim/weather"
import type { OthersHud } from "./hud/evening"
import type { WeddingNews } from "./hud/news"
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
  type Leaving,
  type ReportId,
  type MortgageId,
  type HandId,
  type LyleId,
  type LyleNews,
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
  LyleNews,
  Inspected,
  Inspecting,
  RoomName,
  Undone,
  Leaving,
  TextId,
  MenuId,
} from "./words/language"

export const LOCALES = ["en", "es"] as const
export type Locale = (typeof LOCALES)[number]

const LANGUAGES: Readonly<Record<Locale, Language>> = { en, es }

/** By whose rules things are listed: without a comma before the last. */
const LISTS: Readonly<Record<Locale, string>> = { en: "en-GB", es: "es" }

/** The language to use for one like "es-MX": Spanish, or English for the rest. */
export const localeOf = (language: string | null | undefined): Locale =>
  language?.split("-")[0] === "es" ? "es" : "en"

/** The number that a thing for the inn changes, as it is without it. */
const BEFORE: Readonly<Partial<Record<ItemId | InnItemId, number>>> = {
  longCord: CONFIG.phone.cordTiles,
  biggerBins: CONFIG.binHolds,
  doormat: CONFIG.mudPatches,
  spareLinen: CONFIG.linen.spares,
  bigCoffeeMachine: CONFIG.coffee.holds,
}

const twoDigits = (value: number) => String(value).padStart(2, "0")
const timeOf = ({ hour, minute }: Pick<Clock, "hour" | "minute">) =>
  `${twoDigits(hour)}:${twoDigits(minute)}`

/** The number of a guest room, also of one that is still to be built. */
const labelOf = (room: string) =>
  innWith(Object.keys(innWorld.wings ?? {})).guestRooms[room].keySlot.label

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
  const sentences = (id: LineId, { wrong, ...about }: AboutGuest) => {
    const key = id === "complaint" ? `complaint.${wrong}` : `line.${id}`
    return i18n.t(key, { ...about, returnObjects: true }) as Sentences
  }
  const weekday = (clock: Pick<Clock, "weekday">) =>
    i18n.t(`weekday.${clock.weekday}`)
  const money = (amount: number) => `$${amount.toLocaleString(locale)}`
  /** How much there is of wood and of metal, but for what there is none of. */
  const stockIn = ({ wood, metal }: Stock) =>
    Object.entries({ wood, metal })
      .filter(([, amount]) => amount > 0)
      .map(([of, amount]) => i18n.t(`stock.${of as keyof Stock}`, { amount }))
  const lists = new Intl.ListFormat(LISTS[locale])
  const listOf = (all: readonly string[]) => lists.format(all)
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
    /** What a player says, with the room that it names, if any. */
    choice: (id: SaidId, other: OtherRoom | null) =>
      i18n.t(`choice.${id}`, { ...other }),
    report: (id: ReportId) => i18n.t(`report.${id}`),
    mortgage: (id: MortgageId) => i18n.t(`mortgage.${id}`),
    /** Money that is to be had. */
    gain: (amount: number) => `+${money(amount)}`,
    /** Money that is to be spent. */
    cost: (amount: number) => (amount > 0 ? `-${money(amount)}` : money(0)),
    /** What is left of it once as much as can be has been paid of it. */
    mortgageLeft: (amount: number) =>
      i18n.t("mortgageLeft", { amount: money(amount) }),
    /** What the inn has then, although it owes the bank more. */
    bankLeaves: (amount: number) =>
      i18n.t("bankLeaves", { amount: money(amount) }),
    /** The same in the shop, over the money. */
    inDebt: (amount: number) => i18n.t("inDebt", { amount: money(amount) }),
    /** What it will be for the next day, which isn't due yet. */
    mortgageTomorrow: (amount: number) =>
      i18n.t("mortgageTomorrow", { amount: money(amount) }),
    /** What the weather of the next day will be. */
    forecast: (id: Forecast) => i18n.t(`forecast.${id}`),
    bankWrites: () => i18n.t("bankWrites"),
    /** What the bank writes, and how it signs that. */
    letter: ({
      id,
      day,
      isSigned,
    }: BankLetter): Language["bankLetters"][LetterId] => {
      const { bankLetters } = LANGUAGES[locale]
      const { text, signed } = bankLetters[id]
      const on = day === undefined ? "" : weekday({ weekday: weekdayOf(day) })
      return {
        text: text.replace("{{day}}", on),
        signed: isSigned ? bankLetters.afterBooks.signed : signed,
      }
    },
    shop: (id: ShopId) => i18n.t(`shop.${id}`),
    shelf: (id: ShelfId) => i18n.t(`shelf.${id}`),
    shelfPage: (id: ShelfId, at: Readonly<{ page: number; pages: number }>) =>
      i18n.t("shelfPage", { shelf: i18n.t(`shelf.${id}`), ...at }),
    shelfWithNews: (id: ShelfId) =>
      i18n.t("shelfWithNews", { shelf: i18n.t(`shelf.${id}`) }),
    item: (id: ItemId | InnItemId | BedId | ExtraId) =>
      isBedId(id)
        ? i18n.t("betterBed", {
            room: labelOf(roomOfBed(id)),
          })
        : i18n.t(`choice.${id}`),
    aboutItem: (id: ItemId | InnItemId | BedId) =>
      isBedId(id)
        ? i18n.t("aboutBetterBed", { perNight: CONFIG.betterBed.perNight })
        : i18n.t(`aboutItem.${id}`, {
            ...{ ...CONFIG.shop, ...CONFIG.innShop }[id],
            before: BEFORE[id],
          }),
    /** Something for the kitchen's menu: what it is called, and what it does. */
    kitchenMenu: (id: KitchenMenuId) => ({
      name: i18n.t(`kitchenMenu.${id}.name`),
      short: i18n.t(`kitchenMenu.${id}.short`),
      about: i18n.t(`kitchenMenu.${id}.about`),
    }),
    menuAfter: (name: string) => i18n.t("menuAfter", { name }),
    aboutExtra: (id: ExtraId) =>
      i18n.t(`aboutItem.${id}`, { ...CONFIG.maid.extras[id] }),
    /** What is paid for something on each evening. */
    aDay: (amount: number) => i18n.t("aDay", { amount: money(amount) }),
    untilTakenBack: (amount: number) =>
      i18n.t("untilTakenBack", { amount: money(amount) }),
    lyle: (id: LyleId) => i18n.t(`lyle.${id}`),
    /** Who cleans a wing, or the chef: their name, and what they do or for how much they do it. */
    hand: (id: HandId, isHired: boolean, perDay: number) => ({
      name: i18n.t(`hands.${id}.name`),
      about: isHired
        ? i18n.t(`hands.${id}.untilLetGo`, { amount: money(perDay) })
        : i18n.t(`hands.${id}.about`),
    }),
    untilLetGo: (amount: number) =>
      i18n.t("untilLetGo", { amount: money(amount) }),
    /** What he says of one day is the same for everybody, and mostly not that of the last. */
    lyleExcuse: ({ turnsUp, day, isTrue }: LyleNews) => {
      const { lyleExcuses } = LANGUAGES[locale]
      const excuses = lyleExcuses[isTrue ? "isTrue" : turnsUp]
      return excuses[day % excuses.length]
    },
    wing: () => i18n.t("wing"),
    aboutWing: (
      about: Readonly<Record<"rooms" | "boarded" | "days", number>>,
    ) => i18n.t("aboutWing", about),
    /** The same for a floor above. */
    floor: () => i18n.t("floor"),
    aboutFloor: (
      about: Readonly<Record<"rooms" | "boarded" | "days", number>>,
    ) => i18n.t("aboutFloor", about),
    repairRoom: (room: string) => i18n.t("repairRoom", { room }),
    aboutRepair: () => i18n.t("aboutRepair"),
    /** The wood and metal that something takes. */
    needs: (stock: Stock) => listOf(stockIn(stock)),
    /** All there is of both. */
    stock: ({ wood, metal }: Stock) =>
      listOf([
        i18n.t("stock.wood", { amount: wood }),
        i18n.t("stock.metal", { amount: metal }),
      ]),
    aboutSale: (sells: Stock) =>
      i18n.t("aboutSale", { stock: listOf(stockIn(sells)) }),
    /** How much more something in the shop takes: money, wood and metal. */
    missing: ({ money: amount, ...stock }: Missing) =>
      i18n.t("missing", {
        amount: listOf([
          ...(amount > 0 ? [money(amount)] : []),
          ...stockIn(stock),
        ]),
      }),
    payMortgage: (amount: number) =>
      i18n.t("choice.payMortgage", { amount: money(amount) }),
    reason: (reason: Reason) => i18n.t(`reason.${reason}`),
    stars: (stars: number) => i18n.t("stars", { stars }),
    reviewer: () => i18n.t("review"),
    review: (stars: number) => i18n.t(`reviews.${stars as 1 | 2 | 3 | 4 | 5}`),
    taxiWaits: (room: string) => i18n.t("taxiWaits", { room }),
    checkingOut: (room: string) => i18n.t("checkingOut", { room }),
    luggageDown: (room: string) => i18n.t("luggageDown", { room }),
    skunkIn: (where: "street" | "inn") => i18n.t(`skunkIn.${where}`),
    shoeWaitedFor: () => i18n.t("shoeWaitedFor"),
    motherWaitedFor: () => i18n.t("motherWaitedFor"),
    motherOnFloor: () => i18n.t("motherOnFloor"),
    bobKnocks: () => i18n.t("bobKnocks"),
    bobLies: () => i18n.t("bobLies"),
    bobWrote: () => i18n.t("bobWrote"),
    eatsInKitchen: () => i18n.t("eatsInKitchen"),
    waitsInLobby: () => i18n.t("waitsInLobby"),
    tips: (amount: number) => i18n.t("tips", { amount: money(amount) }),
    newAtDesk: () => i18n.t("newAtDesk"),
    fedUpAtDesk: () => i18n.t("fedUpAtDesk"),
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
      return `${i18n.t(list.isFromBank ? "inspecting.bank" : "inspecting.title")} ${where} ${found}`
    },
    inspected: ({ found, fine }: Inspected) =>
      i18n.t(fine > 0 ? "inspectionFailed" : "inspectionPassed", {
        ...{ found: foundIn(found), fine: money(fine) },
      }),
    stormGotInto: (room: string) => i18n.t("stormGotInto", { room }),
    /** To who can't see that it was the numbers of the guest rooms. */
    clatter: () => i18n.t("clatter"),
    repaired: (room: string) => i18n.t("repaired", { room }),
    wingNew: () => i18n.t("wingNew"),
    floorNew: () => i18n.t("floorNew"),
    kitchenNew: () => i18n.t("kitchenNew"),
    barNew: () => i18n.t("barNew"),
    cellarNew: () => i18n.t("cellarNew"),
    /** What a wedding in the lobby still needs, or what has come of it. */
    wedding: (news: WeddingNews) => {
      switch (news.is) {
        case "planned": {
          const { hour, minute, needs } = news
          return i18n.t(needs.length > 0 ? "weddingNeeds" : "weddingReady", {
            time: `${twoDigits(hour)}:${twoDigits(minute)}`,
            needs: needs
              .map((each) => i18n.t(`weddingNeed.${each}`))
              .join(", "),
          })
        }
        case "ringLost":
          return i18n.t("weddingRingLost")
        case "wed":
          return i18n.t("weddingTip", { amount: money(news.amount) })
        case "off":
          return i18n.t("weddingOff", { amount: money(news.amount) })
      }
    },
    clocksBack: () => i18n.t("clocksBack"),
    fireFed: () => i18n.t("fireFed"),
    /** By how much somebody paid more than the price, or less, below zero. */
    paidChange: (change: number) =>
      i18n.t(change > 0 ? "paidMore" : "paidLess", {
        amount: money(Math.abs(change)),
      }),
    roomNumber: (room: string) => i18n.t("roomNumber", { room }),
    notMadeUp: ({ isMaster, room, price, lacks }: Undone) =>
      i18n.t(isMaster ? "masterNotMadeUp" : "notMadeUp", {
        ...{ room, price: money(price) },
        lacks: lacks.map((each) => i18n.t(`lack.${each}`)).join(", "),
      }),
    binLeft: ({ isMaster, room }: RoomName) =>
      i18n.t(isMaster ? "masterBinLeft" : "binLeft", { room }),
    truckComes: (at: Pick<Clock, "hour" | "minute">) =>
      i18n.t("truckComes", { time: timeOf(at) }),
    leaves: ({ isMaster, room, about }: Leaving) =>
      i18n.t(isMaster ? "masterLeaves" : "leaves", {
        ...{ room, about: money(about) },
      }),
    leavingBrings: (all: number) =>
      i18n.t("leavingBrings", { all: money(all) }),
    forTrain: (guests: number) => i18n.t("forTrain", { guests }),
    tap: (hint: TapHint) => {
      if ("into" in hint) return i18n.t(`tidyAllAway.${hint.into}`)
      if (hint.kind === "turn")
        // Only what has several steps is ever turned.
        return i18n.t(`turn.${hint.course as "pancakes" | "soup"}`)
      if (hint.kind === "fill") return i18n.t(`fill.${hint.filling}`)
      if ("vessel" in hint) return i18n.t(`panTap.${hint.vessel}.${hint.kind}`)
      if ("thing" in hint) return i18n.t(`${hint.kind}.${hint.thing}`)
      const isOfMaster = "isMaster" in hint && hint.isMaster
      return i18n.t(`${isOfMaster ? "tapMaster" : "tap"}.${hint.kind}`, {
        ...hint,
        ...("course" in hint && { dish: i18n.t(`dish.${hint.course}`) }),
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
      opens: LANGUAGES[locale].doorCards.opens,
    }),
    job: (type: Job["type"]) => i18n.t(`job.${type}`),
    working: (type: Job["type"]) => i18n.t(`working.${type}`),
    weekday,
    dayOfSeason,
    date: (clock: Omit<Clock, "night">) =>
      `${weekday(clock)}, ${dayOfSeason(clock)}`,
    money,
    /** Like 05:32, in every language. */
    time: timeOf,
    guest: () => i18n.t("guest"),
    /** Goes before the key that is held. */
    hold: () => i18n.t("hold"),
    /** A job with some work done that nobody is working on. */
    unfinished: () => i18n.t("unfinished"),
    talking: () => i18n.t("talking"),
    chomp: () => i18n.t("chomp"),
    bang: () => i18n.t("bang"),
    woof: () => i18n.t("woof"),
    /** Over a player whose window is gone. */
    away: () => i18n.t("away"),
    /** Over a player who is in bed. */
    asleep: () => i18n.t("asleep"),
    /** Or who has fallen asleep somewhere else. */
    asleepOnFloor: () => i18n.t("asleepOnFloor"),
    bedtime: () => i18n.t("bedtime"),
    lastCall: () => i18n.t("lastCall"),
    /** Said to who is in bed, while the other player is still up. */
    bedWaiting: (name: string) =>
      i18n.t(name ? "bedWaitingFor" : "bedWaiting", { name }),
    /** And while they are too, but still have a page open. */
    bedWaitingToRead: (name: string) =>
      i18n.t("bedWaitingToRead", { name: name || i18n.t("otherPlayer") }),
    /** What the other player is at, to who has a page open. */
    others: (at: OthersHud, name: string) => {
      const text = i18n.t(`others.${at}`, {
        name: name || i18n.t("otherPlayer"),
      })
      return text.charAt(0).toUpperCase() + text.slice(1)
    },
    bedDisturbed: () => i18n.t("bedDisturbed"),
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
    fileProblem: (problem: BringInProblem) => i18n.t(`fileProblem.${problem}`),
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
