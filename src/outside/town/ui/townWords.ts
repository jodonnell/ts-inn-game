import type { MapId } from "@/src/outside/combat/sim/yard/arena"
import type { LootId, RescuedId } from "@/src/outside/town/sim/place"
import type { MealId, WareId } from "@/src/outside/town/sim/gives"
import type { HeardId, LineId } from "@/src/outside/town/sim/lines"
import type { Freed } from "@/src/outside/town/sim/state"
import type { Call, Hint, Tip } from "./townHud"
import type { Locale } from "@/src/shared/ui/locale"
import { REGULAR_WORDS, type RegularWords } from "./regularWords"
import { STORIES_OF_OLD, STORY_WORDS, type StoryWords } from "./storyWords"
import { STAFF_OF_OLD, STAFF_WORDS } from "./staffWords"

/*
 * All that is said and written about the town, at the inn and in the street. It is kept apart
 * from the words of the inn, as the yard's are.
 */

type Doing = Freed["does"]

export type TownWords = Readonly<{
  /** Each line in its parts: see lines.ts in sim/town. */
  lines: Readonly<Record<LineId, readonly string[]>>
  /** Whom one can bring home: their name, and what they say out there, by what they are doing. */
  people: Readonly<
    Record<
      RescuedId,
      Readonly<{
        name: string
        says: Readonly<Record<Doing, readonly string[]>>
        /** On the note of who came home with them */
        came: string
      }>
    >
  >
  /** The same of a guest of the inn who sat down out there. */
  stray: Readonly<Record<Doing, readonly string[]>>
  /** The same of one who is walked somewhere, on the way and once they are there. */
  walked: Readonly<Record<"along" | "there", readonly string[]>>
  loot: Readonly<Record<LootId, string>>
  /** What each is good for. */
  uses: Readonly<Record<LootId, string>>
  /** Where one would look for what the inn needs for something, if it says so. */
  lookFor: Readonly<Partial<Record<LootId, string>>>
  /** Of what draws those who hunt. Nobody knows why it does. */
  draws: string
  heard: string
  tasks: Readonly<Record<HeardId, string>>
  /** Where something is, by the id of a building of the map or a part of it. */
  places: Readonly<Record<string, string>>
  somewhere: string
  bag: (place: string) => string
  friendsBag: (place: string) => string
  oneChance: string
  stock: string
  wares: Readonly<Record<WareId, string>>
  /** Nothing is said of money where it costs none. */
  price: (dollars: number, needs: readonly string[]) => string
  needs: (many: number, what: string) => string
  meals: Readonly<Record<MealId, string>>
  /** What E does. */
  does: Readonly<{
    talk: string
    refuel: string
    /** So many portions out of the rain barrel, or none while there is no whole one. */
    takeWater: (portions: number) => string
    openChest: string
    /** For somebody who was brought home, to live in. */
    giveRoom: (name: string, room: string) => string
    /** All that who lives here makes at their work. */
    bench: (name: string) => string
    roomNotReady: (room: string) => string
    putDown: string
    sell: string
    openShop: string
    goOn: string
    end: string
    buy: (ware: string) => string
    make: (ware: string) => string
    cannotBuy: string
    takeBread: string
    giveBread: string
    eat: (meal: string) => string
    rest: string
    search: string
    fetchBag: string
    free: string
    helpUp: string
    pump: string
    pumping: string
    takeCan: string
    canIsTooBig: string
    pumpIsDry: string
    siphon: string
    smallCanIsTooBig: string
    bagIsFull: string
    pickUp: string
    dropIsTooBig: string
  }>
  /** Why no fuel can be poured into the generator, and how long it lasts. */
  cannotRefuel: Readonly<Record<"fuel" | "room", string>>
  noFuel: string
  fuelFor: (days: number) => string
  /** The air at the inn, while it isn't good: the scrubber is at it, it clears by itself, has no power, it is nearly gone, or the filter is full. */
  air: Readonly<Record<"clears" | "airs" | "bad" | "worst" | "clogged", string>>
  /** At the inn, as a surge comes and while it is there, and of both once the scrubber is sealed. */
  surge: Readonly<Record<"warns" | "on" | "sealed", string>>
  isDry: string
  hasNoFood: string
  opensAt: string
  isOpen: string
  resting: string
  carriesBread: string
  /** What they say to themselves on the first morning. */
  looksForFood: string
  /** By who mends it, of a blue heart. */
  broken: string
  wantsBread: string
  found: string
  /** The chest at the inn, and what F does there */
  chest: string
  putAway: string
  /** The first time that one comes home with something, and at what is built with that */
  isToUnpack: string
  isInPack: string
  /** What each step is good for that the scrubber is made better by, at that */
  betterScrubber: readonly string[]
  /** What it is called beside a guest who buys what is in it, and what E does there */
  sells: string
  sell: string
  /** What X does at home, in both */
  trash: string
  pack: string
  empty: string
  unknown: string
  drag: string
  turn: string
  shove: string
  arrows: string
  take: string
  takeAll: string
  leave: string
  places_: (used: number, most: number) => string
  worth: (dollars: number) => string
  /** How far one's steps are heard with what one carries, from an empty backpack to a full one. */
  loud: Readonly<{ name: string; levels: readonly string[] }>
  home: string
  yourSuitcase: string
  friendsSuitcase: string
  dawn: string
  /** The clock at the top: how long one can still be outdoors. */
  outdoors: string
  outOfTime: string
  /** In the opening, on whose trip both go together */
  waitsForFriend: (seconds: number) => string
  friendWaits: (seconds: number) => string
  /** What is to be seen to at the inn, for who is out while a friend minds it. */
  calls: Readonly<Record<Call, string>>
  /** The friend who is out, for who minds the inn: with what is left of their time, or down. */
  friendOut: (left: string) => string
  friendDown: string
  leaving: string
  leavingSomebody: string
  goHome: string
  /** What to do now on the first trip, and with which key or button, if it needs saying. */
  hints: Readonly<
    Record<Hint, Readonly<{ keys?: string; pad?: string; does: string }>>
  >
  /** Where that is, on its mark. */
  fuel: string
  keys: readonly (readonly [string, string])[]
  news: Readonly<{
    home: string
    dawn: string
    down: string
    /** After there was no air left at the inn: that the guests are gone, and with what. */
    noAir: string
    /** The same for who comes home after it. */
    noAirLeft: string
    lost: (things: readonly string[]) => string
    unpaid: string
    nothing: string
    left: (place: string) => string
    total: (dollars: number) => string
  }>
  /** What went on at the inn while everybody was out, each a sentence. */
  meanwhile: Readonly<{
    waits: (many: number) => string
    rings: string
    /** By the numbers of the rooms. */
    left: (rooms: readonly string[]) => string
    gaveUp: (many: number) => string
    power: string
    fire: string
    air: string
    battery: (hours: number) => string
    nothing: string
  }>
  trophy: string
  /** Those who come back. */
  regulars: Omit<RegularWords, "lines">
}> &
  Pick<StoryWords, "wishes" | "isHere" | "isKept" | "gives" | "errands">

/**
 * What is said otherwise on trips that aren't for the inn. Nobody pays for anything there, so nothing has a price,
 * and the time of day isn't told.
 */
