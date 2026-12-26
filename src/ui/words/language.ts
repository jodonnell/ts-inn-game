import type { LetterId } from "@/src/sim/stories/letters"
import type { WeddingNeeds } from "@/src/sim/weddingParty"
import type { DoorCards } from "@/src/render/innScene"
import type { Season, Weekday } from "@/src/sim/clock"
import type { ExtraId, InnItemId, ItemId } from "@/src/sim/config"
import type { Hand, LYLE } from "@/src/sim/hiring"
import type { LineId, SaidId } from "@/src/sim/dialogue"
import type { EndId } from "@/src/sim/extras"
import type { HireId } from "@/src/sim/hiring"
import type { Job } from "@/src/sim/jobs"
import type { Stock } from "@/src/sim/junk"
import type { PanTap } from "@/src/sim/cooking"
import type { ServeTap } from "@/src/sim/serving"
import type { Lack } from "@/src/sim/faults"
import type { MenuWareId, ShelfId } from "@/src/sim/shop"
import type {
  Course,
  Filling,
  Finding,
  Inspection,
  MenuId as KitchenMenuId,
  Wrong,
} from "@/src/sim/state"
import type { Reason } from "@/src/sim/stays"
import type { Forecast } from "@/src/sim/weather"
import type { Carried, Forgotten, Rubbish, TidiedInto } from "@/src/sim/litter"
import type { CartTap } from "@/src/sim/cart"
import type { LockTap } from "@/src/sim/lockedIn"
import type { BucketTap } from "@/src/sim/bucketTaps"
import type { CupTap } from "@/src/sim/cups"
import type { EggTap } from "@/src/sim/eggs"
import type { LaundryTap } from "@/src/sim/laundry"
import type { NeedsTap, StripTap, SwapSheetsTap } from "@/src/sim/linen"
import type { NeedsTowelsTap, TowelTap } from "@/src/sim/towels"
import type { SaveProblem } from "@/src/save/format"
import type { BoardTap } from "@/src/sim/stories/board"
import type { CardTap } from "@/src/sim/stories/card"
import type { ThingTap } from "@/src/sim/stories/things"
import type { PartyTap } from "@/src/sim/surpriseParty"
import type { BringInProblem } from "@/src/session/menu"
import type { RoomProblem } from "@/src/shared/session/room"

/** What a tap would do with a guest room's key. */
type AboutRoom =
  | ("giveKey" | "takeKey" | "returnKey")
  /** The same with a key that hangs on the hook of another room. */
  | ("sendWithKey" | "takeFromHook" | "hangOnHook")

/** What a tap would do with the number of a guest room. */
type AboutNumber = "takeNumber" | "dropNumber" | "hangNumber"

/** What is picked up and put down, and called by what it is. */
type Thing = Exclude<Carried, "number">

