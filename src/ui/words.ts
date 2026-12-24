import i18next from "i18next"
import type { Seat } from "@/src/session/claimSeat"
import type { DoorCards } from "@/src/render/innScene"
import type { Clock, Season, Weekday } from "@/src/sim/clock"
import { CONFIG, type ItemId } from "@/src/sim/config"
import type { LineId, SaidId } from "@/src/sim/dialogue"
import type { Job } from "@/src/sim/jobs"
import type { Wrong } from "@/src/sim/state"
import type { Reason } from "@/src/sim/stays"
import type { Carried, Forgotten, Lying, Rubbish } from "@/src/sim/litter"
import type { CupTap } from "@/src/sim/cups"
import type { LaundryTap } from "@/src/sim/laundry"
import type { NeedsTap, StripTap } from "@/src/sim/linen"
import type { NeedsTowelsTap, TowelTap } from "@/src/sim/towels"
import type { SaveProblem } from "@/src/save/format"
import type { BringInProblem } from "@/src/session/menu"
import type { RoomProblem } from "@/src/session/room"

/** What a tap would do with a guest room's key. */
type AboutRoom = "giveKey" | "takeKey" | "returnKey"

/** What a tap would do, with the number of the room it is about. */
export type TapHint =
  | Readonly<{
      kind:
        | "talk"
        | "openDoor"
        | "closeDoor"
        | "binFull"
        | "takeOut"
        | "putInCan"
        | "canFull"
        | "emptyCan"
        | "dump"
        | "hangBack"
        | "answerPhone"
        | "greet"
        | "calm"
        | "chat"
        | "hush"
        | "goToBed"
        | TowelTap["kind"]
        | CupTap["kind"]
        | StripTap["kind"]
        | LaundryTap["kind"]
        | NeedsTap["kind"]
        | NeedsTowelsTap["kind"]
    }>
  | Readonly<{
      kind: AboutRoom
      room: string
      /** Whether it is the master bedroom: the number alone doesn't say so. */
      isMaster: boolean
    }>
  | Readonly<{ kind: "pickUp"; thing: Lying["kind"] }>
  | Readonly<{ kind: "putDown"; thing: Carried | "linenAndTowels" }>
  | Readonly<{ kind: "putBack"; thing: "pillow" }>
  | Readonly<{ kind: "tidyAway"; thing: Forgotten }>
  | Readonly<{ kind: "throwAway"; thing: Rubbish }>

/** What a tap would do with a thing, which it names. */
type OfThing = "pickUp" | "putDown" | "putBack" | "tidyAway" | "throwAway"

/** What a guest can speak of. */
export type AboutGuest = Readonly<{
  /** What they pay for all their nights, or 0 without a room. */
  bill: number
  /** What they had to complain of. */
  wrong: Wrong | null
  /** The number of theirs, or nothing without one. */
  room: string
}>

/** A room that a guest is offered. */
export type OtherRoom = Readonly<{
  /** Its number. */
  room: string
  /** What a night in it costs. */
  price: number
}>

/** A guest who has just checked out: their room, what they paid and its stars. */
export type CheckedOut = Readonly<{
  /** Its number. */
  room: string
  amount: number
  stars: number
}>

/** What a guest room is called. */
export type RoomName = Readonly<{
  /** Its number. */
  room: string
  isMaster: boolean
}>

/** A guest room that isn't made up, and what it pays. */
export type Undone = RoomName & Readonly<{ price: number }>

/** What the report says besides numbers and reasons: its headings come first. */
type ReportId =
  "title" | "taken" | "takenInAll" | "checkedOut" | "nobody" | "undone"

/** What is said of what a day costs besides numbers. */
type MortgageId =
  "title" | "due" | "have" | "today" | "wages" | "before" | "paid"

/** What is said in the shop besides its things. */
type ShopId = "title" | "have" | "yours"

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
  "saveCode",
  "whereFrom",
  "bringItIn",
  "bringThisIn",
  "codeTakesPlace",
  "savedHere",
  "inCode",
  "newGame",
  "takesPlace",
  "hasChanged",
  "startAnew",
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
const SAVED_GAME_IDS = ["gameLost", "gameOver"] as const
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
type FriendId = (typeof FRIEND_IDS)[number]

type Texts<Id extends string> = Readonly<Record<Id, string>>

/**
 * The most letters in a sentence that a guest says, so that it fits on one
 * line over their head.
 */
export const LONGEST_SENTENCE = 45

/** What a guest says, a sentence at a time. A longer one is split. */
type Sentences = readonly string[]
type Said<Id extends string> = Readonly<Record<Id, Sentences>>