export type TripWords = Readonly<{
  /** What each thing is good for there. */
  uses: Readonly<Record<LootId, string>>
  /** So many things in there are still to be uncovered, which "take all" leaves. */
  toCome: (many: number) => string
  /** Few keys at a time, in place of all of them at once. */
  tips: Readonly<
    Record<
      Tip,
      readonly Readonly<{ keys: string; pad?: string; does: string }>[]
    >
  >
}>

const listOf = (locale: Locale, all: readonly string[]) =>
  new Intl.ListFormat(locale).format(all)

export const TOWN_WORDS: Readonly<Record<Locale, TownWords>> = {
  en: {
    regulars: REGULAR_WORDS.en,
    ...{ wishes: STORY_WORDS.en.wishes, isHere: STORY_WORDS.en.isHere },
    isKept: STORY_WORDS.en.isKept,
    ...{ gives: STORY_WORDS.en.gives, errands: STORY_WORDS.en.errands },
    lines: {
      ...STAFF_WORDS.en.lines,
      tellerTells: [
        "I don't sleep. So I listen. Do you know what one hears at night in this town?",
        "Hammering. From the workshop across the road, in the woods. Somebody mends pans in there. At three in the morning.",
        "He hasn't come out for days. Others go in circles round it. I'd have gone, but I'm on holiday.",
      ],
      ...STORY_WORDS.en.lines,
      ...REGULAR_WORDS.en.lines,
      leaverTells: [
        "Lovely stay. Quiet. I slept right through whatever that was last night.",
        "You know the diner up the road? I passed it on my way here. The fridge in its kitchen hums, and I saw it through the hatch: full. Nobody has touched it.",
        "I would have had a sandwich. But every table was taken, and not one of them looked up.",
      ],
      armorerThanks: [
        "Four dents in this pot. Three of them are new.",
        "It was only the one pan too many. I said I'd have it done by Tuesday, and then there they all were, at the window. In bathrobes.",
        "I pay what I owe. Give me a table and a door that shuts, and I'll show you what I can do with a pan.",
      ],
      armorerTells: [
        "Hold a good pan to a wall, and you hear all sorts.",
        "There was knocking, up at the diner. Right at the back. Three times, a pause, three times.",
        "The others don't knock. They just sit there. So that's somebody with manners.",
      ],
      armorerWorks: ["Quiet, please. I'm listening to the metal."],
      armorerRests: ["I'm not idle. I'm letting something cool."],
      armorerHasNoRoom: [
        "I can't hammer in a lobby. People are reading. Is there a room for me, with a table in it?",
      ],
      armorerPlate: [
        "Here. For the room. I beat my second-best pan flat for it.",
        "You wear it under the coat, on the left. No. Your left.",
        "It stops one of anything. Then it's a pan with a hole, and you bring it to me. Ten dollars. The hole you can keep.",
      ],
      armorerMends: [
        "There. Flatter than before. Do mind the next one, it was a good pan.",
      ],
      armorerIsHungry: [
        "I don't hammer on an empty stomach. I miss, and then it's my thumb.",
      ],
      armorerIsThirsty: ["Not a drop today. My mouth is as dry as a skillet."],
      armorerInDark: [
        "Who hammers in the dark is soon called Lefty. Bring me light first.",
      ],
      armorerInBadAir: [
        "I see two nails and one thumb. In this air I put the hammer down.",
      ],
      armorerGetsRoom: [
        "A door of my own. And it shuts. I've had enough of windows for a while.",
        "The table is a bit low for hammering. You won't hear a thing. Well. You'll hear something.",
      ],
      bakerThanks: [
        "So it was you. I had made my peace with the rye, you know.",
        "Nine nights in a cold room. One learns a lot about oneself. Mostly that one is out of butter.",
        "I don't do speeches. I do bread, wherever there is a kitchen.",
      ],
      bakerTells: [
        "One more thing, since you will go out there anyway.",
        "An ambulance went by my wall one night, and on into the woods behind the diner. It never came back. Ever since then I've heard somebody sweeping out there.",
        "And complaining. The others don't mind a bit of dust. Eat something first.",
      ],
      bakerBakes: ["It rises, or it doesn't. Don't stare at it."],
      bakerHasNoFlour: [
        "No flour. I can bake you a very small amount of nothing.",
      ],
      bakerRests: ["I have been up since four. This is my evening."],
      bakerHasNoRoom: [
        "I can't bake after a night on a chair. Is there a bed to be had?",
      ],
      bakerIsHungry: [
        "A baker with nothing to eat. People would laugh, if they had anything to eat.",
      ],
      bakerIsThirsty: [
        "Dough is flour and water. So am I, it turns out. We're out of water.",
      ],
      bakerInDark: [
        "In this dark I'd bake the salt and season with the flour.",
      ],
      bakerInBadAir: [
        "In this air not even the dough gets up. Nor do I, for long.",
      ],
      bakerGetsRoom: [
        "A mattress. I had begun to think of sacks of rye as soft.",
        "Don't wake me before four. After four, I wake you.",
      ],
      bakerHasNoOven: [
        "Up at four, dressed at five, and nowhere to bake. Find this house a stove, and I'll do the rest.",
      ],
    },
    people: {
      ...STAFF_WORDS.en.people,
      armorer: {
        name: "Ambrose",
        came: "Ambrose came home with you.",
        says: {
          waits: [
            "We're closed! Your pan is ready on Tuesday!",
            "That's copper. Don't lick the copper!",
            "One at a time, please. And wipe your feet.",
          ],
          follows: [
            "Mind the pot. It's my best one.",
            "If I clank, say so.",
            "Eighty-one steps. I counted them, once.",
            "Who left that road out in the rain?",
          ],
          ducks: [
            "I'm a lid. I'm only a lid.",
            "Not the pot!",
            "That will leave a mark.",
          ],
          flees: [
            "I've left something on the stove!",
            "Tuesday! I said Tuesday!",
          ],
          hides: ["There's nobody here but pans.", "Come back tomorrow."],
        },
      },
      baker: {
        name: "Basil",
        came: "Basil came home with you.",
        says: {
          waits: [
            "Three knocks. That's me. The rest is them.",
            "We're closed!",
            "Is there anybody out there who chews with their mouth shut?",
          ],
          follows: [
            "After you.",
            "I've left the oven on. In March.",
            "Is it far? It never used to be far.",
            "Walk like a customer.",
          ],
          ducks: [
            "I'm a sack of flour. I'm a sack of flour.",
            "Not the hands! I need the hands!",
            "Tell me when it's over.",
          ],
          flees: ["No. No, thank you!", "I'm better off with the rye!"],
          hides: ["Tomorrow. Come back tomorrow.", "I'm not here."],
        },
      },
    },
    stray: {
      waits: [
        "It's a lovely evening. Is it evening?",
        "I'm nearly rested.",
        "I had a room number. It was a good one.",
      ],
      follows: [
        "Oh, it's you. From the desk.",
        "Is there still breakfast?",
        "Left foot. And then the other one.",
      ],
      ducks: ["I'll sit this one out.", "Is that a guest of yours?"],
      flees: ["I'd rather sit!", "No, I had a place!"],
      hides: ["I'm staying here. It's nice here."],
    },
    walked: {
      along: [
        "To the pumps, please. As we said.",
        "Ten past two. They were very clear about that.",
        "Not so fast. People will think that I'm keen.",
        "Do nod to them. It costs nothing.",
      ],
      there: [
        "This is it. You needn't wait.",
        "They'll be here any minute now. It was arranged.",
        "Do I look like somebody who is collected?",
      ],
    },
    loot: {
      medicine: "Medicine",
      flour: "Sack of flour",
      ...{ food: "Food from the diner", fuel: "Can of fuel" },
      littleFuel: "Small can of fuel",
      water: "Bottled water",
      wood: "Wood",
      metal: "Scrap metal",
      money: "Money",
      ...{ comb: "Comb", soap: "Soap", book: "Book" },
      ...{ blanket: "Blanket", wine: "Bottle of wine" },
      tins: "Tinned peaches",
      ...STORY_WORDS.en.loot,
      ...{ burner: "Burner for a stove", pots: "Pots and pans" },
      ...{ battery: "Car battery", seal: "Rubber seal" },
      bandage: "Bandage",
      cartridges: "Cartridges",
      coffee: "Real coffee",
      silver: "Silver",
      painting: "Painting",
      trophy: "Stuffed trout",
      ...{ nailer: "Nail gun", shotgun: "Shotgun" },
      ...{ nailer1: "Better nail gun", nailer2: "Much better nail gun" },
      nailer3: "Ambrose's best nail gun",
      ...{ shotgun1: "Better shotgun", shotgun2: "Much better shotgun" },
      shotgun3: "Ambrose's best shotgun",
      ...{ nails: "Nails", shells: "Shells" },
    },
    uses: {
      medicine: "for whoever is ill",
      flour: "a day of bread",
      food: "four portions, one a day for each",
      water: "four portions, one a day for each",
      fuel: "keeps the generator running for days, and the lights on",
      littleFuel: "keeps the generator running for a day",
      wood: "to build with, and for a larger backpack",
      metal: "to build with, for a magazine or a mask filter",
      money: "",
      comb: "all its teeth. Guests like that in a comb",
      soap: "still in its paper",
      book: "somebody stopped at page 94",
      blanket: "warm, and hardly smells of dog",
      wine: "a good year. Nobody remembers which",
      tins: "guests buy them, syrup and all",
      ...STORY_WORDS.en.uses,
      burner: "for the stove of the kitchen",
      pots: "for the kitchen. Nobody cooks in their hands",
      battery: "for the scrubber. It has outlived its car",
      seal: "for the scrubber. It fits nearly everything, but only nearly",
      bandage: "good for a scratch. Nothing out here leaves one",
      cartridges: "for the pistol",
      coffee: "guests pay more for bread with it",
      silver: "sells well",
      painting: "sells very well",
      trophy: "for the lobby. It looks at you.",
      nailer: "quiet, and good at a distance",
      shotgun: "one of these is enough. All of the street hears it.",
      nailer1: "holds more nails",
      nailer2: "holds more nails, and takes them quickly",
      nailer3: "one nail for two of them",
      shotgun1: "holds more shells",
      shotgun2: "holds more shells, and takes them quickly",
      shotgun3: "reaches further. All of the street still hears it.",
      nails: "for the nail gun",
      shells: "for the shotgun",
    },
    lookFor: {
      burner: "A van with one on board got as far as the gas station.",
      pots: "Somebody must have cooked at the diner.",
      battery: "There are cars at the gas station that go nowhere any more.",
      seal: "Loggers keep spares for everything. Their yard is past the ambulance.",
    },
    draws: "They find you sooner with it.",
    heard: "What I've heard",
    tasks: {
      ...STAFF_WORDS.en.tasks,
      armorer:
        "Somebody hammers at night in the workshop across the road, in the woods.",
      baker: "Somebody knocks at night at the back of the diner.",
      fridge: "A full fridge in the kitchen of the diner.",
      villa:
        "A painting in the locker of the garage, at the gas station. And somebody near it.",
    },
    places: {
      inn: "right outside the inn",
      innStreet: "in the street by the lido",
      bakery: "at the bakery",
      chemist: "at the chemist's",
      wash: "at the wash house",
      undertaker: "at the undertaker's",
      hardware: "at the hardware shop",
      church: "at the church",
      cemetery: "in the cemetery",
      park: "in the park",
      lido: "at the lido",
      petrol: "at the petrol station",
      school: "at the school",
      cinema: "at the cinema",
      station: "at the station",
      fair: "at the fair",
      hotel: "at the Grand Hotel",
      square: "on the square",
      longStreet: "in the long street",
      row: "among the houses past the square",
      lane: "in the lane behind the shops",
      fairLane: "on the way to the fair",
      churchLane: "in the lane by the church",
      avenue: "on the avenue",
      highway: "on the highway",
      westWoods: "in the woods by the jetty",
      eastWoods: "in the woods past the lot",
      millRoad: "on the old logging road",
      forest: "in the forest",
      camp: "at the camp in the forest",
      ambulance: "at the ambulance in the woods beyond the diner",
      pumps: "at the pumps",
      scrapyard: "behind the gas station",
      loggers: "in the loggers' yard, past the ambulance",
      bunkhouse: "in the loggers' house, past the ambulance",
      workshop: "at the workshop in the woods",
      diner: "in the diner",
      dinerKitchen: "in the kitchen of the diner",
      dinerAlley: "behind the diner",
      dinerLot: "in front of the diner",
      gasStation: "in the gas station",
    },
    somewhere: "out there",
    bag: (place) => `Your suitcase lies ${place}, with all in it.`,
    friendsBag: (place) => `The other suitcase lies ${place}.`,
    oneChance: "There is one chance to get it back: the next time out.",
    stock: "On the shelf",
    wares: {
      magazine: "Larger magazine",
      pistolReload: "Pistol that is loaded quickly",
      pistolQuiet: "Silencer for the pistol",
      knifeQuick: "Lighter knife",
      backpack: "Larger backpack",
      filter: "Filter for the mask, to stay out longer",
      plate: "Second plate, one more blue heart",
    },
    price: (dollars, needs) =>
      [...(dollars > 0 ? [`$${dollars}`] : []), ...needs].join(" + "),
    needs: (many, what) => (many > 1 ? `${many} × ${what}` : what),
    meals: { pancakes: "pancakes" },
    does: {
      talk: "Talk",
      refuel: "Pour in a can of fuel",
      takeWater: (portions) =>
        portions === 0
          ? "Not enough in the barrel yet. It fills when it rains"
          : portions === 1
            ? "Take the water: 1 portion"
            : `Take the water: ${portions} portions`,
      openChest: "Open the chest",
      giveRoom: (name, room) => `Give ${name} room ${room}, for good`,
      roomNotReady: (room) => `Room ${room} isn't ready for anybody`,
      bench: (name) => `See what ${name} can make`,
      putDown: "Put down what you brought to eat and drink",
      sell: "Sell them something",
      openShop: "Open the shop",
      goOn: "Go on",
      end: "Right",
      buy: (ware) => `Buy: ${ware}`,
      make: (ware) => `Make: ${ware}`,
      cannotBuy: "You haven't got what it takes",
      takeBread: "Take a loaf",
      giveBread: "Serve the bread",
      eat: (meal) => `Eat the ${meal} yourself, for out there`,
      rest: "Lie down until the evening",
      search: "Search",
      fetchBag: "Take it all back",
      free: "Hold to get them out",
      helpUp: "Hold to help them up",
      pump: "Start the pump. It is loud",
      pumping: "Hold to fill it faster",
      takeCan: "Take the can of fuel",
      canIsTooBig:
        "The can is full, and needs four places together. Tab opens your backpack",
      pumpIsDry: "Not a drop left",
      siphon: "Hold to get the fuel out of it",
      smallCanIsTooBig:
        "It has fuel, but a small can needs two places. Tab opens your backpack",
      bagIsFull: "Nothing in there fits into your backpack. Tab opens it",
      pickUp: "Pick it up",
      dropIsTooBig: "It doesn't fit into your backpack. Tab opens it",
    },
    cannotRefuel: {
      fuel: "The generator takes a can of fuel. The gas station has some, and a few cars a little",
      room: "There is no room in the tank for a whole can yet",
    },
    noFuel:
      "The generator is dry. It takes a can of fuel, in the lean-to behind the supply closet.",
    fuelFor: (days) =>
      days < 1
        ? "The generator won't last another day."
        : `The generator has fuel for ${days} ${days === 1 ? "day" : "days"}.`,
    surge: {
      warns: "The air is turning. Is there enough in the tank?",
      on: "Bad air all around. The generator burns twice as much.",
      sealed:
        "There's bad air about. With its seal on, the scrubber takes no more power for that.",
    },
    air: {
      clears: "The air is still bad, but the scrubber is at it.",
      airs: "The air is still bad, but it is clearing.",
      bad: "The air is getting bad. The scrubber stands still without power.",
      clogged: "The air is getting bad. The scrubber has choked.",
      worst:
        "There is hardly any good air left. The scrubber needs power, now.",
    },
    isDry: "There isn't enough water. By noon somebody will mind.",
    hasNoFood: "There isn't enough food. By noon somebody will mind.",
    opensAt: "Out by the front door from 6:00",
    isOpen: "Out by the front door, whenever you like.",
    resting: "Resting. Any step gets you up.",
    carriesBread: "A loaf in hand, for whoever asks for it",
    looksForFood: "I should see what is left in the supply closet.",
    broken: "There's a hole in my pan. I can see it from here.",
    wantsBread: "Is that bread I smell?",
    found: "Found",
    chest: "Chest",
    putAway: "put all away",
    isToUnpack:
      "What you brought is still in your backpack, and goes out with you again. Put it in the chest in the supply closet, or sell it to a guest.",
    isInPack: "Some of it is in your backpack. Put it in the chest first.",
    betterScrubber: [
      "A bigger filter: without power the air stays good for longer.",
      "A battery: without power the scrubber runs on by itself for some hours.",
      "A seal all around it: a surge won't make the generator burn more.",
    ],
    sells: "To be sold",
    sell: "sell",
    trash: "hold to throw away for good",
    pack: "Backpack",
    empty: "Nothing left",
    unknown: "Not searched yet",
    drag: "drag to move",
    turn: "turn",
    shove: "shove",
    arrows: "Shift + arrows",
    take: "take or put back",
    takeAll: "take all",
    leave: "leave",
    places_: (used, most) => `${used} of ${most} places`,
    worth: (dollars) => `$${dollars}`,
    loud: {
      name: "Your steps",
      levels: ["quiet", "a little loud", "loud", "very loud"],
    },
    home: "Home",
    yourSuitcase: "Your suitcase",
    friendsSuitcase: "Your friend's",
    dawn: "It gets light soon. Whoever isn't home by then leaves everything out here.",
    outdoors: "Time left outdoors",
    outOfTime: "Out of time. Nobody can help you up now.",
    waitsForFriend: (seconds) =>
      `Waiting for the other. Out in ${seconds} s all the same.`,
    friendWaits: (seconds) =>
      `The other is at the front door. You both go in ${seconds} s.`,
    calls: {
      rings: "The phone rings at the inn",
      power: "The lights are out at the inn",
      waits: "Somebody waits at the desk",
      ill: "Somebody has fallen ill at the inn",
      fetched: "A car takes your ill guest away",
      air: "The air is bad at the inn",
      turns: "The air is turning. Get off the street",
      surges: "Bad air. They notice you from far off now",
    },
    friendOut: (left) => `Your friend is out: ${left} left`,
    friendDown: "Your friend is down out there",
    leaving: "In you go",
    leavingSomebody: "Stay in the door to leave without them",
    goHome: "What you have counts once you are through the inn's door",
    hints: {
      fuel: { does: "One of the cars still has some fuel in it." },
      stay: { does: "No further in the dark. The fuel is here, by the door." },
      shoot: { keys: "Left button", pad: "RT", does: "Aim at it, and shoot" },
      roll: { keys: "Space", pad: "B", does: "Roll out of its way" },
      home: { does: "That will do. Back inside with it." },
      down: { does: "Only a scratch. Up again in a moment." },
    },
    fuel: "Fuel",
    keys: [
      ["WASD", "walk, which hardly anybody hears"],
      ["Shift", "run"],
      ["Mouse", "look, aim and shoot"],
      ["Space / right button", "roll"],
      ["R", "reload"],
      ["E", "search, help, free"],
      ["1 2 3", "take a weapon in hand"],
      ["Wheel", "next weapon"],
      ["Q", "last weapon"],
      ["Tab", "backpack"],
    ],
    news: {
      home: "Home",
      dawn: "It got light",
      down: "You wake up in your own bed. Nobody says how.",
      noAir: "You wake up in your own bed, and the air is good again.",
      noAirLeft: "There was no good air left in the inn.",
      lost: (things) =>
        `The guests got everybody out, and left without paying. Gone with them: ${listOf("en", things)}.`,
      unpaid: "The guests got everybody out, and left without paying.",
      nothing: "Empty hands. All of them your own, though.",
      left: (place) =>
        `Your suitcase lies ${place}, with all in it. You have one chance to get it back: the next time out.`,
      total: (dollars) => `Worth $${dollars} in all`,
    },
    meanwhile: {
      waits: (many) =>
        many === 1
          ? "Somebody waits at the desk."
          : `${many} wait at the desk.`,
      rings: "The phone rings.",
      left: (rooms) =>
        rooms.length === 1
          ? `Room ${rooms[0]} has left.`
          : `Rooms ${listOf("en", rooms)} have left.`,
      gaveUp: (many) =>
        `${many === 1 ? "Somebody" : many} gave up waiting for a room.`,
      power: "The lights went out.",
      fire: "The fire burned down.",
      air: "The air is bad.",
      battery: (hours) =>
        `The scrubber runs on its battery, for ${hours === 1 ? "one more hour" : `${hours} more hours`}.`,
      nothing: "Nobody has missed you.",
    },
    trophy: "Did that fish just wink at me?",
  },
  es: {
    regulars: REGULAR_WORDS.es,
    ...{ wishes: STORY_WORDS.es.wishes, isHere: STORY_WORDS.es.isHere },
    isKept: STORY_WORDS.es.isKept,
    ...{ gives: STORY_WORDS.es.gives, errands: STORY_WORDS.es.errands },
    lines: {
      ...STAFF_WORDS.es.lines,
      tellerTells: [
        "No duermo. Así que escucho. ¿Sabe lo que se oye de noche en este pueblo?",
        "Martillazos. En el taller de enfrente, en el bosque. Alguien arregla sartenes ahí dentro. A las tres de la mañana.",
        "Hace días que no sale. Otros le dan vueltas a la casa. Habría ido, pero estoy de vacaciones.",
      ],
      ...STORY_WORDS.es.lines,
      ...REGULAR_WORDS.es.lines,
      leaverTells: [
        "Una estancia preciosa. Tranquila. Dormí de un tirón, pasara lo que pasara anoche.",
        "¿Conoce la cafetería de ahí arriba? Pasé por delante al venir. La nevera de la cocina zumba, y la vi por la ventanilla: llena. Nadie la ha tocado.",
        "Me habría tomado un bocadillo. Pero todas las mesas estaban ocupadas, y nadie levantó la vista.",
      ],
      armorerThanks: [
        "Cuatro abolladuras en esta olla. Tres son nuevas.",
        "Fue solo una sartén de más. Dije que estaría para el martes, y de pronto los tenía a todos en la ventana. En albornoz.",
        "Yo pago lo que debo. Deme una mesa y una puerta que cierre, y le enseño lo que hago con una sartén.",
      ],
      armorerTells: [
        "Con una buena sartén pegada a la pared se oye de todo.",
        "Había golpes, en la cafetería de ahí arriba. Al fondo del todo. Tres, una pausa, tres.",
        "Los otros no llaman. Solo están sentados. Así que es alguien con educación.",
      ],
      armorerWorks: ["Silencio, por favor. Estoy escuchando el metal."],
      armorerRests: ["No estoy ocioso. Estoy dejando que algo se enfríe."],
      armorerHasNoRoom: [
        "No puedo dar martillazos en un vestíbulo. Hay gente leyendo. ¿Tiene una habitación para mí, con mesa?",
      ],
      armorerPlate: [
        "Tenga. Por la habitación. He aplanado mi segunda mejor sartén.",
        "Se lleva debajo del abrigo, a la izquierda. No. A su izquierda.",
        "Para un golpe de lo que sea. Después es una sartén con agujero, y me la trae. Diez dólares. El agujero se lo puede quedar.",
      ],
      armorerMends: [
        "Ya está. Más plana que antes. Cuidado con la próxima, que era buena sartén.",
      ],
      armorerIsHungry: [
        "Con el estómago vacío no martilleo. Fallo, y entonces es mi pulgar.",
      ],
      armorerIsThirsty: [
        "Hoy ni una gota. Tengo la boca más seca que una sartén.",
      ],
      armorerInDark: [
        "A quien martillea a oscuras pronto lo llaman el Zurdo. Primero traiga luz.",
      ],
      armorerInBadAir: [
        "Veo dos clavos y un solo pulgar. Con este aire suelto el martillo.",
      ],
      armorerGetsRoom: [
        "Una puerta mía. Y cierra. Ya he tenido bastantes ventanas por un tiempo.",
        "La mesa es algo baja para dar martillazos. No oirá nada. Bueno. Algo oirá.",
      ],
      bakerThanks: [
        "Así que fue usted. Yo ya había hecho las paces con el centeno.",
        "Nueve noches en una cámara fría. Una persona aprende mucho de sí misma. Sobre todo que no queda mantequilla.",
        "No se me dan los discursos. Se me da el pan, donde haya cocina.",
      ],
      bakerTells: [
        "Otra cosa, ya que va a salir de todos modos.",
        "Una noche pasó una ambulancia junto a mi pared, y siguió hacia el bosque, detrás de la cafetería. No volvió. Desde entonces oigo que alguien barre ahí fuera.",
        "Y que se queja. A los demás un poco de polvo les da igual. Coma algo antes.",
      ],
      bakerBakes: ["Sube, o no sube. No se le queda mirando."],
      bakerHasNoFlour: [
        "No hay harina. Puedo hornearle una cantidad muy pequeña de nada.",
      ],
      bakerRests: ["Llevo en pie desde las cuatro. Esto es mi noche."],
      bakerHasNoRoom: [
        "No puedo hornear tras una noche en una silla. ¿Queda alguna cama?",
      ],
      bakerIsHungry: [
        "Un panadero sin nada que comer. La gente se reiría, si tuviera qué comer.",
      ],
      bakerIsThirsty: [
        "La masa es harina y agua. Yo también, por lo visto. Y no queda agua.",
      ],
      bakerInDark: [
        "Con esta oscuridad hornearía la sal y echaría una pizca de harina.",
      ],
      bakerInBadAir: [
        "Con este aire no sube ni la masa. Y yo, tampoco mucho rato.",
      ],
      bakerGetsRoom: [
        "Un colchón. Ya empezaba a parecerme blando un saco de centeno.",
        "No me despierte antes de las cuatro. Después de las cuatro, despierto yo a los demás.",
      ],
      bakerHasNoOven: [
        "En pie a las cuatro, con ropa de faena a las cinco, y ni un horno. Consiga una cocina, y yo hago el resto.",
      ],
    },
    people: {
      ...STAFF_WORDS.es.people,
      armorer: {
        name: "Ambrosio",
        came: "Ambrosio ha venido contigo.",
        says: {
          waits: [
            "¡Está cerrado! ¡Su sartén estará el martes!",
            "Eso es cobre. ¡El cobre no se lame!",
            "De uno en uno, por favor. Y límpiense los pies.",
          ],
          follows: [
            "Cuidado con la olla. Es la mejor que tengo.",
            "Si hago ruido de lata, dígamelo.",
            "Ochenta y un pasos. Los conté una vez.",
            "¿Quién dejó esta carretera bajo la lluvia?",
          ],
          ducks: [
            "Soy una tapa. Solo soy una tapa.",
            "¡La olla no!",
            "Eso va a dejar marca.",
          ],
          flees: [
            "¡Me he dejado algo al fuego!",
            "¡El martes! ¡Dije el martes!",
          ],
          hides: ["Aquí solo hay sartenes.", "Vuelva mañana."],
        },
      },
      baker: {
        name: "Basilio",
        came: "Basilio ha venido contigo.",
        says: {
          waits: [
            "Tres golpes. Ese ruido es mío. El resto es de ellos.",
            "¡Está cerrado!",
            "¿Hay alguien ahí fuera que mastique con la boca cerrada?",
          ],
          follows: [
            "Usted primero.",
            "Me dejé el horno encendido. En marzo.",
            "¿Está lejos? Antes no estaba lejos.",
            "Ande como si fuera a comprar.",
          ],
          ducks: [
            "Soy un saco de harina. Soy un saco de harina.",
            "¡Las manos no! ¡Necesito las manos!",
            "Avíseme cuando acabe.",
          ],
          flees: ["No. ¡No, gracias!", "¡Estaba mejor con el centeno!"],
          hides: ["Mañana. Vuelva mañana.", "No hay nadie."],
        },
      },
    },
    stray: {
      waits: [
        "Qué tarde más bonita. ¿Es por la tarde?",
        "Ya casi he descansado.",
        "Yo tenía un número de habitación. Era de los buenos.",
      ],
      follows: [
        "Ah, es usted. De la recepción.",
        "¿Todavía hay desayuno?",
        "El pie izquierdo. Y luego el otro.",
      ],
      ducks: ["Yo esta me la salto.", "¿Es cliente suyo?"],
      flees: ["¡Prefiero sentarme!", "¡No, yo tenía un sitio!"],
      hides: ["Me quedo aquí. Se está bien aquí."],
    },
    walked: {
      along: [
        "A los surtidores, por favor. Como quedamos.",
        "A las dos y diez. Lo dejaron muy claro.",
        "No tan deprisa. Van a pensar que tengo ganas.",
        "Salúdelos con la cabeza. No cuesta nada.",
      ],
      there: [
        "Es aquí. No hace falta que espere.",
        "Llegarán en cualquier momento. Está acordado.",
        "¿Tengo cara de que vengan a recogerme?",
      ],
    },
    loot: {
      medicine: "Medicina",
      flour: "Saco de harina",
      ...{ food: "Comida de la cafetería", fuel: "Bidón de gasóleo" },
      littleFuel: "Bidón pequeño de gasóleo",
      water: "Agua embotellada",
      wood: "Madera",
      metal: "Chatarra",
      money: "Dinero",
      ...{ comb: "Peine", soap: "Jabón", book: "Libro" },
      ...{ blanket: "Manta", wine: "Botella de vino" },
      tins: "Melocotón en lata",
      ...STORY_WORDS.es.loot,
      ...{ burner: "Quemador de cocina", pots: "Ollas y sartenes" },
      ...{ battery: "Batería de coche", seal: "Junta de goma" },
      bandage: "Venda",
      cartridges: "Cartuchos",
      coffee: "Café de verdad",
      silver: "Plata",
      painting: "Cuadro",
      trophy: "Trucha disecada",
      ...{ nailer: "Clavadora", shotgun: "Escopeta" },
      ...{ nailer1: "Clavadora mejor", nailer2: "Clavadora mucho mejor" },
      nailer3: "La mejor clavadora de Ambrosio",
      ...{ shotgun1: "Escopeta mejor", shotgun2: "Escopeta mucho mejor" },
      shotgun3: "La mejor escopeta de Ambrosio",
      ...{ nails: "Clavos", shells: "Cartuchos de escopeta" },
    },
    uses: {
      medicine: "para quien esté en cama",
      flour: "pan para un día",
      food: "cuatro raciones, una al día por cabeza",
      water: "cuatro raciones, una al día por cabeza",
      fuel: "el generador anda varios días, y hay luz",
      littleFuel: "el generador anda un día",
      wood: "para hacer obras, y para una mochila más grande",
      metal: "para hacer obras, un cargador o un filtro de máscara",
      money: "",
      comb: "no le falta un diente. Eso gusta en un peine",
      soap: "aún en su papel",
      book: "alguien lo dejó en la página 94",
      blanket: "abriga, y apenas huele a perro",
      wine: "de un buen año. Nadie recuerda cuál",
      tins: "los huéspedes lo compran, con almíbar y todo",
      ...STORY_WORDS.es.uses,
      burner: "para el fogón de la cocina",
      pots: "para la cocina. Nadie guisa en las manos",
      battery: "para el depurador. Ha durado más que su coche",
      seal: "para el depurador. Encaja casi en todo, pero solo casi",
      bandage: "para un rasguño. Aquí fuera nada deja solo eso",
      cartridges: "para la pistola",
      coffee: "con él pagan más por el pan",
      silver: "se vende bien",
      painting: "se vende muy bien",
      trophy: "para el vestíbulo. Te mira.",
      nailer: "silenciosa, y buena de lejos",
      shotgun: "con uno basta. La oye toda la calle.",
      nailer1: "le caben más clavos",
      nailer2: "le caben más clavos, y se carga pronto",
      nailer3: "un clavo para dos",
      shotgun1: "le caben más cartuchos",
      shotgun2: "le caben más cartuchos, y se carga pronto",
      shotgun3: "llega más lejos. La sigue oyendo toda la calle.",
      nails: "para la clavadora",
      shells: "para la escopeta",
    },
    lookFor: {
      burner: "Una furgoneta que traía uno llegó hasta la gasolinera.",
      pots: "En la cafetería alguien tuvo que guisar.",
      battery: "En la gasolinera hay coches que ya no van a ninguna parte.",
      seal: "Los leñadores guardan recambios de todo. Su patio está más allá de la ambulancia.",
    },
    draws: "Con esto te encuentran antes.",
    heard: "Lo que he oído",
    tasks: {
      ...STAFF_WORDS.es.tasks,
      armorer:
        "Alguien da martillazos de noche en el taller de enfrente, en el bosque.",
      baker: "Alguien da golpes de noche al fondo de la cafetería.",
      fridge: "Una nevera llena en la cocina de la cafetería.",
      villa:
        "Un cuadro en la taquilla del taller, en la gasolinera. Y alguien cerca.",
    },
    places: {
      inn: "justo delante de la posada",
      innStreet: "en la calle de la piscina",
      bakery: "en la panadería",
      chemist: "en la farmacia",
      wash: "en la lavandería",
      undertaker: "en la funeraria",
      hardware: "en la ferretería",
      church: "en la iglesia",
      cemetery: "en el cementerio",
      park: "en el parque",
      lido: "en la piscina",
      petrol: "en la gasolinera",
      school: "en la escuela",
      cinema: "en el cine",
      station: "en la estación",
      fair: "en la feria",
      hotel: "en el Gran Hotel",
      square: "en la plaza",
      longStreet: "en la calle larga",
      row: "entre las casas pasada la plaza",
      lane: "en el callejón detrás de las tiendas",
      fairLane: "camino de la feria",
      churchLane: "en el callejón de la iglesia",
      avenue: "en la avenida",
      highway: "en la carretera",
      westWoods: "en el bosque junto al embarcadero",
      eastWoods: "en el bosque tras el aparcamiento",
      millRoad: "en la vieja pista de los madereros",
      forest: "en el bosque",
      camp: "en el campamento del bosque",
      ambulance: "en la ambulancia, en el bosque detrás de la cafetería",
      pumps: "junto a los surtidores",
      scrapyard: "detrás de la gasolinera",
      loggers: "en el patio de los leñadores, pasada la ambulancia",
      bunkhouse: "en la casa de los leñadores, pasada la ambulancia",
      workshop: "en el taller del bosque",
      diner: "en la cafetería",
      dinerKitchen: "en la cocina de la cafetería",
      dinerAlley: "detrás de la cafetería",
      dinerLot: "delante de la cafetería",
      gasStation: "en la gasolinera",
    },
    somewhere: "ahí fuera",
    bag: (place) => `Tu maleta está ${place}, con todo dentro.`,
    friendsBag: (place) => `La otra maleta está ${place}.`,
    oneChance:
      "Hay una sola ocasión de recuperarla: la próxima vez que se salga.",
    stock: "En la despensa",
    wares: {
      magazine: "Cargador más grande",
      pistolReload: "Pistola que se carga pronto",
      pistolQuiet: "Silenciador para la pistola",
      knifeQuick: "Cuchillo más ligero",
      backpack: "Mochila más grande",
      filter: "Filtro para la máscara, para aguantar más fuera",
      plate: "Segunda plancha, un corazón azul más",
    },
    price: (dollars, needs) =>
      [...(dollars > 0 ? [`$${dollars}`] : []), ...needs].join(" + "),
    needs: (many, what) => (many > 1 ? `${many} × ${what}` : what),
    meals: { pancakes: "las tortitas" },
    does: {
      talk: "Hablar",
      refuel: "Echar un bidón",
      takeWater: (portions) =>
        portions === 0
          ? "Aún hay poca agua en el barril. Se llena cuando llueve"
          : portions === 1
            ? "Coger el agua: 1 ración"
            : `Coger el agua: ${portions} raciones`,
      openChest: "Abrir el baúl",
      giveRoom: (name, room) =>
        `Dar la habitación ${room} a ${name}, para siempre`,
      roomNotReady: (room) => `La habitación ${room} no está lista`,
      bench: (name) => `Ver qué puede hacer ${name}`,
      putDown: "Dejar la comida y el agua que traes",
      sell: "Venderle algo",
      openShop: "Abrir la tienda",
      goOn: "Seguir",
      end: "Bien",
      buy: (ware) => `Comprar: ${ware}`,
      make: (ware) => `Hacer: ${ware}`,
      cannotBuy: "No tienes lo que hace falta",
      takeBread: "Coger un pan",
      giveBread: "Servir el pan",
      eat: (meal) => `Comerte ${meal}, para ahí fuera`,
      rest: "Echarte hasta la tarde",
      search: "Registrar",
      fetchBag: "Recuperarlo todo",
      free: "Mantener para sacar a quien está dentro",
      helpUp: "Mantener para ayudar a levantarse",
      pump: "Encender el surtidor. Hace ruido",
      pumping: "Mantener para llenarlo antes",
      takeCan: "Coger el bidón",
      canIsTooBig:
        "El bidón está lleno, y pide cuatro sitios juntos. Tab abre tu mochila",
      pumpIsDry: "No queda ni gota",
      siphon: "Mantener para sacarle el gasóleo",
      smallCanIsTooBig:
        "Tiene gasóleo, pero un bidón pequeño pide dos sitios. Tab abre tu mochila",
      bagIsFull: "Nada de ahí cabe en tu mochila. Tab la abre",
      pickUp: "Recogerlo",
      dropIsTooBig: "No cabe en tu mochila. Tab la abre",
    },
    cannotRefuel: {
      fuel: "El generador necesita un bidón. En la gasolinera hay, y en algún coche un poco",
      room: "En el depósito aún no cabe un bidón entero",
    },
    noFuel:
      "El generador está seco. Necesita un bidón, en el cobertizo tras el cuarto de suministros.",
    fuelFor: (days) =>
      days < 1
        ? "Al generador no le queda ni un día."
        : `El generador tiene para ${days} ${days === 1 ? "día" : "días"}.`,
    surge: {
      warns: "El aire está cambiando. ¿Queda bastante en el depósito?",
      on: "Mal aire por todas partes. El generador gasta el doble.",
      sealed:
        "Ronda el mal aire. Con su junta, el depurador no gasta más por eso.",
    },
    air: {
      clears: "El aire aún es malo, pero el depurador está en ello.",
      airs: "El aire aún es malo, pero se va despejando.",
      bad: "El aire empeora. Sin luz, el depurador está parado.",
      clogged: "El aire empeora. El depurador se ha atragantado.",
      worst: "Casi no queda aire bueno. El depurador necesita luz, ya.",
    },
    isDry: "No hay agua para todos. A mediodía alguien se quejará.",
    hasNoFood: "No hay comida para todos. A mediodía alguien se quejará.",
    opensAt: "Desde las 6:00 se sale por la puerta principal",
    isOpen: "Sal por la puerta principal cuando quieras.",
    resting: "Descansando. Un paso y te levantas.",
    carriesBread: "Un pan en la mano, para quien lo pida",
    looksForFood: "Debería mirar qué queda en el cuarto de suministros.",
    broken: "Mi sartén tiene un agujero. Lo veo desde aquí.",
    wantsBread: "¿Huele a pan?",
    found: "Encontrado",
    chest: "Baúl",
    putAway: "guardar todo",
    isToUnpack:
      "Lo que has traído sigue en tu mochila, y volverá a salir contigo. Guárdalo en el baúl del cuarto de suministros, o véndeselo a un huésped.",
    isInPack: "Algo de eso está en tu mochila. Guárdalo antes en el baúl.",
    betterScrubber: [
      "Un filtro más grande: sin luz, el aire sigue siendo bueno más tiempo.",
      "Una batería: sin luz, el depurador sigue funcionando por sí solo unas horas.",
      "Una junta alrededor: el generador no gastará más cuando el aire empeore de golpe.",
    ],
    sells: "En venta",
    sell: "vender",
    trash: "mantener para tirarlo del todo",
    pack: "Mochila",
    empty: "No queda nada",
    unknown: "Sin registrar",
    drag: "arrastrar",
    turn: "girar",
    shove: "empujar",
    arrows: "Mayús + flechas",
    take: "coger o devolver",
    takeAll: "coger todo",
    leave: "dejarlo",
    places_: (used, most) => `${used} de ${most} sitios`,
    worth: (dollars) => `$${dollars}`,
    loud: {
      name: "Tus pasos",
      levels: [...["silenciosos", "algo ruidosos", "ruidosos", "muy ruidosos"]],
    },
    home: "Casa",
    yourSuitcase: "Tu maleta",
    friendsSuitcase: "La de tu amigo",
    dawn: "Pronto amanece. Quien no esté en casa lo deja todo aquí.",
    outdoors: "Tiempo que te queda fuera",
    outOfTime: "Se acabó el tiempo. Ya nadie puede levantarte.",
    waitsForFriend: (seconds) =>
      `Esperando a tu pareja. En ${seconds} s salís igualmente.`,
    friendWaits: (seconds) =>
      `Tu pareja está en la puerta. En ${seconds} s salís los dos.`,
    calls: {
      rings: "Suena el teléfono del hotel",
      power: "El hotel está sin luz",
      waits: "Alguien espera en recepción",
      ill: "Alguien ha enfermado en el hotel",
      fetched: "Un coche se lleva a quien estaba en cama",
      air: "En el hotel hay mal aire",
      turns: "El aire está cambiando. Sal de la calle",
      surges: "Mal aire. Ahora te notan desde lejos",
    },
    friendOut: (left) => `Tu amigo está fuera: le quedan ${left}`,
    friendDown: "Tu amigo ha caído ahí fuera",
    leaving: "Adentro",
    leavingSomebody: "Quédate en la puerta para entrar sin quien falta",
    goHome: "Lo que llevas cuenta al pasar por la puerta del hotel",
    hints: {
      fuel: { does: "Uno de los coches aún tiene gasóleo." },
      stay: {
        does: "Más lejos no, a oscuras. El gasóleo está aquí, junto a la puerta.",
      },
      shoot: { keys: "Botón izquierdo", pad: "RT", does: "Apunta y dispara" },
      roll: { keys: "Espacio", pad: "B", does: "Rueda y apártate" },
      home: { does: "Con esto basta. Adentro con ello." },
      down: { does: "Solo un rasguño. Arriba en un momento." },
    },
    fuel: "Gasóleo",
    keys: [
      ["WASD", "andar, que casi nadie lo oye"],
      ["Mayús", "correr"],
      ["Ratón", "mirar, apuntar y disparar"],
      ["Espacio / botón derecho", "rodar"],
      ["R", "recargar"],
      ["E", "registrar, ayudar, liberar"],
      ["1 2 3", "empuñar un arma"],
      ["Rueda", "la siguiente"],
      ["Q", "el arma de antes"],
      ["Tab", "mochila"],
    ],
    news: {
      home: "En casa",
      dawn: "Amaneció",
      down: "Despiertas en tu cama. Nadie dice cómo.",
      noAir: "Despiertas en tu cama, y el aire vuelve a ser bueno.",
      noAirLeft: "Ya no quedaba aire bueno en la posada.",
      lost: (things) =>
        `Los huéspedes sacaron a todos y se fueron sin pagar. Falta: ${listOf("es", things)}.`,
      unpaid: "Los huéspedes sacaron a todos y se fueron sin pagar.",
      nothing: "Las manos vacías. Pero las dos son tuyas.",
      left: (place) =>
        `Tu maleta está ${place}, con todo dentro. Hay una sola ocasión de recuperarla: la próxima vez que salgas.`,
      total: (dollars) => `Todo junto vale $${dollars}`,
    },
    meanwhile: {
      waits: (many) =>
        many === 1
          ? "Alguien espera en recepción."
          : `${many} personas esperan en recepción.`,
      rings: "Suena el teléfono.",
      left: (rooms) =>
        rooms.length === 1
          ? `La habitación ${rooms[0]} se ha ido.`
          : `Las habitaciones ${listOf("es", rooms)} se han ido.`,
      gaveUp: (many) =>
        many === 1
          ? "Alguien se cansó de esperar una habitación."
          : `${many} personas se cansaron de esperar una habitación.`,
      power: "Se fue la luz.",
      fire: "El fuego se ha consumido.",
      air: "El aire es malo.",
      battery: (hours) =>
        `El depurador funciona con la batería: ${hours === 1 ? "le queda una hora" : `le quedan ${hours} horas`}.`,
      nothing: "Nadie te ha echado de menos.",
    },
    trophy: "¿Ese pez me acaba de guiñar un ojo?",
  },
}

