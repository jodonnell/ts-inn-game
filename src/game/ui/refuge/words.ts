import { HEARTS } from "@/src/game/sim/refuge/wishes"
import {
  type LastingId,
  type Made,
  type MakeId,
} from "@/src/game/sim/refuge/making"
import {
  PEOPLE,
  type Bag,
  type PersonId,
  type Refuge,
  type Thing,
  type With,
} from "@/src/game/sim/refuge/state"
import { MADE_ROUNDS, PLACES as ROOM } from "@/src/outside/town/sim/gives"
import type { Next, SignId } from "./guide"

/*
 * All that is said in the diner. Lines go by the names that talk.ts in sim/refuge gives them. Only in
 * English for now, as it is there to be tried out.
 */

export const NAMES: Readonly<Record<PersonId, string>> = {
  ...{ mother: "Nora", son: "Toby", mechanic: "Lorne", cook: "Opal" },
}

const MOTHER = {
  way1: "The ambulance went into the woods. It never came out.",
  self1: "I used to have a kitchen with a window. I hated the curtains.",
  others1: "Lorne thinks I don't hear him. It's one room, Lorne.",
  self2: "I count his breaths. I get to a hundred, and then I start again.",
  others2: "Opal says she's eaten. Look at her wrists.",
  eats: "I'll give him half. Don't look at me like that. I'll have the rest.",
  treat: "For me? I'd forgotten that there were things like this.",
  heater: "It works! Toby, put your feet here. No, HERE. Oh, look at him.",
  dosed: "There. There. All done, my love. He didn't even cry. I did.",
}

const SON = {
  self1: "I can't feel my feet. Don't tell her. She'll do the face.",
  others1: "Lorne let me hold his spanner. He said I hold it wrong.",
  self2: "If I don't wake up, Lorne can have the blanket.",
  others2: "I drew us. That's you. That's the tall one. He's only standing.",
  eats: "Is it peaches? It's beans. I like beans. I do.",
  treat: "Is it mine? Mine to KEEP?",
  dosed: "Ow. That was nothing. Was that it? Ow.",
}

const MECHANIC = {
  way1: "Cars still have petrol in them. Batteries, try the gas station.",
  self1: "Cut my hand on the thing. It's nothing. It's gone a funny colour.",
  others1:
    "I'll say it, then. One box of medicine, and a boy who's going anyway.",
  self2: "I fixed lifts. Forty years. Nobody says thank you to a lift man.",
  others2: "All right. I like the kid. That's between us two.",
  othersAfter:
    "I said he was going anyway. I did say that. I said it out loud.",
  eats: "Cold? Good. I like it cold. I don't. Thanks.",
  treat: "What do you want for it? Nothing? What's wrong with you?",
  hand: "Ahh. That's better. She's looking at me. Is she looking at me?",
  mends: "Give me that. And that. HA! She'll outlive the lot of us.",
  starts: "That'll do her till morning. Go to bed. Breathe.",
}

const COOK = {
  fell: "Lorne dragged you in by the boots. Sit. Don't argue. Sit.",
  way1: "Houses kept tins. Search low down. People hide food from guests.",
  self1: "I had this place eleven years. We were never this full.",
  others1: "Nora gives him hers. Every time. So that's two who don't eat.",
  self2: "I ate earlier. I did. Stop counting, hon.",
  others2: "Lorne shouts because he's scared. I hum. You go outside.",
  othersAfter: "I keep putting out five bowls. My hands do it. I let them.",
  eats: "Me? Oh. No, give it to... All right. All right, hon.",
  treat: "Look at that! I'm going to put it on the shelf and look at it.",
}

