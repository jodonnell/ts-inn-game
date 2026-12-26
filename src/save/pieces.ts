import { CONFIG } from "@/src/sim/config"
import { DIALOGUE } from "@/src/sim/dialogue"
import { STORY_LINES } from "@/src/sim/stories/lines"
import { innItemsIn, itemsIn } from "@/src/sim/shop"

/*
 * The pieces of text that most lengthen a code, as measured in long games: a code has one
 * character for each. Nothing gets lost by it, whatever a save says: a piece that isn't here,
 * or isn't there any more, is only packed as it is. So a new event needs nothing here. To
 * change these lists is another way to make a code: see WAY in code.ts.
 */

const ROOMS = ["room-1", "room-2", "room-3", "room-4", "room-5"]

/** Names of fields, as a save has them. */
const fields = (...names: readonly string[]) =>
  names.map((name) => `"${name}":`)
/** Words that fields have, or that lists do. */
const words = (...all: readonly string[]) => all.map((word) => `"${word}"`)
/** Where something is in each of these rooms, up to how far across it. */
const placesIn = (...rooms: readonly string[]) =>
  rooms.map((room) => `{"room":"${room}","x":`)

/**
 * Those that there are most of, with the characters that JSON never has as they are, of which
 * there are 32, and which take a byte.
 */
const SHORTEST = [
  ...[...fields("room", "x"), ',"y":', '"lobby"'],
  ...[...placesIn("lobby"), '"guest-', ":true", '","place":', "null"],
  ...fields("place", "id", "alarm", "is", "random", "day", "unanswered"),
  ...fields("waited", "kind", "nearWebs", "wrong", "awaitsLuggage", "doing"),
  ...[...words("room-5", "ordinary", "room-3", "hallway"), '"done":true'],
  ...['{"id":"egg-', '{"done":true}', '"holdall-1-guest-'],
  ...words("room-2", "room-4"),
]

/** And those that there are fewer of. Theirs take two bytes, from U+0080 to U+07FF. */
const SHORT = [
  // What the state has
  ...[',"state":{"step":', '"goose":"gone"', '"mice":{"room-3":"gone"}'],
  ...fields("arrivals", "bins", "boards", "closedRooms", "cups", "doors"),
  ...fields("earned", "fire", "fixtures", "goose", "gooseReturns", "grudge"),
  ...fields("guests", "hen", "inspections", "keys", "laundry", "litter"),
  ...fields("luggage", "maid", "mice", "mud", "paidUp", "payments", "phone"),
  ...fields("playFrom", "players", "power", "raccoon", "reopensOn", "spent"),
  ...fields("stormHit", "takenBefore", "towels", "trevor", "troubles"),
  ...fields("valued", "visit", "wind"),
  // And each of those
  ...[
    ...fields("back", "board", "calls", "clogged", "does", "due"),
    '"eggs":[',
  ],
  ...[...fields("from", "inAll", "inSince", "laid", "line", "lasts"), "false"],
  ...fields("loot", "missed", "mortgage", "onDay", "rings", "seen"),
  ...fields("sheets", "shift", "shop", "sits", "smokes", "step", "until"),
  ...fields("wages", "washer", "web", "what"),
  ...['"bird":{"place":', '"here":{"place":', '"shift":{"from":', '"way":['],
  ...['{"at":', '{"kind":"player","id":"', '{"kind":"used"}'],
  ...['{"kind":"inWash"}', '{"linen":"used"}', '{"linen":"none"}'],
  // What there is of guests and players
  ...fields("at", "bellSteps", "bitten", "busy", "busyUntil", "by", "calledAt"),
  ...fields("choice", "decided", "gooseBit", "kept", "left", "luggageCame"),
  ...fields("moveX", "moveY", "named", "nearBoards", "outing", "plumber"),
  ...fields("said", "says", "seat", "seesLitter", "shut", "sinceMud"),
  ...fields("slipped", "steps", "through"),
  ...['"waited":null,"unanswered":', '"waited":2400,', '"wrong":"both"'],
  ...['"luggageCame":"late"', '"outing":{"at":', '"says":{"line":"'],
  ...['"plumber":{"isReal":', '"knows":"', '","since":', '"soaked-guest"'],
  ...['"named":"edgar"', '"named":"kevin"', '"named":"percy"'],
  '"sleeper-room-',
  // Rooms, and the doors between them
  ...placesIn("hallway", "room-1", "room-2", "room-3", "room-4", "room-5"),
  ...[...placesIn("street", "manager-room"), 'null,"lobby",'],
  ...words("manager-room", "room-1", "street", "supply-closet"),
  ...words("hallway/lobby", "hallway/supply-closet", "lobby/manager-room"),
  ...words("lobby/street", "hallway/room-1", "hallway/room-2"),
  ...words("hallway/room-3", "hallway/room-4", "hallway/room-5"),
  // What guests are like, and what they do
  ...words("easygoing", "hurried", "earlyBird", "nightOwl", "partyAnimal"),
  ...words("work", "vacation", "party", "rest"),
  ...words("comeIn", "wait", "walk", "inspect", "stay", "return", "complain"),
  ...words("bringKey", "checkOut", "leave", "goOut", "out", "comeBack"),
  ...words("goSit", "sit", "goUp", "goAsk", "ask", "plumb"),
  ...words("reading", "working", "sleeping", "toBed", "both", "mess"),
  ...words("first", "later", "late", "inTime", "noticed"),
  ...words("coffee", "towel", "bin", "toilet", "sheets", "cobweb"),
  // What they give stars for, or take them off
  ...words("ready", "couldChoose", "complained", "longWait", "disturbed"),
  ...words("woken", "heardSinging", "heardChoir", "heardWasher"),
  ...words("heardKaraoke", "heardHiccups", "hiccupsCured", "heardAlarm"),
  ...words("ignored", "sawLitter", "sawCobwebs", "sawBrokenFloor"),
  ...words("doorLeftOpen", "mouse", "mouseGoneAtOnce", "sawMouse"),
  ...words("sawRaccoon", "trevorHome", "trevorGone", "gooseBit", "slipped"),
  ...words("stung", "heardBell", "lateWish", "leftOut", "noCoffee"),
  ...words("missedTaxi", "madeUp", "notMadeUp", "expectedMore"),
  ...words("luggageSoon", "luggageLate", "carriedLuggage", "cookies"),
  ...words("bathrobes", "coaxed", "carriedOut"),
  // Things
  ...['"holdall-2-guest-', '"holdall-3-guest-', '"suitcase-1-guest-'],
  ...['"suitcase-2-guest-', '"suitcase-3-guest-', '"wrapper-'],
  ...['"coffee-machine":', '"bed-3":', '"room-3-towels":', '-pillow":'],
  ...words("good-goldClock", "good-vase", "good-candlestick", "good-bust"),
  ...words("good-gramophone"),
  // That an inspector has noted
  ...['"mud:mud-', '"litter:', '"web:', '"board:'],
]