/** What a tap would do, with the number of the room it is about. */
export type TapHint =
  | Readonly<{
      kind:
        | "talk"
        | "openDoor"
        | "closeDoor"
        | "tryStuckDoor"
        | "basketFull"
        | "needsHands"
        | "binFull"
        | "takeOut"
        | "putInCan"
        | "canFull"
        | "emptyCan"
        | "dump"
        | "bigBinFull"
        | "hangBack"
        | "answerPhone"
        | "serveDrink"
        | "lastOne"
        | "sendHome"
        | "clearGlass"
        | "toBarSink"
        | "greet"
        | "calm"
        | "catchRing"
        | "takeTeeth"
        | "showTeeth"
        | "catch"
        | "chat"
        | "showRound"
        | "stallInspector"
        | "offerCoffee"
        | "hush"
        | "scare"
        | "water"
        | "silence"
        | "coax"
        | "search"
        | "callDog"
        | "letDogGo"
        | "tellTime"
        | "throwSnow"
        | "hushFight"
        | "soothe"
        | "goToBed"
        | "shoo"
        | "lightLamps"
        | "putOutLamps"
        | "lightSign"
        | "putOutSign"
        | "apologizeForShoe"
        | LockTap["kind"]
        | PartyTap["kind"]
        | "showToSeat"
        | "takeRing"
        | "giveRing"
        | "holdBed"
        | "letGoOfBed"
        | "takeShoe"
        | "apologize"
        | "giveShoe"
        | "askToWait"
        | "giveBox"
        | "calmWaiting"
        | "takeBob"
        | "knockForBob"
        | "holdOnForBox"
        | "setOnDesk"
        | "giveKeepsake"
        | ThingTap["kind"]
        | BoardTap["kind"]
        | CardTap["kind"]
        | TowelTap["kind"]
        | CupTap["kind"]
        | CartTap["kind"]
        | EggTap["kind"]
        | BucketTap["kind"]
        | StripTap["kind"]
        | SwapSheetsTap["kind"]
        | LaundryTap["kind"]
        | NeedsTap["kind"]
        | NeedsTowelsTap["kind"]
        | "takeTray"
        | "returnTray"
        | "toWash"
        | "notWashed"
        | "takeWashed"
        | "tipTray"
        | PanTap["kind"]
        | "noTrays"
        | "trayFirst"
        | "keepWarm"
        | "lampFull"
        | "isInAlready"
        | "keyInHand"
        | ServeTap["kind"]
    }>
  | Readonly<{
      kind: PanTap["kind"]
      vessel: NonNullable<PanTap["vessel"]>
    }>
  | Readonly<{ kind: "fill"; filling: Filling }>
  | Readonly<{
      kind: "cook" | "turn" | "outOfFood" | "plate"
      course: Course
    }>
  | Readonly<{
      kind: AboutRoom
      room: string
      /** Whether it is the master bedroom: the number alone doesn't say so. */
      isMaster: boolean
    }>
  /** With the number that is off its door, which is all it says. */
  | Readonly<{ kind: AboutNumber; room: string }>
  | Readonly<{ kind: "pickUp"; thing: Thing }>
  | Readonly<{
      kind: "putDown"
      thing: Thing | "linenAndTowels" | "basketful"
    }>
  | Readonly<{ kind: "putBack"; thing: "pillow" }>
  | Readonly<{ kind: "tidyAway"; thing: Forgotten }>
  /** All that goes in or on it, out of a basket. */
  | Readonly<{ kind: "tidyAway"; thing: "several"; into: TidiedInto }>
  | Readonly<{ kind: "throwAway"; thing: Rubbish | "several" }>

/** What a tap would do with a thing, which it names. */
type OfThing = "pickUp" | "putDown" | "putBack" | "tidyAway" | "throwAway"

/** What a guest can speak of. */
export type AboutGuest = Readonly<{
  /** What they pay for all their nights, or 0 without a room. */
  bill: number
  /** What one night costs them. It is missing without a room. */
  night?: number
  /** What they had to complain of. */
  wrong: Wrong | null
  /** The number of theirs, or of the one they have come for, or nothing without any. */
  room: string
  /** The number of the one whose coffee they envy, if they do. */
  envied?: string
}>

/** A room that a player names to a guest, by its number. */
export type OtherRoom = Readonly<{ room: string }>

/** A guest who has just checked out: their room, what they paid and its stars. */
export type CheckedOut = Readonly<{
  /** Its number. */
  room: string
  amount: number
  stars: number
}>

/** What the health inspector has found until now, and where they look next, if anywhere. */
export type Inspecting = Readonly<{
  next:
    Readonly<{ room: string }> | Readonly<{ place: "lobby" | "closet" }> | null
  found: Inspection["found"]
  /** It is the director of the bank who looks: see stories/bank.ts. */
  isFromBank?: true
}>
/** What came of it. */
export type Inspected = Pick<Inspection, "found" | "fine">

/** What a guest room is called. */
export type RoomName = Readonly<{
  /** Its number. */
  room: string
  isMaster: boolean
}>

/** A guest room that isn't ready, what it lacks, and what it pays. */
export type Undone = RoomName &
  Readonly<{ price: number; lacks: readonly Lack[] }>

/** One whose guest checks out on the next day, and about what that brings. */
export type Leaving = RoomName & Readonly<{ about: number }>

/**
 * What the report says besides numbers and reasons: its headings come first. What the money
 * is, only screen readers say.
 */
export type ReportId =
  | "title"
  | "taken"
  | "checkedOut"
  | "nobody"
  | "undone"
  | "tomorrow"
  | "lineForTrain"
  | "nobodyLeaves"

/** What is said of what a day costs besides numbers. */
export type MortgageId =
  | "title"
  | "due"
  | "have"
  | "today"
  | "valued"
  | "wages"
  | "fine"
  | "lyle"
  | HandId
  | "before"
  | "paid"