/** What each says who asks for one thing before a trip, and how they are about it later. */
const WISHES: Readonly<Record<PersonId, Readonly<Record<string, string>>>> = {
  mother: {
    "wants.medicine": "He's burning up. Medicine. That's all I ask. Please.",
    "wants.battery": "His heater's dead. One battery, and he'd stop shaking.",
    "wants.food": "Something to eat. For him. All right. For me.",
    glad: "You asked what I needed, and then you went and got it.",
    hopes: "Is that it? Is that what I think it is?",
    without: "No? No. That's all right. You went. You did go.",
  },
  son: {
    "wants.treat": "Could you bring me a present? It can be anything.",
    "wants.food": "I'm not hungry. If there was peaches, though.",
    glad: "You remembered! I told them that you would.",
    hopes: "What's in the bag? Is it for me? Is it?",
    without: "It's okay. I didn't really want it.",
  },
  mechanic: {
    "wants.battery": "Machine's dead. A battery'll get us through the night.",
    "wants.fuel": "She'll run on petrol. Get me petrol. Cars have it.",
    "wants.metal": "Two bits of scrap and I'll mend her for good.",
    "wants.medicine": "My hand's gone green. I'm asking. I don't like asking.",
    "wants.food": "I fix things better with something in me. Food. Anything.",
    glad: "You're all right. Don't tell anybody that I said so.",
    hopes: "What've you got there? Give it here, then.",
    without: "So you forgot. Fine. I'll write it on your hand next time.",
  },
  cook: {
    "wants.food": "Cupboard's bare, hon. One tin, and I make it stretch.",
    "wants.wood": "The stove's cold. Bring me wood, hon, and it's a kitchen.",
    glad: "Look at this place. It nearly smells like a diner.",
    hopes: "Is that for my kitchen? Oh, hand it over, hon.",
    without: "Well. You came back. I'd rather have you than a ham.",
    stove: "There she goes. Come here. Warm your hands, hon.",
  },
}

const PLACES = {
  "bed.lies":
    "Sleep ends the day. Give everyone what you want to give them first.",
  "bed.early":
    "It's too early to sleep. Go outside first, and bring back what they need.",
  "door.late":
    "It's too dangerous to go out again tonight. Sleep, and go out tomorrow.",
  "door.out": "Your mask is on its hook. Ready to go outside?",
  "shelf.has":
    "Everything you have. It stays safe here, even if you fall outside.",
  "shelf.empty": "Empty. What you bring home goes here.",
  "bench.waits": "Lorne's tools. He counts them every night.",
  "station.waits":
    "The controls of the drone. Whoever sits here flies, and the other goes outside.",
  "fire.warm": "You've eaten. The fire's warm. Opal hums something.",
  "fire.eats": "You haven't eaten. Nobody would say a word if you did.",
  "fire.empty": "You haven't eaten, and there is no food left.",
  "fire.ate": "You eat it standing up, with your back to them.",
}

const named = (who: string, all: Readonly<Record<string, string>>) =>
  Object.fromEntries(
    Object.entries(all).map(([line, text]) => [`${who}.${line}`, text]),
  )
const LINES: Readonly<Record<string, string>> = {
  ...{ ...named("mother", MOTHER), ...named("son", SON), ...PLACES },
  ...{ ...named("mechanic", MECHANIC), ...named("cook", COOK) },
  ...Object.fromEntries(
    Object.entries(WISHES).flatMap(([who, all]) =>
      Object.entries(named(who, all)),
    ),
  ),
}
export const lineOf = (line: string): string => LINES[line] ?? ""

const THING_NAMES: Readonly<Record<Thing, string>> = {
  ...{ food: "Food", medicine: "Medicine" },
  ...{ battery: "Battery", metal: "Scrap", fuel: "Petrol" },
  ...{ wood: "Wood", treat: "Gift" },
}
export const thingOf = (thing: Thing): string => THING_NAMES[thing]