/** What is said otherwise about the town that there was before. */
const OF_OLD: Readonly<
  Record<
    Locale,
    Readonly<{
      lines: Partial<TownWords["lines"]>
      errands: Partial<TownWords["errands"]>
      lookFor: TownWords["lookFor"]
      tasks: Partial<TownWords["tasks"]>
    }>
  >
> = {
  en: {
    lines: {
      ...STAFF_OF_OLD.en.lines,
      ...STORIES_OF_OLD.en.lines,
      tellerTells: [
        TOWN_WORDS.en.lines.tellerTells[0],
        "Hammering. From the hardware shop near the square. Somebody mends pans in there. At three in the morning.",
        TOWN_WORDS.en.lines.tellerTells[2],
      ],
      armorerTells: [
        TOWN_WORDS.en.lines.armorerTells[0],
        "There was knocking, from the bakery on the square. Three times, a pause, three times.",
        "The others don't knock. They just lean. So that's somebody with manners.",
      ],
      bakerThanks: [
        TOWN_WORDS.en.lines.bakerThanks[0],
        "Nine nights in a bakehouse. One learns a lot about oneself. Mostly that one is out of butter.",
        TOWN_WORDS.en.lines.bakerThanks[2],
      ],
      bakerTells: [
        TOWN_WORDS.en.lines.bakerTells[0],
        "There's the fair that never left. Its lights still go on at night. And ever since they do, I've heard somebody sweeping between the rides.",
        "And complaining. The others don't mind a bit of dust. Eat something first.",
      ],
    },
    errands: STORIES_OF_OLD.en.errands,
    tasks: {
      ...STAFF_OF_OLD.en.tasks,
      armorer: "Somebody hammers at night in the hardware shop.",
      baker: "Somebody knocks at night in the bakery on the square.",
      villa:
        "Good things in the Grand Hotel, across the avenue. And somebody in it.",
    },
    lookFor: {
      burner: "The hardware shop had one in the window for years.",
      pots: "They must have cooked at the Grand Hotel.",
      battery: "The cars by the cinema go nowhere any more.",
      seal: "The wash house had seals. So must the fair, for its rides.",
    },
  },
  es: {
    lines: {
      ...STAFF_OF_OLD.es.lines,
      ...STORIES_OF_OLD.es.lines,
      tellerTells: [
        TOWN_WORDS.es.lines.tellerTells[0],
        "Martillazos. En la ferretería, cerca de la plaza. Alguien arregla sartenes ahí dentro. A las tres de la mañana.",
        TOWN_WORDS.es.lines.tellerTells[2],
      ],
      armorerTells: [
        TOWN_WORDS.es.lines.armorerTells[0],
        "Había golpes, en la panadería de la plaza. Tres, una pausa, tres.",
        "Los otros no llaman. Solo se apoyan. Así que es alguien con educación.",
      ],
      bakerThanks: [
        TOWN_WORDS.es.lines.bakerThanks[0],
        "Nueve noches en un obrador. Una persona aprende mucho de sí misma. Sobre todo que no queda mantequilla.",
        TOWN_WORDS.es.lines.bakerThanks[2],
      ],
      bakerTells: [
        TOWN_WORDS.es.lines.bakerTells[0],
        "Está la feria que nunca se fue. Las luces aún se encienden de noche. Y desde entonces oigo que alguien barre entre las atracciones.",
        "Y que se queja. A los demás un poco de polvo les da igual. Coma algo antes.",
      ],
    },
    errands: STORIES_OF_OLD.es.errands,
    tasks: {
      ...STAFF_OF_OLD.es.tasks,
      armorer: "Alguien da martillazos de noche en la ferretería.",
      baker: "Alguien da golpes de noche en la panadería de la plaza.",
      villa:
        "Cosas buenas en el Gran Hotel, al otro lado de la avenida. Y alguien dentro.",
    },
    lookFor: {
      burner: "La ferretería tuvo uno años en el escaparate.",
      pots: "En el Gran Hotel tuvieron que guisar.",
      battery: "Los coches junto al cine ya no van a ninguna parte.",
      seal: "El lavadero tenía juntas. Y la feria, para las atracciones.",
    },
  },
}