/** Who is hired by the day, but for Lyle, who has more to be said of him. */
export type HandId = Exclude<Hand, typeof LYLE>

/** That the handyman is late on a day, or doesn't come, and on which day that is. */
export type LyleNews = Readonly<{
  turnsUp: "late" | "never"
  day: number
  /** What he says of it is so: see src/sim/stories/card.ts. */
  isTrue?: true
}>

/** What is said of the handyman where he is hired. */
export type LyleId = "name" | "about" | "letGo"

/** What is said in the shop besides its things. */
export type ShopId =
  // Over the wood and metal that there is
  "stock" | "title" | "have" | "yours" | "takeBack" | "previous" | "next"

/** What the staff text in the opening scene: Sally isn't coming in, and hasn't cleaned. */
export type TextId = "sick"

/** What the menu says, and the lobby. */
export const MENU_IDS = [
  "continue",
  "playAlone",
  "withFriend",
  "wentOn",
  "takeAway",
  "bringIn",
  "aboutCode",
  "copyCode",
  "codeCopied",
  "saveFile",
  "fileSaved",
  "longCode",
  "saveCode",
  "whereFrom",
  "chooseFile",
  "dropFile",
  "bringItIn",
  "bringThisIn",
  "codeTakesPlace",
  "savedHere",
  "inCode",
  "inFile",
  "newGame",
  "takesPlace",
  "hasChanged",
  "startOnFriday",
  "skipToSaturday",
  "fromFriday",
  "fromSaturday",
  "joinTheirs",
  "theirsTakesPlace",
  "yoursIsFurther",
  "yours",
  "theirs",
  "howTo",
  "move",
  "run",
  "or",
  "arrows",
  "click",
  "act",
  "work",
  "cleanRoom",
  "cleaning",
  "yourName",
  "optional",
  "host",
  "hostNew",
  "enterCode",
  "code",
  "join",
  "badCode",
  "back",
  "leave",
  "toMain",
  "tryAgain",
  "reload",
  "room",
  "opening",
  "connecting",
  "comingBack",
  "share",
  "copy",
  "copied",
  "notCopied",
  "link",
  "waiting",
  "notFindable",
  "otherVersion",
  "failed",
  "over",
  "menu",
  "zoom",
  "openMenu",
  "fullScreen",
  "leaveFullScreen",
  "gamepad",
  "paused",
  "pausedUnsaved",
  "goesOn",
  "keepPlaying",
  "musicOn",
  "musicQuiet",
  "musicOff",
  "leaveGame",
  "endsForBoth",
  "stopsForBoth",
  "endGame",
  "you",
  "someone",
  "yourFriend",
  "ready",
  "notReady",
] as const
export type MenuId = (typeof MENU_IDS)[number]

/** Why a room is over, or never opened. */
export const PROBLEM_IDS = [
  "codeTaken",
  "nobodyThere",
  "noNetwork",
  "unsupported",
  "cannotReach",
  "replaced",
  "full",
  "left",
  "other",
  "otherVersion",
  "lost",
  "gameLost",
  "gameOver",
] as const satisfies readonly RoomProblem[]

/** What a game can end by that is saved. */
export const SAVED_GAME_IDS = ["gameLost", "gameOver"] as const
type SavedGameId = (typeof SAVED_GAME_IDS)[number]

/** Why a saved game can't be gone on with. */
export const SAVE_PROBLEM_IDS = [
  ...(["newer", "older", "damaged", "notASave", "tooLong"] as const),
] as const satisfies readonly SaveProblem[]

/** Why there is no code of a game, or no game in what was entered as one. */
export const CODE_PROBLEM_IDS = [
  ...(["notACode", "damaged", "newer", "older"] as const),
  ...(["unsupported", "notKept"] as const),
] as const satisfies readonly BringInProblem[]

/** What is said of a friend by name: in the lobby, and then in the game. */
export const FRIEND_IDS = [
  ...(["isHere", "isReady", "waitingFor", "hasGone"] as const),
  ...(["gone", "givenUp", "left", "back", "came"] as const),
] as const
export type FriendId = (typeof FRIEND_IDS)[number]

type Texts<Id extends string> = Readonly<Record<Id, string>>

/**
 * The most letters in a sentence that a guest says, so that it fits on one
 * line over their head.
 */
export const LONGEST_SENTENCE = 45