/** What somebody asks for, on the page of what is needed. */
export const wishOf = (who: PersonId, what: Thing): string => {
  if (what === "medicine")
    return who === "mother" ? "medicine for Toby" : "medicine for his hand"
  if (what === "battery" && who === "mother") return "a battery for the heater"
  return {
    ...{ food: "food", battery: "a battery" },
    ...{ metal: "two pieces of scrap", fuel: "petrol", wood: "wood" },
    treat: "a gift",
  }[what]
}

/** On their side of what is given, before they have anything. */
export const askedText = (who: PersonId, what: Thing, has: boolean): string =>
  `Asked for ${wishOf(who, what)}. ${has ? TEXT.dragIt : TEXT.none}`

/** Why they won't have it. */
export const refusalOf = (who: PersonId, why: "few" | "useless"): string => {
  const name = NAMES[who]
  if (why === "few") return `${name} needs more than one of those.`
  return `${name} has no use for that now.`
}

const GIVES: Readonly<Record<Thing, string>> = {
  ...{ food: "Give some food" },
  ...{ medicine: "Give the medicine", battery: "Give the battery" },
  ...{ metal: "Give two pieces of scrap", fuel: "Give the petrol" },
  ...{ wood: "Give the wood", treat: "Give the gift" },
}
/** Where a thing goes, if that isn't to who is talked to for themselves. */
const GIVES_TO: Readonly<Record<string, string>> = {
  "mother give:medicine": "Here. Let's get it into him",
  "son give:medicine": "Hold out your arm. It's medicine",
  "mother give:battery": "Take the battery, for his heater",
  "mechanic give:medicine": "Take the medicine, for your hand",
}
const ASKS: Readonly<Record<string, string>> = {
  "mother ask:way": "Where would I find medicine?",
  "mechanic ask:way": "Where do I look for that?",
  "cook ask:way": "Where would there be food?",
  "son ask:self": "How are you really?",
}
const OTHERS: Readonly<Record<string, string>> = {
  "ask:self": "How are you holding up?",
  "ask:others": "And the others?",
  "eat:food": "Eat something",
  sleep: "Go to sleep",
  go: "Go outside",
  fly: "Fly the drone",
}
/** What can be made at the workbench, */
export const MADE_NAMES: Readonly<Record<MakeId, string>> = {
  ...{ frame: "Backpack", vest: "Vest", boots: "Boots", aerial: "Drone" },
  ...{ rounds: "Pistol rounds", smoke: "Smoke tin" },
}
/** and what each level of it does. */
const DOES: Readonly<Record<MakeId, readonly string[]>> = {
  frame: [
    `${ROOM.more} slots instead of ${ROOM.usual}`,
    `${ROOM.most} slots instead of ${ROOM.more}`,
  ],
  vest: ["Take 1 extra hit", "Take 2 extra hits"],
  boots: ["Move 6% faster", "Move 12% faster"],
  aerial: ["Flies higher", "Recovers twice as fast after a crash"],
  rounds: [`${MADE_ROUNDS.cartridges.gives} extra rounds for your next trip`],
  smoke: ["Throw it to escape whoever hunts you"],
}
export const doesText = (id: MakeId, level: number): string => DOES[id][level]
export const HELPS = {
  ...{ walker: "Gear", drone: "Drone", trip: "Supplies for one trip" },
} as const
/** So many of each, as what one has is called too. */
export const countedOf = (bag: Partial<Bag>): string =>
  Object.entries(bag)
    .filter(([, many]) => many > 0)
    .map(([what, many]) => `${many}× ${thingOf(what as Thing).toLowerCase()}`)
    .join(", ")
const LASTS: Readonly<Record<LastingId, string>> = {
  ...{ frame: "backpack", vest: "vest", boots: "boots", aerial: "drone" },
}
/** What was made and is there. */
export const madeText = ({ owns, rounds, smokes }: Made): string =>
  [
    ...[...new Set(owns)].map(
      (each) =>
        `${LASTS[each]} level ${owns.filter((other) => other === each).length}`,
    ),
    ...(rounds > 0 ? [`${rounds} rounds`] : []),
    ...(smokes > 0 ? [`smoke ×${smokes}`] : []),
  ].join(", ")