const wordsOfOld = (locale: Locale): TownWords => {
  const words = TOWN_WORDS[locale]
  const { lines, tasks, lookFor, errands } = OF_OLD[locale]
  return {
    ...words,
    lookFor,
    tasks: { ...words.tasks, ...tasks },
    errands: { ...words.errands, ...errands },
    lines: { ...words.lines, ...lines },
  }
}
const OLD_WORDS = { en: wordsOfOld("en"), es: wordsOfOld("es") }

/** Where one lives in the diner itself. */
const REFUGE_WORDS: Readonly<Record<Locale, TownWords>> = {
  en: {
    ...TOWN_WORDS.en,
    goHome: "What you have counts once you are back in the diner",
  },
  es: {
    ...TOWN_WORDS.es,
    goHome: "Lo que llevas cuenta al volver a entrar en el restaurante",
  },
}
const WORDS_OF: Readonly<Partial<Record<MapId, typeof REFUGE_WORDS>>> = {
  ...{ old: OLD_WORDS, refuge: REFUGE_WORDS },
}

/** All that is said and written about the town that is played, or about the one asked for. */
export const townWordsOf = (locale: Locale, map?: MapId): TownWords =>
  (map?.startsWith("twisted ")
    ? REFUGE_WORDS
    : ((map && WORDS_OF[map]) ?? TOWN_WORDS))[locale]