/** What a guest says, a sentence at a time. A longer one is split. */
export type Sentences = readonly string[]
type Said<Id extends string> = Readonly<Record<Id, Sentences>>

/** The most letters in what the bank writes, for it to fit beside or under the bill. */
export const LONGEST_LETTER = 150

/** What the bank writes, above all to who can't pay all of the mortgage, and how it signs that. */
export type Letter = Readonly<{ text: string; signed: string }>

/** Every word in one language. Leaving any of it out is a type error. */
export type Language = Readonly<{
  /** What a guest asks for is the last sentence, to be seen when they stop. */
  line: Said<Exclude<LineId, "complaint">>
  /** What a guest complains of. */
  complaint: Said<Wrong>
  choice: Texts<Exclude<SaidId, EndId | HireId | MenuWareId>>
  report: Texts<ReportId>
  mortgage: Texts<MortgageId>
  mortgageLeft: string
  bankLeaves: string
  inDebt: string
  mortgageTomorrow: string
  forecast: Texts<Forecast>
  bankWrites: string
  /** On the first evening in a row, the second, and all after that. */
  bankLetters: Readonly<Record<LetterId, Letter>>
  shop: Texts<ShopId>
  /** What each of its shelves is for, and how one is called with something new to pay for. */
  shelf: Texts<ShelfId>
  shelfWithNews: string
  /**
   * What is on the kitchen's menu, or for it, by a shorter name on its tree, and what one
   * says that comes after another.
   */
  kitchenMenu: Readonly<
    Record<KitchenMenuId, Readonly<Record<"name" | "short" | "about", string>>>
  >
  menuAfter: string
  /** For screen readers, of one with several pages. */
  shelfPage: string
  /** What each thing in it does. */
  aboutItem: Texts<ItemId | InnItemId | ExtraId>
  /** The same for a better bed, which names its room, and what it does. */
  betterBed: string
  aboutBetterBed: string
  /** What Sally is paid more for something, and the same once it is agreed on. */
  aDay: string
  untilTakenBack: string
  /** The handyman, who is for hire there, and what he costs once he is hired. */
  lyle: Texts<LyleId>
  /** The same for each who cleans a wing, and the chef. */
  hands: Readonly<
    Record<HandId, Readonly<Record<"name" | "about" | "untilLetGo", string>>>
  >
  untilLetGo: string
  /** What he lets everybody know in the morning if he is late, or doesn't come. */
  lyleExcuses: Readonly<
    Record<LyleNews["turnsUp"] | "isTrue", readonly string[]>
  >
  /** A wing that the inn can be given, and how many rooms and days that is. */
  wing: string
  aboutWing: string
  /** The same of a floor above. */
  floor: string
  aboutFloor: string
  /** The repair of a closed room, and what comes of it. */
  repairRoom: string
  aboutRepair: string
  /** What of it is for sale. */
  aboutSale: string
  /** So much of what the junk in the cellar gives. */
  stock: Texts<keyof Stock>
  missing: string
  /** Why a guest's stay has its stars. */
  reason: Texts<Reason>
  /** For screen readers: on screen they are drawn. */
  stars: string
  /** Who turned out to be a secret reviewer, and what they wrote, by their stars. */
  review: string
  reviews: Readonly<Record<1 | 2 | 3 | 4 | 5, string>>
  checkingOut: string
  /** For who asks for that on their last day, by the number of their room. */
  luggageDown: string
  /** Its guest has vanished: see vanished.ts. */
  taxiWaits: string
  /** Where a skunk is that one can't see. */
  skunkIn: Texts<"street" | "inn">
  newAtDesk: string
  fedUpAtDesk: string
  shoeWaitedFor: string
  motherWaitedFor: string
  motherOnFloor: string
  waitsInLobby: string
  bobKnocks: string
  bobLies: string
  bobWrote: string
  eatsInKitchen: string
  /** What was paid for something other than a stay, in the report on the day. */
  tips: string
  checkedOut: string
  stormGotInto: string
  /** The list of the health inspector, with nothing on it yet and with something. */
  inspecting: Texts<
    | "title"
    | "bank"
    | "nothing"
    | "next"
    | "nextRoom"
    | "leaving"
    | "lobby"
    | "closet"
  >
  /** One of each thing on it, and more. */
  finding: Texts<Finding>
  findings: Texts<Finding>
  /** What came of it. */
  inspectionPassed: string
  inspectionFailed: string
  /** In the morning after it was paid for. */
  repaired: string
  /** On the morning on which it opens. */
  kitchenNew: string
  barNew: string
  wingNew: string
  cellarNew: string
  floorNew: string
  /** What is made in the kitchen, for a prompt there. */
  dish: Texts<Course>
  /** How each is gone on with that is made in several steps, */
  turn: Readonly<Record<"pancakes" | "soup", string>>
  /** what is put in a sandwich, */
  fill: Texts<Filling>
  /** and what is done with each pan but that for eggs. */
  panTap: Readonly<Record<NonNullable<PanTap["vessel"]>, Texts<PanTap["kind"]>>>
  clatter: string
  /** A wedding in the lobby, with what is still to be done, or nothing. */
  weddingNeeds: string
  weddingReady: string
  weddingNeed: Texts<keyof WeddingNeeds>
  weddingRingLost: string
  weddingTip: string
  weddingOff: string
  /** In the morning after they did. */
  clocksBack: string
  /** Once somebody has put wood on the fire in the lobby. */
  fireFed: string
  /** By how much that was more or less than the price, in the report on the day. */
  paidMore: string
  paidLess: string
  /** Whose stay it was, there too. */
  roomNumber: string
  notMadeUp: string
  /** What such a room lacks, in a word. */
  lack: Readonly<Record<Lack, string>>
  masterNotMadeUp: string
  binLeft: string
  masterBinLeft: string
  /** On the evening before the garbage truck does. */
  truckComes: string
  /** How many want to be on the train of the next day. */
  forTrain: string
  /** Who checks out on the next day, and what all of them bring. */
  leaves: string
  masterLeaves: string
  leavingBrings: string
  tap: Texts<Exclude<TapHint["kind"], OfThing | "turn" | "fill">>
  /** The same for the master bedroom, by its number and as such. */
  tapMaster: Texts<AboutRoom>
  /** On the doors of guest rooms. */
  doorCards: DoorCards
  /** What a tap would do with something on the floor. */
  pickUp: Texts<Thing>
  /** And with something in hand, with nothing else to act on. */
  putDown: Texts<Thing | "linenAndTowels" | "basketful">
  /** And with it in hand where it belongs. */
  putBack: Texts<"pillow">
  /** The same with something that a guest forgot. */
  tidyAway: Texts<Forgotten>
  /** And with several of those. */
  tidyAllAway: Texts<TidiedInto>
  /** And with rubbish in hand at a bin. */
  throwAway: Texts<Rubbish | "several">
  /** What holding interact would do. */
  job: Texts<Job["type"]>
  /** What someone is doing who holds it. */
  working: Texts<Job["type"]>
  weekday: Texts<Weekday>
  season: Texts<Season>
  dayOfSeason: string
  guest: string
  hold: string
  unfinished: string
  talking: string
  /** As the goose bites somebody */
  chomp: string
  bang: string
  /** As a very big dog barks */
  woof: string
  away: string
  asleep: string
  asleepOnFloor: string
  /** That it is late enough to go to bed. */
  bedtime: string
  /** That there is an hour left before whoever is up falls asleep. */
  lastCall: string
  bedWaiting: string
  bedWaitingFor: string
  /** The other player, in the middle of a sentence, if they gave no name. */
  otherPlayer: string
  bedWaitingToRead: string
  /** What the other player is at, to who has the report open or what comes after it. */
  others: Readonly<Record<"up" | "reading" | "ready", string>>
  /** That somebody is up who walks in their sleep. */
  bedDisturbed: string
  getUp: string
  needsWebGL: string
  waitingFor: string
  taken: string
  otherVersion: string
  lost: string
  menu: Texts<MenuId>
  /** These say nothing of saving. */
  problem: Texts<RoomProblem>
  /** Of a game that couldn't be saved in this browser. */
  unsaved: Texts<SavedGameId>
  /** The same where it is saved. */
  saved: Texts<SavedGameId>
  saveProblem: Texts<SaveProblem>
  codeProblem: Texts<BringInProblem>
  fileProblem: Texts<BringInProblem>
  friend: Texts<FriendId>
  builtAt: string
  skip: string
  shout: string
  text: Texts<TextId>
  skipWaiting: string
  skipWaitedFor: string
  skipWaitingFor: string
  skipWaitedForBy: string
}>