export const answerOf = (who: With, choice: string): string => {
  if (choice === "bye")
    return who === "door" || who === "bed"
      ? "Not yet"
      : who === "bench" || who === "shelf"
        ? "Close"
        : "Later"
  const known = GIVES_TO[`${who} ${choice}`] ?? ASKS[`${who} ${choice}`]
  if (known) return known
  const [does, what] = choice.split(":")
  if (does === "make") return MADE_NAMES[what as MakeId]
  return does === "give" ? GIVES[what as Thing] : (OTHERS[choice] ?? "")
}

const REPORT: Readonly<Record<string, string>> = {
  "mother.sad": "Nora said it's fine. She said it twice.",
  "son.sad": "Toby said that it didn't matter.",
  "mechanic.sad": "Lorne says he knew it.",
  "cook.sad": "Opal cooked nothing, and hummed nothing.",
  "mother.left": "Nora carried Toby out before it got light. They're gone.",
  "mechanic.left": "Lorne's tools are gone, and so is Lorne.",
  "cook.left": "Opal's apron is on its hook. Opal isn't here.",
  "mother.gives": "Nora has filled a tin for you. It smokes.",
  "son.gives": "Toby found you some scrap and wood, under the booths.",
  "mechanic.gives": "Lorne left five rounds in your boot.",
  "cook.gives": "Opal has put by two tins for you.",
  "you.hungry": "You dreamt of eating. You'll feel that outside.",
}
export const reportOf = (line: string): string => REPORT[line] ?? ""

const GLAD: Readonly<Record<PersonId, string>> = {
  mother: "Nora slept until it got light.",
  son: "Toby woke up first, and told everybody.",
  mechanic: "Lorne whistled. Then he saw you, and stopped.",
  cook: "Opal hummed over the pots.",
}
/** What is told of who got what they asked for. */
export const gladOf = (who: PersonId): string => GLAD[who]

/** At the cot, of who could still be given something. */
export const stillText = (who: readonly PersonId[]): string => {
  const names = who.map((each) => NAMES[each])
  const last = names.pop()
  const all = names.length > 0 ? `${names.join(", ")} and ${last}` : last
  return `You still have what ${all} asked for.`
}

/** Over their heads as one comes in: with something, with nothing, or carried. */
export const BARKS: Readonly<
  Record<"something" | "nothing" | "fell", Readonly<Record<PersonId, string>>>
> = {
  something: {
    ...{ mother: "Did you find it? Did you?", son: "They're back!" },
    ...{ mechanic: "What'd you get? What'd you GET?", cook: "You're alive!" },
  },
  nothing: {
    ...{ mother: "Did you find it? Did you?", son: "They're back!" },
    ...{ mechanic: "That's it? Turn your pockets out.", cook: "You're alive!" },
  },
  fell: {
    ...{ mother: "Are they breathing?", son: "Mum? Who is it?" },
    ...{ mechanic: "Heavier than they look.", cook: "Oh, hon. Oh, no." },
  },
}