/** The rest of what fields are called and what they say, as seen in long games. */
const SELDOM = [
  ...fields("after", "again", "ajar", "alone", "answer", "asked", "asks"),
  ...fields("astray", "ate", "awake", "bags", "balls", "barks", "bat"),
  ...fields("batComesBy", "bedWaits", "bees", "began", "bell", "bids"),
  ...fields("blocked", "booked", "bookedAt", "bookings", "breakfast"),
  ...fields("brokenBed", "buckets", "bus", "call", "came", "cans", "carries"),
  ...fields("cat", "checkOutAt", "choir", "claims", "comes", "costs"),
  ...fields("count", "cup", "dark", "dog", "dogComesOn", "door", "dropsAt"),
  ...fields("dryer", "duet", "early", "ends", "envy", "far", "fed", "fedUp"),
  ...fields("feud", "feudWaits", "fighters", "flies", "foam", "freedAt"),
  ...fields("friends", "geyser", "goes", "goesHome", "guest", "hallMud"),
  ...fields("heard", "heldBy", "hiccups", "hiccupsAt", "hides", "home"),
  ...fields("hour", "hourOff", "how", "hurry", "inBed", "innOwns"),
  ...fields("inspector", "jobs", "keepsakes", "kitchen", "last", "lays"),
  ...fields("leaks", "leaves", "lockedIn", "look", "looked", "looks", "mark"),
  ...fields("message", "met", "mudLeft", "mug", "nap", "newBed", "next"),
  ...fields("nextAt", "noted", "numbers", "oldKeys", "on", "openSince"),
  ...fields("opensOn", "over", "owner", "pair", "parrot", "partyWaits"),
  ...fields("pileUp", "pottersTo", "prints", "priscilla", "priscillaWaits"),
  ...fields("proof", "reads", "reservation", "reserves", "rests", "reviewer"),
  ...fields("riders", "ring", "ringsAt", "rises", "rooms", "seanceBy"),
  ...fields("seats", "seenBy", "served", "shoe", "shower", "singersGo"),
  ...fields("sitsIn", "skunk", "sleepwalks", "smoke", "smokedOut", "snack"),
  ...fields("snowFight", "soundUntil", "spare", "spots", "spreadsFrom"),
  ...fields("stolen", "stop", "stopped", "stormIn", "stuckAt", "takes"),
  ...fields("taxiAt", "then", "thick", "thief", "thiefWaits", "tips"),
  ...fields("tipsy", "to", "toddler", "toddlerWaits", "toilets", "told"),
  ...fields("took", "trainAt", "upset", "valuer", "version", "voice"),
  ...fields("walker", "wants", "warmth", "webs", "wedding", "went", "were"),
  ...fields("who", "with", "wontLeave", "writes"),
  ...words("about", "andStayOut", "askForTools", "askWhatsWrong", "asks"),
  ...words("atMachine", "badly", "bangs", "bed", "bell", "caller", "carla"),
  ...words("carried", "charges", "clean", "clover", "desk", "dog", "dressed"),
  ...words("dryLinen", "enters", "floor", "follows", "foundOut", "fussy"),
  ...words("getCoffee", "giggles", "gloats", "goIn", "goSteal", "goes"),
  ...words("goesHome", "guest", "heart", "heels", "henParty", "hisses"),
  ...words("holdsOut", "home", "homes", "honks", "hotWaterForTwo"),
  ...words("inPajamas", "itFollowsMe", "lastYear", "leaves", "letter"),
  ...words("lost", "loudly", "mug", "napkin", "naps", "neil", "never"),
  ...words("notReady", "notYet", "off", "onWay", "otherInn", "ouch"),
  ...words("outside", "panics", "planner", "postcard", "potter", "protest"),
  ...words("rests", "returnTowel", "roams", "runs", "sally", "shakes"),
  ...words("showers", "sitting", "stalks", "star", "strays", "stripBed"),
  ...words("struts", "stuck", "swapWash", "takeDry", "takeTowel"),
  ...words("takeUsedTowels", "takesBed", "theLights", "thermos", "toAsk"),
  ...words("toDesk", "toLose", "toShower", "toast", "told", "trembles"),
  ...words("unseen", "waits", "wakes", "walks", "washLinen", "wedding"),
  ...words("wet", "wetInk"),
]