/** Every word in one language. Leaving any of it out is a type error. */
type Language = Readonly<{
  /** What a guest asks for is the last sentence, to be seen when they stop. */
  line: Said<Exclude<LineId, "complaint">>
  /** What a guest complains of. */
  complaint: Said<Wrong>
  choice: Texts<SaidId>
  report: Texts<ReportId>
  mortgage: Texts<MortgageId>
  mortgageLeft: string
  shop: Texts<ShopId>
  /** What each thing in it does. */
  aboutItem: Texts<ItemId>
  missing: string
  /** Why a guest's stay has its stars. */
  reason: Texts<Reason>
  /** For screen readers: on screen they are drawn. */
  stars: string
  checkingOut: string
  newAtDesk: string
  checkedOut: string
  /** Whose stay it was, in the report on the day. */
  roomNumber: string
  notMadeUp: string
  masterNotMadeUp: string
  binLeft: string
  masterBinLeft: string
  tap: Texts<Exclude<TapHint["kind"], OfThing>>
  /** The same for the master bedroom, by its number and as such. */
  tapMaster: Texts<AboutRoom>
  /** On the doors of guest rooms. */
  doorCards: DoorCards
  /** What a tap would do with something on the floor. */
  pickUp: Texts<Lying["kind"]>
  /** And with something in hand, with nothing else to act on. */
  putDown: Texts<Carried | "linenAndTowels">
  /** And with it in hand where it belongs. */
  putBack: Texts<"pillow">
  /** The same with something that a guest forgot. */
  tidyAway: Texts<Forgotten>
  /** And with rubbish in hand at a bin. */
  throwAway: Texts<Rubbish>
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
  away: string
  asleep: string
  /** That it is late enough to go to bed. */
  bedtime: string
  bedWaiting: string
  bedWaitingFor: string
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

export const LOCALES = ["en", "es"] as const
export type Locale = (typeof LOCALES)[number]

const LANGUAGES: Readonly<Record<Locale, Language>> = {
  en: {
    line: {
      needsRoom: [
        "That storm flooded the road.",
        "I'm soaked through",
        "and haven't slept all night.",
        "Do you have a room?",
      ],
      coldAndTired: ["Great, but please hurry.", "I'm so cold and tired."],
      needsRoomAgain: ["A room, please?"],
      needsRoomImpatient: ["Hellooo??", "Do you have a room or not?"],
      needsRoomAngry: [
        "Finally!",
        "I've been standing here forever.",
        "Is there a room or isn't there?",
      ],
      callsOut: ["Hellooo??"],
      callsOutAngry: ["Is anybody working here?!"],
      givesUp: ["Forget it.", "I'll find somewhere else."],
      complaintAgain: ["My room isn't ready."],
      waitsForKey: ["I'll wait here for my key."],
      asksForPromised: ["What about the room you offered me?"],
      asksIfReady: ["Is my room ready yet?"],
      willWait: ["Thank you.", "I'll wait here for the key."],
      willWaitLonger: [
        "The master bedroom?",
        "That sounds lovely.",
        "I'll wait here for the key.",
      ],
      choosesMaster: [
        "How kind of you to ask!",
        "Then I'd love the master bedroom.",
        "I'll wait here for the key.",
      ],
      turnedAway: [
        "I understand.",
        "I'll keep walking",
        "and hope somewhere else has space.",
      ],
      assigned: [
        "Thank you for the key.",
        "I'll pay when I check out.",
        "I can finally get some rest.",
      ],
      reassigned: [
        "Thank you for the other room.",
        "Here is the old key for the rack.",
        "I'm glad I can finally rest.",
      ],
      willWaitUntilReady: [
        "All right.",
        "I'll wait here,",
        "but please don't take too long.",
      ],
      willLookAgain: ["Thank you.", "Then I'll go and have another look."],
      isBetter: [
        "That's much better.",
        "Thank you for making it up.",
        "Now I can finally rest.",
      ],
      settledIn: [
        "I'm just glad to be out of that storm.",
        "Now all I want is to sleep.",
      ],
      needsRoomToday: [
        "The road's under water!",
        "I'm soaked to my underwear.",
        "I want the master bedroom!",
      ],
      turnedAwayToday: ["That's a pity.", "Then I'll try somewhere else."],
      assignedToday: [
        "Thank you for the key.",
        "I'll pay when I check out.",
        "I'll go and have a look.",
      ],
      reassignedToday: [
        "Thank you for the other room.",
        "Here is the old key for the rack.",
      ],
      isBetterToday: ["That's much better.", "Thank you for making it up."],
      settledInToday: ["This will do nicely.", "I'll unpack my things first."],
      turnedAwayFull: ["All full?", "What a pity."],
      getOut: ["Get out of my room!"],
      getOutAgain: ["Not again! Get out!"],
      stillThere: ["I said, get out!"],
      triesToSleep: ["Some of us are trying to sleep!!!"],
      asksTheTime: ["Do you know what time it is???"],
      whatAreYouDoing: ["What are you doing in here???"],
      comeBackLater: ["I'm in here, come back later!!!"],
      dontYouKnock: ["Don't you knock???"],
      doYouMind: ["Do you mind???"],
      getOutNow: ["Get out!!!"],
      whyStillHere: ["Why are you still here???"],
      leaveMeAlone: ["Leave me alone!!!"],
      whoTurnedOffTheLights: ["Who turned off the lights?!"],
      cannotSeeMyHand: ["I can't see my own hand!"],
      stubbedMyToe: ["Ow! My toe! Who put a bed here?!"],
      tryTheFuseBox: ["Has anybody tried the fuse box?!"],
      isTheDarkExtra: ["Is the dark extra?!"],
      lickedMyFoot: ["Something just licked my foot!"],
      wasOnLastPage: ["I was on the very last page!"],
      whoseHandIsThis: ["Whose hand is this?!"],
      wasNotMyCoffee: ["That was not my coffee!"],
      whoIsBreathingOnMe: ["Who is breathing on me?!"],
      whatWasThat: ["WHAT THE HELL WAS THAT?!"],
      leafInMyMouth: ["There's a leaf in my mouth!"],
      doorAgain: ["NOT AGAIN! Somebody shut that door!"],
      isThatAGoose: ["Is that... a GOOSE?!"],
      didItBite: ["Did that goose just BITE somebody?!"],
      lightAgain: ["LIGHT! Oh, thank God!"],
      toiletRunsOver: ["THE TOILET! IT'S RUNNING OVER!"],
      waterEverywhere: ["WATER! THERE'S WATER EVERYWHERE!"],
      bringAMop: ["Bring a mop! Bring a BOAT!"],
      mouse: ["MOUUUUUUUSE!"],
      mouseIsHuge: ["IT'S HUUUUUGE!"],
      mouseLookedAtMe: ["IT LOOKED AT ME!"],
      mouseOnMyFoot: ["IT RAN OVER MY FOOT!"],
      getItOut: ["GET IT OUT! GET IT OUT!"],
      mouseComes: ["AAAAH! IT'S AFTER ME!"],
      sawMouse: ["EEEEEK! A MOUSE!"],
      gooseBitMe: ["AAARGH! MY BEHIND!", "Get it out by the front door!"],
      mouseOut: ["Is it gone?", "Finally. Thank you."],
      mouseOutAtOnce: ["You're my hero!", "I wasn't scared, of course."],
      checksOut: [
        "I'm checking out.",
        "Here's my key, and {{bill}} for the room.",
      ],
      checksOutAgain: ["I'd like to check out, please."],
      goodbyeHappy: ["What a lovely stay!", "I'll be back."],
      goodbye: ["Thank you.", "Goodbye."],
      goodbyeUnhappy: ["I've had better nights.", "Goodbye."],
      leavesKey: [
        "I can't wait any longer.",
        "I'll leave the key and the money here.",
      ],
      isMiserable: ["This place is miserable."],
      regretsComing: ["I should've stayed somewhere else."],
      asksToShutDoor: ["Please shut my door when you leave."],
      doorWasOpen: ["Somebody left my door open."],
      anybodyCouldWalkIn: ["With my door open, anyone can walk in."],
      longsToLeave: ["I can't wait to get out of here."],
      saysHello: ["Hello there."],
      asksToPass: ["Excuse me."],
      isNoBother: ["Don't mind me."],
      hums: ["♪ Hm-hm-hmmm ♪", "♪ Hm-hmm, hm-hmm, hmmmm ♪"],
      humsAgain: ["♪ Mm-hm-hmmm ♪", "♪ Mm-hmm, mm-hmm, hmmmm ♪"],
      lovesMornings: ["Mornings are the best."],
      upForHours: ["I've been up for hours."],
      nightIsYoung: ["The night is young!"],
      notTiredYet: ["I'm not the least bit tired."],
      yawns: ["Haaah... I need my bed."],
      nearlyAsleep: ["I can hardly keep my eyes open."],
      headHurts: ["Ow, my head."],
      isTooBright: ["Why is it so bright?"],
      dutyCalls: ["Duty calls."],
      mustNotBeLate: ["I'd better not be late."],
      doneForToday: ["That's it for today."],
      putsFeetUp: ["Now to put my feet up."],
      muchToSee: ["So much to see, so little time."],
      forgetsHome: ["I haven't thought of home once."],
      dressedToDance: ["I've got my dancing shoes on."],
      dontWaitUp: ["Don't wait up for me!"],
      couldDoWithCoffee: ["I could do with a coffee."],
      nobodyBeforeCoffee: ["I'm nobody before my coffee."],
      hadToGetOut: ["I had to get out of that room."],
      stretchesLegs: ["Time to stretch my legs."],
      sings: ["♪ Oh, the moon's in my shoe ♪", "♪ and my hat's on the stair ♪"],
      singsOn: ["♪ and I danced with a lamp ♪", "♪ but it didn't much care ♪"],
      singsMore: [
        "♪ Oh, the stars all go round ♪",
        "♪ and the floor goes round too ♪",
      ],
      singsGoodNight: [
        "♪ So good night, little door ♪",
        "♪ now which of you is you? ♪",
      ],
      singsSoftly: [
        "♪ …oh, the moon… in my shoe… ♪",
        "♪ …and my hat, my hat… ♪",
      ],
      singsSoftlyOn: [
        "♪ …so good night, little door… ♪",
        "♪ …good night, good night… ♪",
      ],
      saysSorry: ["Shhh… sorry!"],
      ohMyBack: ["Oh, my back."],
      goesAsFastAsSheCan: ["I'm going as fast as I can, hon."],
      youShouldSeeWhatTheyLeave: ["You should see what they leave behind."],
      isOnHerBreak: ["I'm on my break, hon."],
      fiveMoreMinutes: ["Five more minutes."],
      hasBusToCatch: ["I've got a bus to catch."],
      willBeDirtyTomorrow: ["It'll still be dirty tomorrow, hon."],
      asksForTowel: [
        "Hello, I'm in Room {{room}}.",
        "Could I get an extra towel?",
      ],
      thanksOnPhone: ["Thank you!", "Bye."],
      getsTowel: ["Oh, the towel!", "Thank you so much."],
      getsTowelLate: ["Oh, the towel.", "I'd nearly given up on it."],
      asksForCoffee: [
        "Hello, I'm in Room {{room}}.",
        "Could you bring me up a coffee?",
      ],
      getsCoffee: ["Ah, my coffee!", "You're a lifesaver."],
      getsCoffeeLate: ["Oh, the coffee.", "It's nearly cold by now."],
      saysToiletBlocked: [
        "Hello, I'm in Room {{room}}.",
        "I'm afraid the toilet is blocked.",
      ],
      toiletWorks: ["Oh, it works again!", "Thank you so much."],
      toiletWorksLate: ["Oh, it works again.", "That took a while."],
      findsRoomMadeUp: ["Oh, how lovely!"],
      findsRoomNotMadeUp: ["Nobody has been in here…"],
      isThatToLieThere: ["Is that meant to be lying there?"],
      somebodyCouldTrip: ["Somebody could trip over that."],
      doesNobodyTidy: ["Does nobody tidy up here?"],
      whatKindOfInn: ["No coffee?", "What kind of inn is this?"],
      machineIsEmpty: ["Empty.", "Of course it is."],
      onlyWantedOne: ["All I wanted was a cup of coffee…"],
      smellsGood: ["Mmm, that smells good."],
      justWhatINeeded: ["Ah, just what I needed."],
      hasReservation: [
        "I have a reservation for the master bedroom.",
        "May I have the key, please?",
      ],
      charmingPlace: ["What a charming little inn!"],
      noRush: ["No rush at all!"],
      helpsHimself: ["I'll just take it. Thanks!"],
      wontMind: ["Oh, they won't mind."],
      getsTheKids: ["Great, let me just get the kids."],
      sleptWell: ["What a lovely, quiet inn!", "We slept like babies."],
      whatDidIMiss: ["What did I miss?", "Actually, I don't care."],
      whatThe: ["What the—"],
      whoseAreThese: ["WHOSE ARE THESE?!"],
      askedForQuiet: ["I asked for a QUIET room!"],
      thereAreMore: ["There are MORE?!"],
      looksOut: ["Nope."],
      looksOutToo: ["What the FUCK?!"],
      looksOutLast: ["Oh god."],
      wantsMaster: ["I WANT THE MASTER BEDROOM!"],
      wasHereFirst: ["I WAS HERE FIRST!"],
      noIWas: ["NO, I WAS!"],
      isWettest: ["I'm the wettest one here!"],
      toBackOfLine: ["Get to the back of the line!"],
      stopShoving: ["Stop SHOVING me!"],
      heldDoorForYou: ["I held the DOOR for you!"],
      hasBadBack: ["I have a bad BACK!"],
      overDeadBody: ["Over my dead body!"],
    },
    complaint: {
      bed: [
        "Excuse me, but the bed wasn't made.",
        "I can't sleep in there like that.",
      ],
      floor: [
        "Excuse me,",
        "but there was still stuff on the floor.",
        "I can't sleep in there like that.",
      ],
      both: [
        "Excuse me, but the bed wasn't made,",
        "and there was still stuff on the floor.",
        "I can't sleep in there like that.",
      ],
    },
    choice: {
      cleanFirst: "Yes, I just need to go clean the room real quick.",
      offerRoom5: "I have room 5 for you. 50.",
      offerRoom: "I have room {{room}} for you. {{price}}.",
      offerMaster: "I have the master bedroom for you. 90.",
      letThemChoose: "You can choose.",
      noRoomTonight: "I'm sorry, we have no room.",
      getItReady: "I'll get it ready.",
      roomIsReady: "Your room is ready now.",
      offerOther: "Room {{room}} is ready now.",
      thankThem: "Thank you for staying with us.",
      rightAway: "Of course! One moment.",
      welcomeIn: "Welcome! What a night, eh?",
      bringTowel: "Of course, I'll bring you one.",
      bringCoffee: "Of course, one coffee coming up.",
      seeToIt: "Oh dear. I'll see to it.",
      onMyWay: "I'm on my way!",
      rightWithYou: "I'll be right with you.",
      goOn: "Continue",
      payMortgage: "Pay {{amount}}",
      goodNight: "Goodnight",
      runningShoes: "Running shoes",
      goodMorning: "Good morning!",
      goodAfternoon: "Good afternoon!",
      goodEvening: "Good evening!",
      haveANiceDay: "Have a nice day!",
      haveANiceEvening: "Have a nice evening!",
      sleepWell: "Sleep well!",
      enjoyYourStay: "Enjoy your stay!",
      safeTravels: "Safe travels!",
      keepItDown: "Shh! People are sleeping.",
      andStayOut: "And stay out!",
      theLights: "The lights! …The fuse box!",
      neverAgain: "Never. Again.",
      theDoor: "THE DOOR!",
      andStayShut: "And stay SHUT!",
      ouch: "OWWW! My behind!",
      itFollowsMe: "It follows me! To the front door!",
      shutTheDoor: "It's out! Quick, shut the door!",
    },
    report: {
      undone: "Left undone",
      title: "End of the day",
      taken: "Taken in today",
      takenInAll: "In all so far",
      checkedOut: "Checked out",
      nobody: "Nobody today.",
    },
    mortgage: {
      title: "Expenses",
      due: "To pay",
      have: "You have",
      today: "Mortgage",
      wages: "Staff: Sally",
      before: "From the days before",
      paid: "It's all paid.",
    },
    mortgageLeft:
      "That's all you have. The other {{amount}} will be added to tomorrow's.",
    shop: { title: "The shop", have: "You have", yours: "Yours" },
    aboutItem: { runningShoes: "You move {{percentFaster}}% faster." },
    missing: "You need {{amount}} more.",
    reason: {
      couldChoose: "They could choose their room.",
      bed: "The bed wasn't made.",
      floor: "There was still stuff on the floor.",
      both: "The bed wasn't made, and there was still stuff on the floor.",
      longWait: "They waited a long time.",
      disturbed: "Somebody came into their room after they had settled in.",
      woken: "Noise in their room woke them up.",
      hungover: "They were hungover, and wanted quiet.",
      heardSinging: "Somebody came home singing, and woke them up.",
      ignored: "You walked off while they were talking to you.",
      sawLitter: "They saw something left lying on the floor.",
      sawCobwebs: "There were cobwebs wherever they looked.",
      sawBrokenFloor: "They were around broken floorboards for hours.",
      doorLeftOpen: "The door of their room was left open.",
      mouse: "There was a mouse in their room.",
      mouseGoneAtOnce: "The mouse was chased out of their room in no time.",
      sawMouse: "They saw a mouse running about the inn.",
      gooseBit: "A goose bit them.",
      lateWish: "What they asked for came late, or not at all.",
      noCoffee: "They came for a coffee, and the machine was empty.",
      madeUp: "Their room was made up while they were out.",
      notMadeUp: "Nobody made up their room while they were out.",
    },
    stars: "{{stars}} out of 5 stars",
    checkingOut:
      "The guest in Room {{room}} is at the front desk, to check out",
    newAtDesk: "A new guest is at the front desk",
    checkedOut: "Room {{room}} checked out: {{amount}}, {{stars}} of 5 stars",
    roomNumber: "Room {{room}}",
    notMadeUp: "Room {{room}} isn't made up. It pays {{price}}.",
    masterNotMadeUp: "The master bedroom isn't made up. It pays {{price}}.",
    binLeft: "Room {{room}}'s bin wasn't emptied.",
    masterBinLeft: "The master bedroom's bin wasn't emptied.",
    tap: {
      talk: "Talk",
      giveKey: "Give the Room {{room}} key",
      takeKey: "Take the Room {{room}} key",
      returnKey: "Put back the Room {{room}} key",
      openDoor: "Open the door",
      closeDoor: "Close the door",
      answerPhone: "Answer the phone",
      goToBed: "Go to bed",
      greet: "Say something kind",
      calm: "Calm them down",
      chat: "Talk to Sally",
      hush: "Ask them to keep it down",
      binFull: "The bin is full",
      takeOut: "Take out the bag",
      putInCan: "Put the bag in the trash can",
      canFull: "The trash can is full",
      emptyCan: "Take out the big bag",
      dump: "Throw the bag in the big bin",
      hangBack: "Hang the towels back",
      takeTowel: "Take a towel",
      returnTowel: "Put the towel back",
      giveTowel: "Hand over the towel",
      leaveTowel: "Leave the towel on the bed",
      pourCoffee: "Pour a cup of coffee",
      returnCup: "Put the cup back",
      giveCoffee: "Hand over the coffee",
      leaveCoffee: "Leave the coffee by the bed",
      stripBed: "Strip the bed",
      washLinen: "Put it in the washer",
      swapWash: "Swap it for the washed laundry",
      takeWash: "Take the wet laundry out of the washer",
      dryLinen: "Put it in the dryer",
      swapDry: "Swap it for the dry laundry",
      takeDry: "Take the clean laundry out of the dryer",
      shelveLinen: "Put the clean sheets back",
      takeLinen: "Take clean sheets",
      notClean: "It has to be washed and dried first",
      noneClean: "There are no clean ones left",
      needsLinen: "It needs clean sheets from the supply closet",
      takeUsedTowels: "Take the used towels",
      hangTowels: "Hang up clean towels",
      needsTowels: "It needs clean towels from the supply closet",
    },
    tapMaster: {
      giveKey: "Give the Room {{room}} key, for the master bedroom",
      takeKey: "Take the Room {{room}} key, for the master bedroom",
      returnKey: "Put back the Room {{room}} key, for the master bedroom",
    },
    doorCards: {
      doNotDisturb: "Do not disturb",
      makeUpRoom: "Make up room",
      reserved: "Reserved",
    },
    pickUp: {
      towels: "Pick up the towels",
      pillow: "Pick up the pillow",
      bottle: "Pick up the bottle",
      tray: "Pick up the tray",
      newspaper: "Pick up the newspaper",
      tin: "Pick up the empty can",
      crisps: "Pick up the crisp packet",
      takeaway: "Pick up the takeaway box",
      shoe: "Pick up the shoe",
      sock: "Pick up the sock",
      book: "Pick up the book",
      cards: "Pick up the cards",
      bag: "Pick up the bag",
      bigBag: "Pick up the big bag",
      towel: "Pick up the towel",
      cup: "Pick up the cup of coffee",
      emptyCup: "Pick up the empty cup",
      usedLinen: "Pick up the used sheets",
      wetLinen: "Pick up the wet sheets",
      cleanLinen: "Pick up the clean sheets",
      usedTowels: "Pick up the used towels",
      wetTowels: "Pick up the wet towels",
    },
    putDown: {
      towels: "Put down the towels",
      pillow: "Put down the pillow",
      bottle: "Put down the bottle",
      tray: "Put down the tray",
      newspaper: "Put down the newspaper",
      tin: "Put down the empty can",
      crisps: "Put down the crisp packet",
      takeaway: "Put down the takeaway box",
      shoe: "Put down the shoe",
      sock: "Put down the sock",
      book: "Put down the book",
      cards: "Put down the cards",
      bag: "Put down the bag",
      bigBag: "Put down the big bag",
      towel: "Put down the towel",
      cup: "Put down the cup of coffee",
      emptyCup: "Put down the empty cup",
      usedLinen: "Put down the used sheets",
      wetLinen: "Put down the wet sheets",
      cleanLinen: "Put down the clean sheets",
      usedTowels: "Put down the used towels",
      wetTowels: "Put down the wet towels",
      linenAndTowels: "Put down the sheets and towels",
    },
    putBack: { pillow: "Put the pillow back" },
    tidyAway: {
      shoe: "Put the shoe in the wardrobe",
      sock: "Put the sock in the wardrobe",
      book: "Put the book on the desk",
      cards: "Put the cards on the desk",
    },
    throwAway: {
      bottle: "Put the bottle in the bin",
      tray: "Put the tray in the bin",
      newspaper: "Put the newspaper in the bin",
      tin: "Put the empty can in the bin",
      crisps: "Put the crisp packet in the bin",
      takeaway: "Put the takeaway box in the bin",
    },
    job: {
      mud: "Clean up the mud",
      bed: "Make the bed",
      coffee: "Make coffee",
      toilet: "Unblock the toilet",
      fire: "Put wood on the fire",
      fuses: "Put the power back on",
      web: "Sweep away the cobweb",
      board: "Repair the floorboard",
    },
    working: {
      mud: "Cleaning up",
      bed: "Making the bed",
      coffee: "Making coffee",
      toilet: "Unblocking the toilet",
      fire: "Putting wood on the fire",
      fuses: "Seeing to the fuses",
      web: "Sweeping",
      board: "Repairing",
    },
    weekday: {
      friday: "Friday",
      saturday: "Saturday",
      sunday: "Sunday",
      monday: "Monday",
      tuesday: "Tuesday",
      wednesday: "Wednesday",
      thursday: "Thursday",
    },
    season: {
      spring: "Spring",
      summer: "Summer",
      fall: "Fall",
      winter: "Winter",
    },
    dayOfSeason: "{{season}} {{day}}",
    guest: "Guest",
    hold: "Hold",
    unfinished: "Unfinished",
    talking: "Talking",
    chomp: "CHOMP!",
    bang: "BANG!",
    away: "Away",
    asleep: "In bed",
    bedtime: "It's getting late. You can go to bed in your room.",
    bedWaiting: "Waiting for the other player to go to bed",
    bedWaitingFor: "Waiting for {{name}} to go to bed",
    getUp: "Get up",
    needsWebGL:
      "This game needs 3D graphics (WebGL), and your browser can't start them. Try updating it, turning on hardware acceleration in its settings, or using another browser.",
    waitingFor:
      "Waiting for player {{seat}}. Open this address in another window, with seat={{seat}} instead of seat={{own}}, and keep both windows in view, side by side.",
    taken:
      "Player {{seat}} is already playing in another window. Go on there, or close that window and reload this one.",
    otherVersion:
      "One of you has an older version of the game. Reload both windows to play together.",
    lost: "The other player has gone quiet, so the game has stopped. It goes on by itself once they are back.",
    menu: {
      continue: "Continue",
      playAlone: "Play alone",
      withFriend: "Play with a friend",
      wentOn:
        "You have since played in another window, so the game has ended here.",
      takeAway: "Take your game to another computer",
      bringIn: "Bring in a game from another computer",
      aboutCode:
        "A code holds this game as it is now. On the other computer, press “Bring in a game from another computer” in the menu, and paste it there. The game stays saved here too.",
      copyCode: "Copy the code",
      codeCopied: "Copied. Now send it to your other computer.",
      saveCode: "Save code",
      whereFrom:
        "Get the code on the other computer, with “Take your game to another computer”. Then paste it here.",
      bringItIn: "Bring it in",
      bringThisIn: "Bring in this game?",
      codeTakesPlace: "It takes the place of your saved one.",
      savedHere: "Saved here",
      inCode: "In the code",
      newGame: "Start a new game?",
      takesPlace: "A new game takes the place of your saved one.",
      hasChanged:
        "What is saved here has changed in the meantime, so you are asked again.",
      startAnew: "Start anew",
      joinTheirs: "Join your friend's game?",
      theirsTakesPlace:
        "It takes the place of the game with a friend that you have saved.",
      yoursIsFurther:
        "You have this game saved too, and yours is further on. If you join, your friend's takes its place. To go on from yours, go back and host it.",
      yours: "Yours",
      theirs: "Your friend's",
      howTo: "How to play",
      move: "Walk",
      run: "Run",
      or: "or",
      arrows: "arrow keys",
      click: "click",
      act: "Talk, take things, open doors",
      work: "Clean and fix",
      cleanRoom: "Cleaning a room",
      cleaning:
        "Pick things up with E and carry them where they go: the pillow back on the bed, the towels on the rail in the bathroom, a lost shoe or sock in the wardrobe, a book or cards on the desk, rubbish in the room's bin. A room is only clean once its bin is empty too: its bag goes out of the front door, to the big bin on the street. The trash can in the supply closet holds 8 bags, and they come out of it as one big bag. When a guest has checked out, replace the sheets and the towels, which you can carry together: strip the bed, take the used towels off the rail in the bathroom, and put both in the washer in the supply closet, then in the dryer, then back on the shelves. Make the bed with clean sheets from there, and hang up clean towels. The place for what you have in your hands glows, or else the door towards it. Anything left on the floor where a guest sees it costs a star.",
      yourName: "Your name",
      optional: "optional",
      host: "Host a game",
      hostNew: "Host a new game",
      enterCode: "Join with a code",
      code: "Room code",
      join: "Join",
      badCode:
        "That can't be a room code. It has 6 letters and digits, like ABC234, and never 0, 1, I, L or O.",
      back: "Back",
      leave: "Leave the room",
      toMain: "Back to the menu",
      tryAgain: "Try again",
      reload: "Reload",
      room: "Your room",
      opening: "Opening a room…",
      connecting: "Connecting…",
      comingBack:
        "The connection was lost. Trying to get back, for two minutes at most…",
      share: "Your friend comes in with this code, or with a link.",
      copy: "Copy invite link",
      copied: "Copied. Now send it to your friend.",
      notCopied: "Your browser didn't let it be copied. Here it is:",
      link: "Invite link",
      waiting: "Waiting for your friend to come in…",
      notFindable:
        "Out of touch with the service that connects players. Nobody can come in until it's back.",
      otherVersion:
        "Somebody came with another version of the game. Reload this page and theirs, and share the new code.",
      failed: "Not connected",
      over: "The game has stopped",
      menu: "Menu",
      zoom: "Zoom (or mouse wheel)",
      openMenu: "Open the menu",
      fullScreen: "Full screen",
      leaveFullScreen: "Leave full screen",
      gamepad:
        "Gamepad: walk with the left stick and run with RT. A is for E, B goes back, LB and RB zoom, and Start opens the menu.",
      paused:
        "The game is paused. It's saved, so you can leave and go on another time.",
      pausedUnsaved:
        "The game is paused. It can't be saved in this browser, so leaving ends it.",
      goesOn: "The game goes on meanwhile.",
      keepPlaying: "Keep playing",
      musicOn: "Music: on",
      musicQuiet: "Music: quiet",
      musicOff: "Music: off",
      leaveGame: "Leave the game",
      endsForBoth:
        "Then the game stops for both of you. It can't be saved in this browser, so only your friend may have it saved.",
      stopsForBoth:
        "Your friend can't play on without you. It's saved, so you can host it again another time.",
      endGame: "End the game",
      you: "you",
      someone: "Your friend",
      yourFriend: "your friend",
      ready: "Ready",
      notReady: "Not yet",
    },
    problem: {
      codeTaken: "No free room could be found. Try again.",
      nobodyThere:
        "There is no room with this code. Check the code, and that your friend still has the room open.",
      noNetwork:
        "The service that connects players can't be reached. Check your internet connection, and try again.",
      unsupported:
        "This browser can't connect to another player. Try a recent Chrome, Edge, Firefox or Safari.",
      cannotReach:
        "Your friend's room is there, but your two networks let no connection through. Another network may help, such as a phone's.",
      replaced:
        "You are playing in another window now. Go on there, and close this one.",
      full: "Nobody else can come in now. If you were in this game, try again in a minute.",
      left: "Your friend has closed the room.",
      other: "Something went wrong with the connection. Try again.",
      otherVersion:
        "You two have different versions of the game. Reload both pages, and join with the new code.",
      lost: "The connection to your friend was lost, and didn't come back.",
      gameLost:
        "The connection to your friend was lost, and didn't come back. If they still play, try again.",
      gameOver: "Your friend has left, so the game has stopped.",
    },
    unsaved: {
      gameLost:
        "The connection to your friend was lost, and didn't come back. If they still play, try again: you go on from where you were. If they closed the game, it couldn't be saved in this browser. But if it was saved in theirs, your friend can host it again.",
      gameOver:
        "Your friend has left, so the game has stopped. It couldn't be saved in this browser. But if it was saved in theirs, your friend can host it again.",
    },
    saved: {
      gameLost:
        "The connection to your friend was lost, and didn't come back. If they still play, try again: you go on from where you were. If they closed the game, it is saved, and either of you can host it again.",
      gameOver:
        "Your friend has left, so the game has stopped. It's saved, so either of you can host it again.",
    },
    saveProblem: {
      newer:
        "Your saved game is from a newer version of the game. Refresh the page to get that version, and then you can go on.",
      older:
        "Your saved game is from an older version of the game, which can't be opened any more. Start a new one.",
      damaged: "Your saved game is damaged and can't be opened.",
      notASave:
        "What was saved here is no game, or only part of one, and can't be opened.",
      tooLong:
        "What was saved here is far too long for a game, and can't be opened.",
    },
    codeProblem: {
      unsupported:
        "This browser can't make or read save codes. Try a recent Chrome, Edge, Firefox or Safari.",
      notACode:
        "That is no save code. One starts with INN1, and is some hundred letters and digits long.",
      damaged:
        "This code is cut short or damaged. Copy all of it again, and paste it here.",
      newer:
        "This code was made by a newer version of the game. Refresh the page to get that version, and then paste it again.",
      older:
        "This code was made by an older version of the game, which can't open it any more. Start a new game instead.",
      notKept: "The code is right, but this browser can't save the game.",
    },
    friend: {
      isHere: "{{name}} is here. Press Ready, both of you, to start.",
      isReady: "{{name}} is ready. Are you?",
      waitingFor: "Waiting for {{name}} to be ready…",
      hasGone: "{{name}} has gone. The same code lets them back in.",
      gone: "{{name}} lost the connection. Waiting for them…",
      givenUp: "{{name}} hasn't come back. Whoever has the code can come in.",
      left: "{{name}} has left. Whoever has the code can come in.",
      back: "{{name}} is back.",
      came: "{{name}} is here.",
    },
    builtAt: "Updated {{when}}",
    skip: "Skip",
    shout: "One minute!",
    text: {
      sick: "Not coming in today, hon. My back. Didn't get to the open room either: Room 5, end of the hall.",
    },
    skipWaiting: "Waiting for the other player",
    skipWaitedFor: "The other player wants to skip",
    skipWaitingFor: "Waiting for {{name}}",
    skipWaitedForBy: "{{name}} wants to skip",
  },
  es: {
    line: {
      needsRoom: [
        "La tormenta inundó el camino.",
        "Estoy empapado",
        "y no he dormido en toda la noche.",
        "¿Tiene una habitación?",
      ],
      coldAndTired: [
        "Estupendo, pero dese prisa.",
        "Tengo mucho frío y sueño.",
      ],
      needsRoomAgain: ["¿Una habitación, por favor?"],
      needsRoomImpatient: ["¿Holaaa?", "¿Tiene alguna habitación o no?"],
      needsRoomAngry: [
        "¡Por fin!",
        "Llevo aquí una eternidad.",
        "¿Hay una habitación o no?",
      ],
      callsOut: ["¿Holaaaa?"],
      callsOutAngry: ["¿Es que aquí no trabaja nadie?"],
      givesUp: ["Olvídelo.", "Buscaré en otro sitio."],
      complaintAgain: ["Mi habitación no está lista."],
      waitsForKey: ["Esperaré mi llave aquí."],
      asksForPromised: ["¿Y la habitación que me ofreció?"],
      asksIfReady: ["¿Ya está lista mi habitación?"],
      willWait: ["Gracias.", "Esperaré la llave aquí."],
      willWaitLonger: [
        "¿La habitación principal?",
        "Suena de maravilla.",
        "Esperaré la llave aquí.",
      ],
      choosesMaster: [
        "¡Qué amable de su parte preguntarme!",
        "Entonces me encantaría",
        "la habitación principal.",
        "Esperaré la llave aquí.",
      ],
      turnedAway: [
        "Entiendo.",
        "Seguiré caminando",
        "y espero que haya sitio en otro lugar.",
      ],
      assigned: [
        "Gracias por la llave.",
        "Pagaré cuando me vaya.",
        "Por fin podré descansar.",
      ],
      reassigned: [
        "Gracias por la otra habitación.",
        "Aquí tiene la llave anterior",
        "para el tablero.",
        "Por fin podré descansar.",
      ],
      willWaitUntilReady: [
        "Está bien.",
        "Esperaré aquí,",
        "pero no tarde demasiado, por favor.",
      ],
      willLookAgain: ["Gracias.", "Entonces iré a verla otra vez."],
      isBetter: [
        "Así está mucho mejor.",
        "Gracias por prepararla.",
        "Por fin podré descansar.",
      ],
      settledIn: [
        "Me alegro de estar a salvo de esa tormenta.",
        "Ahora solo quiero dormir.",
      ],
      needsRoomToday: [
        "¡La carretera está inundada!",
        "Tengo mojada hasta la ropa interior.",
        "¡Quiero la habitación principal!",
      ],
      turnedAwayToday: ["Qué lástima.", "Entonces probaré en otro sitio."],
      assignedToday: [
        "Gracias por la llave.",
        "Pagaré cuando me vaya.",
        "Voy a ver la habitación.",
      ],
      reassignedToday: [
        "Gracias por la otra habitación.",
        "Aquí tiene la llave anterior",
        "para el tablero.",
      ],
      isBetterToday: ["Así está mucho mejor.", "Gracias por prepararla."],
      settledInToday: [
        "Aquí estaré muy a gusto.",
        "Primero desharé la maleta.",
      ],
      turnedAwayFull: ["¿Todo ocupado?", "Qué lástima."],
      getOut: ["¡Fuera de mi habitación!"],
      getOutAgain: ["¿Otra vez? ¡Fuera!"],
      stillThere: ["¡He dicho que fuera!"],
      triesToSleep: ["¡¡¡Hay gente que quiere dormir!!!"],
      asksTheTime: ["¿¿¿Sabe qué hora es???"],
      whatAreYouDoing: ["¿¿¿Qué hace aquí???"],
      comeBackLater: ["¡¡¡Está ocupado, vuelva luego!!!"],
      dontYouKnock: ["¿¿¿Es que no sabe llamar???"],
      doYouMind: ["¿¿¿Le importa???"],
      getOutNow: ["¡¡¡Fuera!!!"],
      whyStillHere: ["¿¿¿Por qué sigue aquí???"],
      leaveMeAlone: ["¡¡¡Déjeme en paz!!!"],
      whoTurnedOffTheLights: ["¿¡Quién ha apagado la luz!?"],
      cannotSeeMyHand: ["¡No me veo ni la mano!"],
      stubbedMyToe: ["¡Ay, mi pie! ¿¡Quién puso aquí una cama!?"],
      tryTheFuseBox: ["¿¡Alguien ha mirado los fusibles!?"],
      isTheDarkExtra: ["¿¡La oscuridad se paga aparte!?"],
      lickedMyFoot: ["¡Algo me ha lamido el pie!"],
      wasOnLastPage: ["¡Iba por la última página!"],
      whoseHandIsThis: ["¿¡De quién es esta mano!?"],
      wasNotMyCoffee: ["¡Ese no era mi café!"],
      whoIsBreathingOnMe: ["¿¡Quién me respira en la nuca!?"],
      whatWasThat: ["¿¡QUÉ DEMONIOS HA SIDO ESO!?"],
      leafInMyMouth: ["¡Tengo una hoja en la boca!"],
      doorAgain: ["¡OTRA VEZ NO! ¡Que alguien cierre esa puerta!"],
      isThatAGoose: ["¿Eso es... un GANSO?"],
      didItBite: ["¿¡Ese ganso acaba de MORDER a alguien!?"],
      lightAgain: ["¡LUZ! ¡Ay, gracias a Dios!"],
      toiletRunsOver: ["¡EL VÁTER! ¡SE DESBORDA!"],
      waterEverywhere: ["¡AGUA! ¡HAY AGUA POR TODAS PARTES!"],
      bringAMop: ["¡Una fregona! ¡O una BARCA!"],
      mouse: ["¡UN RATÓÓÓÓÓN!"],
      mouseIsHuge: ["¡ES ENOOOORME!"],
      mouseLookedAtMe: ["¡ME HA MIRADO!"],
      mouseOnMyFoot: ["¡ME HA PISADO EL PIE!"],
      getItOut: ["¡SÁQUELO! ¡SÁQUELO!"],
      mouseComes: ["¡AAAAH! ¡VIENE A POR MÍ!"],
      sawMouse: ["¡AAAH! ¡UN RATÓN!"],
      gooseBitMe: [
        "¡AAAY! ¡MI TRASERO!",
        "¡Sáquelo por la puerta de la calle!",
      ],
      mouseOut: ["¿Se ha ido?", "Por fin. Gracias."],
      mouseOutAtOnce: ["¡Me ha salvado la vida!", "Yo no tenía miedo, claro."],
      checksOut: [
        "Vengo a dejar la habitación.",
        "Aquí tiene la llave y {{bill}} por la estancia.",
      ],
      checksOutAgain: ["Quisiera dejar la habitación, por favor."],
      goodbyeHappy: ["¡Qué estancia tan agradable!", "Volveré."],
      goodbye: ["Gracias.", "Adiós."],
      goodbyeUnhappy: ["He pasado noches mejores.", "Adiós."],
      leavesKey: [
        "No puedo esperar más.",
        "Dejo la llave y el dinero en el mostrador.",
      ],
      isMiserable: ["Este sitio es deprimente."],
      regretsComing: ["Tendría que haberme ido a otro sitio."],
      asksToShutDoor: ["Al salir, cierre mi puerta, por favor."],
      doorWasOpen: ["Alguien dejó mi puerta abierta."],
      anybodyCouldWalkIn: ["Con la puerta abierta entra cualquiera."],
      longsToLeave: ["Qué ganas tengo de irme de aquí."],
      saysHello: ["Hola, ¿qué tal?"],
      asksToPass: ["Con permiso."],
      isNoBother: ["No se preocupe por mí."],
      hums: ["♪ Mm-mm-mmmm ♪", "♪ Mm-mmm, mm-mmm, mmmmm ♪"],
      humsAgain: ["♪ Tu-ru-ruuu ♪", "♪ Tu-ruu, tu-ruu, ruuuu ♪"],
      lovesMornings: ["Las mañanas son lo mejor."],
      upForHours: ["Llevo horas en pie."],
      nightIsYoung: ["¡La noche es joven!"],
      notTiredYet: ["No tengo ni pizca de sueño."],
      yawns: ["Uaaah... Necesito mi cama."],
      nearlyAsleep: ["Se me cierran los ojos."],
      headHurts: ["Ay, mi cabeza."],
      isTooBright: ["¿Por qué hay tanta luz?"],
      dutyCalls: ["El deber me llama."],
      mustNotBeLate: ["Más vale que no llegue tarde."],
      doneForToday: ["Se acabó por hoy."],
      putsFeetUp: ["Y ahora, a poner los pies en alto."],
      muchToSee: ["Tanto que ver y tan poco tiempo."],
      forgetsHome: ["Ni me he acordado de casa."],
      dressedToDance: ["Llevo mis zapatos de baile."],
      dontWaitUp: ["¡Hoy no me espere!"],
      couldDoWithCoffee: ["Me vendría bien un café."],
      nobodyBeforeCoffee: ["Sin un café no soy persona."],
      hadToGetOut: ["Tenía que salir de esa habitación."],
      stretchesLegs: ["Voy a estirar las piernas."],
      sings: ["♪ Ay, la luna en mi zapato ♪", "♪ y el sombrero en un rincón ♪"],
      singsOn: ["♪ Con un poste bailé un rato ♪", "♪ y me dio su corazón ♪"],
      singsMore: ["♪ Giran todas las estrellas ♪", "♪ y este suelo gira más ♪"],
      singsGoodNight: [
        "♪ Buenas noches, puertecita ♪",
        "♪ ¿cuál de todas tú serás? ♪",
      ],
      singsSoftly: [
        "♪ …ay, la luna… en mi zapato… ♪",
        "♪ …la luna, la luna… ♪",
      ],
      singsSoftlyOn: [
        "♪ …buenas noches, puertecita… ♪",
        "♪ …noches, noches… ♪",
      ],
      saysSorry: ["Shhh… ¡perdón!"],
      ohMyBack: ["Ay, mi espalda."],
      goesAsFastAsSheCan: ["Voy todo lo rápido que puedo, cielo."],
      youShouldSeeWhatTheyLeave: ["Si vieras cómo lo dejan todo."],
      isOnHerBreak: ["Estoy en mi descanso, cielo."],
      fiveMoreMinutes: ["Cinco minutitos más."],
      hasBusToCatch: ["Se me va el autobús."],
      willBeDirtyTomorrow: ["Mañana seguirá sucio, cielo."],
      asksForTowel: [
        "Hola, llamo de la habitación {{room}}.",
        "¿Podría traerme otra toalla?",
      ],
      thanksOnPhone: ["¡Muchas gracias!", "Hasta luego."],
      getsTowel: ["¡Ah, la toalla!", "Muchísimas gracias."],
      getsTowelLate: ["Ah, la toalla.", "Ya casi ni la esperaba."],
      asksForCoffee: [
        "Hola, llamo de la habitación {{room}}.",
        "¿Me podría subir un café?",
      ],
      getsCoffee: ["¡Ah, mi café!", "Me salva usted la vida."],
      getsCoffeeLate: ["Ah, el café.", "Ya está casi frío."],
      saysToiletBlocked: [
        "Hola, llamo de la habitación {{room}}.",
        "Me temo que el váter está atascado.",
      ],
      toiletWorks: ["¡Ah, ya funciona!", "Muchísimas gracias."],
      toiletWorksLate: ["Ah, ya funciona.", "Pues ha tardado lo suyo."],
      findsRoomMadeUp: ["¡Ay, qué bonito está todo!"],
      findsRoomNotMadeUp: ["Aquí no ha pasado nadie…"],
      isThatToLieThere: ["¿Eso tiene que estar ahí tirado?"],
      somebodyCouldTrip: ["Alguien podría tropezar con eso."],
      doesNobodyTidy: ["¿Aquí nadie recoge nada?"],
      whatKindOfInn: ["¿No hay café?", "¿Qué clase de posada es esta?"],
      machineIsEmpty: ["Vacía.", "Cómo no."],
      onlyWantedOne: ["Yo solo quería una taza de café…"],
      smellsGood: ["Mmm, qué bien huele."],
      justWhatINeeded: ["Ah, justo lo que necesitaba."],
      hasReservation: [
        "Tengo reservada la habitación principal.",
        "¿Me da la llave, por favor?",
      ],
      charmingPlace: ["¡Qué posada tan encantadora!"],
      noRush: ["¡No hay ninguna prisa!"],
      helpsHimself: ["Ya la cojo yo. ¡Gracias!"],
      wontMind: ["Ah, no les importará."],
      getsTheKids: ["¡Genial! Voy a buscar a los niños."],
      sleptWell: ["¡Qué posada tan tranquila!", "Dormimos como bebés."],
      whatDidIMiss: ["¿Qué me he perdido?", "En realidad, me da igual."],
      whatThe: ["¿Pero qué…?"],
      whoseAreThese: ["¡¿DE QUIÉN SON?!"],
      askedForQuiet: ["¡Pedí una habitación TRANQUILA!"],
      thereAreMore: ["¡¿HAY MÁS?!"],
      looksOut: ["Ni hablar."],
      looksOutToo: ["¿¡Pero qué COÑO!?"],
      looksOutLast: ["Ay, Dios mío."],
      wantsMaster: ["¡QUIERO LA HABITACIÓN PRINCIPAL!"],
      wasHereFirst: ["¡YO LLEGUÉ PRIMERO!"],
      noIWas: ["¡NO, FUI YO!"],
      isWettest: ["¡Aquí nadie chorrea más que yo!"],
      toBackOfLine: ["¡Póngase a la COLA!"],
      stopShoving: ["¡Deje de EMPUJARME!"],
      heldDoorForYou: ["¡Si le aguanté la PUERTA!"],
      hasBadBack: ["¡A mí me duele la ESPALDA!"],
      overDeadBody: ["¡Por encima de mi cadáver!"],
    },
    complaint: {
      bed: [
        "Disculpe, pero la cama estaba sin hacer.",
        "Así no puedo dormir ahí.",
      ],
      floor: [
        "Disculpe,",
        "pero había cosas tiradas por el suelo.",
        "Así no puedo dormir ahí.",
      ],
      both: [
        "Disculpe, pero la cama estaba sin hacer",
        "y había cosas tiradas por el suelo.",
        "Así no puedo dormir ahí.",
      ],
    },
    choice: {
      cleanFirst: "Sí, solo tengo que limpiar la habitación un momento.",
      offerRoom5: "Tengo la habitación 5 para usted. 50.",
      offerRoom: "Tengo la habitación {{room}} para usted. {{price}}.",
      offerMaster: "Tengo la habitación principal para usted. 90.",
      letThemChoose: "Puede elegir usted.",
      noRoomTonight: "Lo siento, no nos queda ninguna habitación.",
      getItReady: "Voy a prepararla.",
      roomIsReady: "Su habitación ya está lista.",
      offerOther: "La habitación {{room}} ya está lista.",
      thankThem: "Gracias por alojarse con nosotros.",
      rightAway: "¡Claro! Un momento.",
      welcomeIn: "¡Bienvenido! Qué noche, ¿eh?",
      bringTowel: "Claro, ahora mismo le llevo una.",
      bringCoffee: "Claro, ahora le subo uno.",
      seeToIt: "Vaya. Ahora lo arreglo.",
      onMyWay: "¡Voy enseguida!",
      rightWithYou: "Enseguida estoy con usted.",
      goOn: "Continuar",
      payMortgage: "Pagar {{amount}}",
      goodNight: "Buenas noches",
      runningShoes: "Zapatillas de correr",
      goodMorning: "¡Buenos días!",
      goodAfternoon: "¡Buenas tardes!",
      goodEvening: "¡Buenas noches!",
      haveANiceDay: "¡Que tenga un buen día!",
      haveANiceEvening: "¡Que pase una buena noche!",
      sleepWell: "¡Que descanse!",
      enjoyYourStay: "¡Disfrute de su estancia!",
      safeTravels: "¡Que tenga un buen viaje!",
      keepItDown: "¡Chis! Hay gente durmiendo.",
      andStayOut: "¡Y no vuelvas!",
      theLights: "¡La luz! …¡Los fusibles!",
      neverAgain: "Nunca. Más.",
      theDoor: "¡LA PUERTA!",
      andStayShut: "¡Y no te abras más!",
      ouch: "¡AAAY! ¡Mi trasero!",
      itFollowsMe: "¡Me sigue! ¡A la puerta de la calle!",
      shutTheDoor: "¡Está fuera! ¡Rápido, a cerrar la puerta!",
    },
    report: {
      undone: "Quedó pendiente",
      title: "Fin del día",
      taken: "Ingresos de hoy",
      takenInAll: "En total hasta ahora",
      checkedOut: "Cuentas pagadas",
      nobody: "Hoy, nadie.",
    },
    mortgage: {
      title: "Gastos",
      due: "A pagar",
      have: "Tienes",
      today: "Hipoteca",
      wages: "Personal: Sally",
      before: "De los días anteriores",
      paid: "Está todo pagado.",
    },
    mortgageLeft:
      "No tienes más. Los otros {{amount}} se sumarán a lo de mañana.",
    shop: { title: "La tienda", have: "Tienes", yours: "Ya es tuyo" },
    aboutItem: { runningShoes: "Te mueves un {{percentFaster}} % más rápido." },
    missing: "Te faltan {{amount}}.",
    reason: {
      couldChoose: "Pudo elegir su habitación.",
      bed: "La cama estaba sin hacer.",
      floor: "Había cosas tiradas por el suelo.",
      both: "La cama estaba sin hacer y había cosas tiradas por el suelo.",
      longWait: "Esperó mucho tiempo.",
      disturbed: "Alguien entró en su habitación cuando ya se había instalado.",
      woken: "Le despertó el ruido en su habitación.",
      hungover: "Tenía resaca y quería tranquilidad.",
      heardSinging: "Alguien volvió cantando y le despertó.",
      ignored: "Te fuiste mientras te estaba hablando.",
      sawLitter: "Vio algo tirado por el suelo.",
      sawCobwebs: "Había telarañas por todas partes.",
      sawBrokenFloor: "Pasó horas entre tablas rotas.",
      doorLeftOpen: "Dejaron abierta la puerta de su habitación.",
      mouse: "Había un ratón en su habitación.",
      mouseGoneAtOnce: "Echaron al ratón de su habitación enseguida.",
      sawMouse: "Vio un ratón suelto por la posada.",
      gooseBit: "Le mordió un ganso.",
      lateWish: "Lo que pidió llegó tarde o no llegó.",
      noCoffee: "Quiso tomarse un café y la cafetera estaba vacía.",
      madeUp: "Arreglaron su habitación mientras estaba fuera.",
      notMadeUp: "Nadie arregló su habitación mientras estaba fuera.",
    },
    stars: "{{stars}} de 5 estrellas",
    checkingOut:
      "El huésped de la habitación {{room}} espera en recepción para irse",
    newAtDesk: "Hay un huésped nuevo en recepción",
    checkedOut:
      "Habitación {{room}}, cuenta pagada: {{amount}}, {{stars}} de 5 estrellas",
    roomNumber: "Habitación {{room}}",
    notMadeUp:
      "La habitación {{room}} está sin hacer. Por ella se pagan {{price}}.",
    masterNotMadeUp:
      "La habitación principal está sin hacer. Por ella se pagan {{price}}.",
    binLeft: "Falta vaciar la papelera de la habitación {{room}}.",
    masterBinLeft: "Falta vaciar la papelera de la habitación principal.",
    tap: {
      talk: "Hablar",
      giveKey: "Dar la llave de la habitación {{room}}",
      takeKey: "Tomar la llave de la habitación {{room}}",
      returnKey: "Devolver la llave de la habitación {{room}}",
      openDoor: "Abrir la puerta",
      closeDoor: "Cerrar la puerta",
      answerPhone: "Contestar el teléfono",
      goToBed: "Irse a la cama",
      greet: "Decir algo amable",
      calm: "Intentar calmarle",
      chat: "Hablar con Sally",
      hush: "Pedirle que baje la voz",
      binFull: "La papelera está llena",
      takeOut: "Sacar la bolsa",
      putInCan: "Echar la bolsa al cubo de basura",
      canFull: "El cubo de basura está lleno",
      emptyCan: "Sacar la bolsa grande",
      dump: "Tirar la bolsa al contenedor",
      hangBack: "Colgar las toallas en el toallero",
      takeTowel: "Tomar una toalla",
      returnTowel: "Devolver la toalla a su sitio",
      giveTowel: "Entregar la toalla",
      leaveTowel: "Dejar la toalla en la cama",
      pourCoffee: "Servir una taza de café",
      returnCup: "Devolver la taza",
      giveCoffee: "Entregar el café",
      leaveCoffee: "Dejar el café junto a la cama",
      stripBed: "Deshacer la cama",
      washLinen: "Meterla en la lavadora",
      swapWash: "Cambiarla por la ropa lavada",
      takeWash: "Sacar la ropa mojada de la lavadora",
      dryLinen: "Meterla en la secadora",
      swapDry: "Cambiarla por la ropa seca",
      takeDry: "Sacar la ropa limpia de la secadora",
      shelveLinen: "Devolver las sábanas limpias a su sitio",
      takeLinen: "Tomar sábanas limpias",
      notClean: "Antes hay que lavarla y secarla",
      noneClean: "No queda nada limpio",
      needsLinen: "Hacen falta sábanas limpias del almacén",
      takeUsedTowels: "Tomar las toallas usadas",
      hangTowels: "Colgar toallas limpias",
      needsTowels: "Hacen falta toallas limpias del almacén",
    },
    tapMaster: {
      giveKey: "Dar la llave de la habitación {{room}}, la principal",
      takeKey: "Tomar la llave de la habitación {{room}}, la principal",
      returnKey: "Devolver la llave de la habitación {{room}}, la principal",
    },
    doorCards: {
      doNotDisturb: "No molestar",
      makeUpRoom: "Arreglar cuarto",
      reserved: "Reservada",
    },
    pickUp: {
      towels: "Recoger las toallas",
      pillow: "Recoger la almohada",
      bottle: "Recoger la botella",
      tray: "Recoger la bandeja",
      newspaper: "Recoger el periódico",
      tin: "Recoger la lata vacía",
      crisps: "Recoger la bolsa de patatas",
      takeaway: "Recoger la caja de comida",
      shoe: "Recoger el zapato",
      sock: "Recoger el calcetín",
      book: "Recoger el libro",
      cards: "Recoger las cartas",
      bag: "Recoger la bolsa",
      bigBag: "Recoger la bolsa grande",
      towel: "Recoger la toalla",
      cup: "Recoger la taza de café",
      emptyCup: "Recoger la taza vacía",
      usedLinen: "Recoger las sábanas usadas",
      wetLinen: "Recoger las sábanas mojadas",
      cleanLinen: "Recoger las sábanas limpias",
      usedTowels: "Recoger las toallas usadas",
      wetTowels: "Recoger las toallas mojadas",
    },
    putDown: {
      towels: "Dejar las toallas",
      pillow: "Dejar la almohada",
      bottle: "Dejar la botella",
      tray: "Dejar la bandeja",
      newspaper: "Dejar el periódico",
      tin: "Dejar la lata vacía",
      crisps: "Dejar la bolsa de patatas",
      takeaway: "Dejar la caja de comida",
      shoe: "Dejar el zapato",
      sock: "Dejar el calcetín",
      book: "Dejar el libro",
      cards: "Dejar las cartas",
      bag: "Dejar la bolsa",
      bigBag: "Dejar la bolsa grande",
      towel: "Dejar la toalla",
      cup: "Dejar la taza de café",
      emptyCup: "Dejar la taza vacía",
      usedLinen: "Dejar las sábanas usadas",
      wetLinen: "Dejar las sábanas mojadas",
      cleanLinen: "Dejar las sábanas limpias",
      usedTowels: "Dejar las toallas usadas",
      wetTowels: "Dejar las toallas mojadas",
      linenAndTowels: "Dejar las sábanas y las toallas",
    },
    putBack: { pillow: "Devolver la almohada a la cama" },
    tidyAway: {
      shoe: "Guardar el zapato en el armario",
      sock: "Guardar el calcetín en el armario",
      book: "Dejar el libro en el escritorio",
      cards: "Dejar las cartas en el escritorio",
    },
    throwAway: {
      bottle: "Echar la botella a la papelera",
      tray: "Echar la bandeja a la papelera",
      newspaper: "Echar el periódico a la papelera",
      tin: "Echar la lata vacía a la papelera",
      crisps: "Echar la bolsa de patatas a la papelera",
      takeaway: "Echar la caja de comida a la papelera",
    },
    job: {
      mud: "Limpiar el barro",
      bed: "Hacer la cama",
      coffee: "Hacer café",
      toilet: "Desatascar el váter",
      fire: "Echar leña al fuego",
      fuses: "Volver a dar la luz",
      web: "Quitar la telaraña",
      board: "Reparar la tabla",
    },
    working: {
      mud: "Limpiando",
      bed: "Haciendo la cama",
      coffee: "Haciendo café",
      toilet: "Desatascando el váter",
      fire: "Echando leña al fuego",
      fuses: "Arreglando los fusibles",
      web: "Quitando la telaraña",
      board: "Reparando la tabla",
    },
    weekday: {
      friday: "Viernes",
      saturday: "Sábado",
      sunday: "Domingo",
      monday: "Lunes",
      tuesday: "Martes",
      wednesday: "Miércoles",
      thursday: "Jueves",
    },
    season: {
      spring: "primavera",
      summer: "verano",
      fall: "otoño",
      winter: "invierno",
    },
    dayOfSeason: "{{day}} de {{season}}",
    guest: "Huésped",
    hold: "Mantén",
    unfinished: "Sin terminar",
    talking: "Hablando",
    chomp: "¡ÑACA!",
    bang: "¡PUM!",
    away: "Ausente",
    asleep: "En la cama",
    bedtime: "Se hace tarde. Puedes irte a la cama en tu habitación.",
    bedWaiting: "Esperando a que el otro jugador se acueste",
    bedWaitingFor: "Esperando a que {{name}} se acueste",
    getUp: "Levantarse",
    needsWebGL:
      "Este juego necesita gráficos 3D (WebGL) y tu navegador no puede iniciarlos. Prueba a actualizarlo, a activar la aceleración por hardware en sus ajustes o a usar otro navegador.",
    waitingFor:
      "Esperando al jugador {{seat}}. Abre esta dirección en otra ventana, con seat={{seat}} en vez de seat={{own}}, y deja las dos a la vista, una al lado de la otra.",
    taken:
      "El jugador {{seat}} ya está jugando en otra ventana. Sigue allí, o cierra esa ventana y recarga esta.",
    otherVersion:
      "Uno de los dos tiene una versión más antigua del juego. Recargad las dos ventanas para jugar juntos.",
    lost: "El otro jugador no responde y el juego se ha parado. Seguirá solo en cuanto vuelva.",
    menu: {
      continue: "Continuar partida",
      playAlone: "Jugar a solas",
      withFriend: "Jugar con alguien",
      wentOn:
        "Después has jugado en otra ventana, así que la partida ha terminado aquí.",
      takeAway: "Llevar tu partida a otro ordenador",
      bringIn: "Traer una partida de otro ordenador",
      aboutCode:
        "Un código contiene esta partida tal como está ahora. En el otro ordenador, pulsa «Traer una partida de otro ordenador» en el menú y pégalo allí. Aquí también sigue guardada.",
      copyCode: "Copiar el código",
      codeCopied: "Copiado. Ahora envíalo al otro ordenador.",
      saveCode: "Código de la partida",
      whereFrom:
        "Consigue el código en el otro ordenador, con «Llevar tu partida a otro ordenador». Luego pégalo aquí.",
      bringItIn: "Traerla",
      bringThisIn: "¿Traer esta partida?",
      codeTakesPlace: "Ocupará el lugar de la guardada.",
      savedHere: "Guardada aquí",
      inCode: "En el código",
      newGame: "¿Empezar una partida nueva?",
      takesPlace: "Una partida nueva ocupará el lugar de la guardada.",
      hasChanged:
        "Lo que hay guardado aquí ha cambiado mientras tanto, así que se te pregunta otra vez.",
      startAnew: "Empezar de nuevo",
      joinTheirs: "¿Unirte a la partida de la otra persona?",
      theirsTakesPlace:
        "Ocupará el lugar de la partida con alguien que tienes guardada.",
      yoursIsFurther:
        "Tú también tienes guardada esta partida, y la tuya está más avanzada. Si te unes, la de la otra persona ocupará su lugar. Para seguir desde la tuya, vuelve y créala tú.",
      yours: "La tuya",
      theirs: "La de la otra persona",
      howTo: "Cómo se juega",
      move: "Caminar",
      run: "Correr",
      or: "o",
      arrows: "flechas",
      click: "clic",
      act: "Hablar, tomar cosas, abrir puertas",
      work: "Limpiar y arreglar",
      cleanRoom: "Limpiar una habitación",
      cleaning:
        "Con E recoges las cosas y las llevas a su sitio: la almohada a la cama, las toallas al toallero del baño, un zapato o un calcetín al armario, un libro o unas cartas al escritorio, la basura a la papelera de la habitación. Una habitación solo está limpia si su papelera también está vacía: la bolsa sale por la puerta de la calle, al contenedor. En el cubo de basura del cuarto de suministros caben 8 bolsas, y salen de él como una sola, grande. Cuando un huésped se ha ido, cambia las sábanas y las toallas, que puedes llevar juntas: deshaz la cama, toma las toallas usadas del toallero del baño y mete todo en la lavadora del cuarto de suministros, luego en la secadora y luego en los estantes. Haz la cama con sábanas limpias de allí y cuelga toallas limpias. El sitio de lo que llevas en las manos brilla, o si no la puerta que lleva allí. Cualquier cosa que un huésped vea tirada por el suelo cuesta una estrella.",
      yourName: "Tu nombre",
      optional: "opcional",
      host: "Crear una partida",
      hostNew: "Crear una partida nueva",
      enterCode: "Unirse con un código",
      code: "Código de la sala",
      join: "Unirse",
      badCode:
        "Eso no puede ser un código. Tiene 6 letras y números, como ABC234, y nunca 0, 1, I, L ni O.",
      back: "Volver",
      leave: "Salir de la sala",
      toMain: "Volver al menú",
      tryAgain: "Intentar de nuevo",
      reload: "Recargar",
      room: "Vuestra sala",
      opening: "Abriendo una sala…",
      connecting: "Conectando…",
      comingBack:
        "Se ha perdido la conexión. Intentando volver, durante dos minutos como mucho…",
      share: "La otra persona entra con este código o con un enlace.",
      copy: "Copiar enlace de invitación",
      copied: "Copiado. Ahora envíaselo a la otra persona.",
      notCopied: "Tu navegador no ha dejado copiarlo. Aquí está:",
      link: "Enlace de invitación",
      waiting: "Esperando a que entre la otra persona…",
      notFindable:
        "Sin contacto con el servicio que conecta a los jugadores. Nadie puede entrar hasta que vuelva.",
      otherVersion:
        "Alguien ha venido con otra versión del juego. Recargad las dos páginas y comparte el código nuevo.",
      failed: "Sin conexión",
      over: "La partida se ha parado",
      menu: "Menú",
      zoom: "Zoom (o rueda del ratón)",
      openMenu: "Abrir el menú",
      fullScreen: "Pantalla completa",
      leaveFullScreen: "Salir de pantalla completa",
      gamepad:
        "Mando: camina con el stick izquierdo y corre con RT. A hace de E, B vuelve atrás, LB y RB cambian el zoom y Start abre el menú.",
      paused:
        "La partida está en pausa. Está guardada: puedes salir y seguir en otro momento.",
      pausedUnsaved:
        "La partida está en pausa. En este navegador no se puede guardar: si sales, se acaba.",
      goesOn: "La partida sigue mientras tanto.",
      keepPlaying: "Seguir jugando",
      musicOn: "Música: sí",
      musicQuiet: "Música: baja",
      musicOff: "Música: no",
      leaveGame: "Salir de la partida",
      endsForBoth:
        "Entonces la partida se detiene para los dos. En este navegador no se puede guardar: solo la otra persona puede tenerla guardada.",
      stopsForBoth:
        "La otra persona no puede seguir sin ti. Está guardada: puedes volver a crearla en otro momento.",
      endGame: "Terminar la partida",
      you: "tú",
      someone: "La otra persona",
      yourFriend: "la otra persona",
      ready: "Listo",
      notReady: "Aún no",
    },
    problem: {
      codeTaken: "No se ha encontrado ninguna sala libre. Inténtalo de nuevo.",
      nobodyThere:
        "No hay ninguna sala con este código. Comprueba el código, y que la otra persona siga en la sala.",
      noNetwork:
        "No se puede llegar al servicio que conecta a los jugadores. Comprueba tu conexión a internet e inténtalo de nuevo.",
      unsupported:
        "Este navegador no puede conectar con otro jugador. Prueba una versión reciente de Chrome, Edge, Firefox o Safari.",
      cannotReach:
        "La sala existe, pero vuestras dos redes no dejan pasar la conexión. Otra red puede ayudar, como la de un móvil.",
      replaced:
        "Ahora estás jugando en otra ventana. Sigue allí y cierra esta.",
      full: "Ahora no puede entrar nadie más. Si estabas en esta partida, inténtalo otra vez en un minuto.",
      left: "La otra persona ha cerrado la sala.",
      other: "Algo ha fallado en la conexión. Inténtalo de nuevo.",
      otherVersion:
        "Tenéis versiones distintas del juego. Recargad las dos páginas y entra con el código nuevo.",
      lost: "Se ha perdido la conexión con la otra persona, y no ha vuelto.",
      gameLost:
        "Se ha perdido la conexión con la otra persona, y no ha vuelto. Si sigue jugando, inténtalo de nuevo.",
      gameOver: "La otra persona se ha ido, así que la partida se ha parado.",
    },
    unsaved: {
      gameLost:
        "Se ha perdido la conexión con la otra persona, y no ha vuelto. Si sigue jugando, inténtalo de nuevo: seguirás donde estabas. Si ha cerrado el juego, en este navegador no se ha podido guardar la partida. Pero si está guardada en el suyo, la otra persona puede volver a crearla.",
      gameOver:
        "La otra persona se ha ido, así que la partida se ha parado. En este navegador no se ha podido guardar. Pero si está guardada en el suyo, la otra persona puede volver a crearla.",
    },
    saved: {
      gameLost:
        "Se ha perdido la conexión con la otra persona, y no ha vuelto. Si sigue jugando, inténtalo de nuevo: seguirás donde estabas. Si ha cerrado el juego, la partida está guardada: cualquiera de los dos puede volver a crearla.",
      gameOver:
        "La otra persona se ha ido, así que la partida se ha parado. Está guardada: cualquiera de los dos puede volver a crearla.",
    },
    saveProblem: {
      newer:
        "Tu partida guardada es de una versión más nueva del juego. Recarga la página para tener esa versión y podrás seguir.",
      older:
        "Tu partida guardada es de una versión anterior del juego, que ya no se puede abrir. Empieza una nueva.",
      damaged: "Tu partida guardada está dañada y no se puede abrir.",
      notASave:
        "Lo que se guardó aquí no es una partida, o solo una parte, y no se puede abrir.",
      tooLong:
        "Lo que se guardó aquí es demasiado largo para ser una partida, y no se puede abrir.",
    },
    codeProblem: {
      unsupported:
        "Este navegador no puede crear ni leer códigos de partida. Prueba una versión reciente de Chrome, Edge, Firefox o Safari.",
      notACode:
        "Eso no es un código de partida. Empieza por INN1 y tiene cientos de letras y números.",
      damaged:
        "Este código está incompleto o dañado. Cópialo entero otra vez y pégalo aquí.",
      newer:
        "Este código es de una versión más nueva del juego. Recarga la página para tener esa versión y pégalo otra vez.",
      older:
        "Este código es de una versión anterior del juego, que ya no lo puede abrir. Empieza una partida nueva.",
      notKept:
        "El código es correcto, pero en este navegador no se puede guardar la partida.",
    },
    friend: {
      isHere: "{{name}} ya está aquí. Pulsad «Listo» los dos para empezar.",
      isReady: "{{name}} quiere empezar. ¿Y tú?",
      waitingFor: "Esperando a {{name}}…",
      hasGone: "{{name}} se ha ido. Puede volver con el mismo código.",
      gone: "{{name}} ha perdido la conexión. Esperando a que vuelva…",
      givenUp: "{{name}} no ha vuelto. Puede entrar quien tenga el código.",
      left: "{{name}} se ha ido. Puede entrar quien tenga el código.",
      back: "{{name}} ha vuelto.",
      came: "{{name}} ya está aquí.",
    },
    builtAt: "Actualizado {{when}}",
    skip: "Saltar",
    shout: "¡Un momento!",
    text: {
      sick: "Hoy no voy, cielo. La espalda. Tampoco limpié la habitación libre: la 5, al final del pasillo.",
    },
    skipWaiting: "Esperando al otro jugador",
    skipWaitedFor: "El otro jugador quiere saltar",
    skipWaitingFor: "Esperando a {{name}}",
    skipWaitedForBy: "{{name}} quiere saltar",
  },
}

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
    /** What is left of it once all the money there is has gone into it. */
    /** Money that is to be spent. */
    cost: (amount: number) => (amount > 0 ? `-${money(amount)}` : money(0)),
    mortgageLeft: (amount: number) =>
      i18n.t("mortgageLeft", { amount: money(amount) }),
    shop: (id: ShopId) => i18n.t(`shop.${id}`),
    item: (id: ItemId) => i18n.t(`choice.${id}`),
    aboutItem: (id: ItemId) => i18n.t(`aboutItem.${id}`, CONFIG.shop[id]),
    /** How much more money something in the shop takes. */
    missing: (amount: number) => i18n.t("missing", { amount: money(amount) }),
    payMortgage: (amount: number) =>
      i18n.t("choice.payMortgage", { amount: money(amount) }),
    reason: (reason: Reason) => i18n.t(`reason.${reason}`),
    stars: (stars: number) => i18n.t("stars", { stars }),
    checkingOut: (room: string) => i18n.t("checkingOut", { room }),
    newAtDesk: () => i18n.t("newAtDesk"),
    checkedOut: (about: CheckedOut) => i18n.t("checkedOut", about),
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