export const TEXT = {
  day: (day: number) =>
    `The ${["first", "second", "third", "fourth", "last"][day - 1]} night`,
  hearts: (many: number) => `${many} of ${HEARTS.most} hearts`,
  /** Of oneself, or of the other by their name. */
  ate: (has: boolean, name?: string) =>
    name
      ? `${name} ${has ? "has eaten" : "hasn't eaten"}`
      : has
        ? "You've eaten"
        : "You haven't eaten",
  has: "You have:",
  prompt: {
    ...{ mother: "Talk to Nora", son: "Talk to Toby" },
    ...{ mechanic: "Talk to Lorne", cook: "Talk to Opal" },
    ...{ bed: "Sleep", fire: "Sit by the fire", door: "Go outside" },
    ...{ shelf: "Storage shelf", station: "Fly the drone" },
    bench: "Workbench",
  } satisfies Record<With, string>,
  shot: "Hold E, and let go in the bright part.",
  shotMissed: "He flinched. Again. Gently.",
  morning: "Morning",
  wake: "Get up",
  endOfTrips: "Five nights",
  endAlone: "Nobody is left",
  again: "Play again",
  againBy: (name: string) => `${name} can start another game.`,
  lastHeart: "One of them has one heart left. If they lose it, they leave.",
  forBoth: (name: string) => `When you sleep, ${name} sleeps too.`,
  ambulance: "Ambulance",
  nothing: "Nothing",
  belongings: "Your things",
  dragHere: "Drag something here",
  dragIt: "Drag it here.",
  none: "You have none.",
  dragTo: (name: string) => `Drag it over to ${name}.`,
  giveBy: "Drag it over, or press W and then E.",
  ready: "Ready for this trip:",
  close: "close",
  bench: "Workbench",
  build: "Make",
  upgrade: "Upgrade",
  mend: "Repair",
  mends: "Repair one broken plate",
  torn: (many: number, of: number) =>
    `${many} of ${of} ${of === 1 ? "plate" : "plates"} broken`,
  short: "Not enough materials",
  full: "You can't carry more",
  best: "Fully upgraded",
  level: (now: number, most: number) => `Level ${now} of ${most}`,
} as const

/** What there is to do next, on the first day of two, or of one with a helper. */
export const nextText = (next: Next, isHelped: boolean): string => {
  switch (next) {
    case "leave":
      return isHelped
        ? "Go outside through the door, or fly the drone from the desk. Your helper does the other job."
        : "One of you goes outside through the door. The other flies the drone from the desk."
    case "give":
      return "Give everyone what they asked for."
    case "eat":
      return "You haven't eaten yet. Eat something at the fire."
    case "sleep":
      return isHelped
        ? "Go to sleep on your cot to end the day."
        : "Go to sleep on your cot. That ends the day for both of you."
  }
}
/** Over where that is done. */
export const SIGNS: Readonly<Record<SignId, string>> = {
  ...{ door: "Go outside", station: "Fly the drone", bench: "Workbench" },
  ...{ fire: "Eat", bed: "Sleep" },
}

const MANY = ["None", "One", "Two", "Three"] as const
const NIGHTS = ["first", "second", "third", "fourth", "fifth"] as const
/** How it went, in one line. */
export const endText = ({
  people,
  day,
  wishes,
}: Pick<Refuge, "people" | "day" | "wishes">): string => {
  const stay = PEOPLE.filter((who) => people[who].alive)
  if (stay.length === 0)
    return `The last of them left after the ${NIGHTS[day - 1]} night.`
  const hearts = stay.reduce((sum, who) => sum + wishes[who].hearts, 0)
  const all = PEOPLE.length * HEARTS.most
  const who =
    stay.length === PEOPLE.length
      ? "All four"
      : `${MANY[stay.length]} of the four`
  return `${who} stayed. ${hearts} of ${all} hearts.`
}

const LOVED: Readonly<Record<PersonId, string>> = {
  mother: "Nora sleeps for the first time in days.",
  son: "Toby has drawn you. You're the tall one now.",
  mechanic: "Lorne calls you by your name.",
  cook: "Opal has put out a bowl with your name on it.",
}

/** What is said of each at the very end. */
export const endOf = (
  who: PersonId,
  { people, wishes }: Pick<Refuge, "people" | "wishes">,
): string => {
  const { hearts } = wishes[who]
  if (!people[who].alive) return `${NAMES[who]} is gone.`
  if (hearts >= HEARTS.most) return LOVED[who]
  if (hearts >= HEARTS.starts) return `${NAMES[who]} is glad that you stayed.`
  return `${NAMES[who]} is still here. Just.`
}