/**
 * What came to the lists of the game after codes were made with them. Theirs come last, for
 * each code from before to stand for the same as it did.
 */
const ADDED: readonly string[] = words(
  ...["phonesLuggageDown", "readyLights", "begsForRoom"],
  ...["leftBox", "motherIsInIt", "comesForMother", "cameForBox"],
  ...["waitsForBox", "getsBox", "getsBoxCold", "looksForJane"],
  ...["youAreNotJane", "areYouJane", "softWall", "wallWasSoft"],
  ...["thereSheIs", "noJaneAtAll", "wasAsleep", "notYourDoor"],
  ...["noJaneHere", "tryNextDoor", "isHerBob", "lostBob"],
  ...["waitsUpForBob", "inMillLobby", "backInMillLobby", "seesMill"],
  ...[
    "hearsMill",
    "inLighthouseLobby",
    "backInLighthouseLobby",
    "seesLighthouse",
  ],
  ...["hearsLighthouse", "inStagLobby", "backInStagLobby", "seesStag"],
  ...["hearsStag", "readsTheSign", "signSaysNo", "meetsInLobby"],
  ...["worriesInLobby", "staysInLobby", "leavesLobby", "isInAnother"],
  ...["findsThem", "wasHereAllAlong", "fetchesMother"],
  ...["nobodyCounts", "oneMoreSlice", "asleepInAMinute", "goesNowhere"],
  ...["ateHalf", "goesHungry", "getsMore", "ownsUp"],
  ...["wentWithout", "paysForCheese", "isLetOff"],
  ...["ramonaComes", "ramonaEatsOff", "ramonaIdle", "ramonaLeaves"],
  "ramonaNext",
  ...["mortimerComes", "mortimerNext", "mortimerLaidOut", "mortimerIdle"],
  "mortimerLeaves",
  ...Object.keys(STORY_LINES),
  "noTaxi",
)

/** And what the rules have a list of: what guests say and give stars for, and what is sold. */
const OF_GAME = [
  ...words(...Object.keys(DIALOGUE), ...Object.keys(CONFIG.stars)),
  ...words(...innItemsIn(CONFIG), ...itemsIn(CONFIG)),
  ...words(...ROOMS.map((room) => `bed:${room}`)),
  ...ROOMS.flatMap((room, i) => [
    `bed-${i + 1}`,
    `${room}-towels`,
    `${room}-pillow`,
  ]).map((id) => `"${id}":`),
].filter((piece) => !ADDED.includes(piece))

/**
 * Codes that players have go by the place of a piece in these lists. So add new ones at the
 * end, or raise FIRST_READ in code.ts.
 */
/** Each piece with its character, the longest first, as others may be part of it. */
const PIECES = [
  ...SHORTEST.map((long, i) => ({ long, short: String.fromCharCode(i) })),
  ...[...new Set([...SHORT, ...SELDOM, ...OF_GAME, ...ADDED])].map(
    (long, i) => ({
      ...{ long, short: String.fromCharCode(0x80 + i) },
    }),
  ),
].toSorted((one, other) => other.long.length - one.long.length)

/** The same JSON without any character that stands for a piece, if somebody's name has one. */
const escaped = (save: string) =>
  save.replace(
    /[\u0080-\u07ff]/g,
    (character) =>
      `\\u${character.charCodeAt(0).toString(16).padStart(4, "0")}`,
  )

/** JSON with all pieces as their characters. */
export const shortened = (save: string): string =>
  PIECES.reduce(
    (text, { long, short }) => text.replaceAll(long, short),
    escaped(save),
  )

const LONG = new Map(PIECES.map(({ long, short }) => [short, long]))

/** And the JSON that such a text was made of. In one go, as the text may be one to choke on. */
export const lengthened = (text: string): string =>
  text.replace(
    // eslint-disable-next-line no-control-regex
    /[\0-\x1f\u0080-\u07ff]/g,
    (short) => LONG.get(short) ?? short,
  )
